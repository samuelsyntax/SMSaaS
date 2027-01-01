import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateGradeDto, UpdateGradeDto, BulkGradeDto } from './dto';
import { PaginationDto } from '../common/dto';
import { createPaginatedResult, calculateGrade } from '../common/utils';
import { PaginatedResult, AuthenticatedUser, Role } from '../common/types';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class GradesService {
    constructor(private readonly prisma: PrismaService) { }

    private studentScope(user: AuthenticatedUser): Prisma.StudentWhereInput {
        return {
            deletedAt: null,
            ...(user.role !== Role.SUPER_ADMIN && { schoolId: user.schoolId! }),
            ...(user.role === Role.STUDENT && { userId: user.id }),
            ...(user.role === Role.PARENT && { parentLinks: { some: { parent: { userId: user.id, deletedAt: null } } } }),
        };
    }

    private async getExam(examId: string, user: AuthenticatedUser) {
        const exam = await this.prisma.exam.findFirst({
            where: { id: examId, deletedAt: null, ...(user.role !== Role.SUPER_ADMIN && { subject: { schoolId: user.schoolId! } }) },
            include: { subject: { select: { schoolId: true } } },
        });
        if (!exam) throw new NotFoundException('Exam not found');
        return exam;
    }

    private async verifyMarks(
        exam: Awaited<ReturnType<GradesService['getExam']>>,
        subjectId: string,
        entries: { studentId: string; marksObtained: number }[],
    ) {
        const studentIds = [...new Set(entries.map((entry) => entry.studentId))];
        if (!entries.length || subjectId !== exam.subjectId || entries.some((entry) => entry.marksObtained > exam.totalMarks)) {
            throw new BadRequestException('Choose the exam subject and enter marks within the exam total');
        }
        if (studentIds.length !== entries.length || await this.prisma.student.count({
            where: { id: { in: studentIds }, schoolId: exam.subject.schoolId, deletedAt: null },
        }) !== studentIds.length) throw new BadRequestException('Choose each student from the exam school once');
    }

    async create(dto: CreateGradeDto, currentUser: AuthenticatedUser) {
        const exam = await this.getExam(dto.examId, currentUser);
        await this.verifyMarks(exam, dto.subjectId, [dto]);

        const percentage = (dto.marksObtained / exam.totalMarks) * 100;
        const letterGrade = calculateGrade(percentage);

        return this.prisma.grade.upsert({
            where: { studentId_examId: { studentId: dto.studentId, examId: dto.examId } },
            create: {
                studentId: dto.studentId,
                examId: dto.examId,
                subjectId: dto.subjectId,
                marksObtained: new Decimal(dto.marksObtained),
                grade: letterGrade,
                remarks: dto.remarks,
                isPublished: dto.isPublished ?? false,
            },
            update: {
                marksObtained: new Decimal(dto.marksObtained),
                grade: letterGrade,
                remarks: dto.remarks,
                isPublished: dto.isPublished,
            },
            include: {
                student: { include: { user: { select: { firstName: true, lastName: true } } } },
                exam: { select: { id: true, name: true, totalMarks: true, passingMarks: true } },
                subject: { select: { id: true, name: true } },
            },
        });
    }

    async bulkCreate(dto: BulkGradeDto, currentUser: AuthenticatedUser) {
        const exam = await this.getExam(dto.examId, currentUser);
        await this.verifyMarks(exam, dto.subjectId, dto.grades);

        const results = await this.prisma.$transaction(
            dto.grades.map((item) => {
                const percentage = (item.marksObtained / exam.totalMarks) * 100;
                const letterGrade = calculateGrade(percentage);

                return this.prisma.grade.upsert({
                    where: { studentId_examId: { studentId: item.studentId, examId: dto.examId } },
                    create: {
                        studentId: item.studentId,
                        examId: dto.examId,
                        subjectId: dto.subjectId,
                        marksObtained: new Decimal(item.marksObtained),
                        grade: letterGrade,
                        remarks: item.remarks,
                        isPublished: dto.isPublished ?? false,
                    },
                    update: {
                        marksObtained: new Decimal(item.marksObtained),
                        grade: letterGrade,
                        remarks: item.remarks,
                        isPublished: dto.isPublished,
                    },
                });
            }),
        );

        return { count: results.length, message: 'Grades saved successfully' };
    }

    async findAll(
        pagination: PaginationDto,
        currentUser: AuthenticatedUser,
        filters?: { studentId?: string; examId?: string; subjectId?: string; isPublished?: boolean },
    ): Promise<PaginatedResult<any>> {
        const { skip, take, sortOrder } = pagination;

        const where: Prisma.GradeWhereInput = {
            ...(filters?.studentId && { studentId: filters.studentId }),
            ...(filters?.examId && { examId: filters.examId }),
            ...(filters?.subjectId && { subjectId: filters.subjectId }),
            ...(filters?.isPublished !== undefined && { isPublished: filters.isPublished }),
            student: this.studentScope(currentUser),
        };

        // Students/Parents can only see published grades
        if (currentUser.role === Role.STUDENT || currentUser.role === Role.PARENT) {
            where.isPublished = true;
        }

        const [grades, total] = await Promise.all([
            this.prisma.grade.findMany({
                where,
                skip,
                take,
                orderBy: { createdAt: sortOrder || 'desc' },
                include: {
                    student: { include: { user: { select: { firstName: true, lastName: true } } } },
                    exam: { select: { id: true, name: true, totalMarks: true, passingMarks: true, type: true } },
                    subject: { select: { id: true, name: true, code: true } },
                },
            }),
            this.prisma.grade.count({ where }),
        ]);

        return createPaginatedResult(grades, total, pagination.page!, pagination.limit!);
    }

    async findOne(id: string, currentUser: AuthenticatedUser) {

        const grade = await this.prisma.grade.findFirst({
            where: {
                id, student: this.studentScope(currentUser),
                ...([Role.STUDENT, Role.PARENT].includes(currentUser.role) && { isPublished: true }),
            },
            include: {
                student: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
                exam: { select: { id: true, name: true, totalMarks: true, passingMarks: true, type: true, date: true } },
                subject: { select: { id: true, name: true, code: true } },
            },
        });

        if (!grade) throw new NotFoundException('Grade not found');
        return grade;
    }

    async update(id: string, dto: UpdateGradeDto, currentUser: AuthenticatedUser) {
        const grade = await this.findOne(id, currentUser);

        let letterGrade = grade.grade;
        if (dto.marksObtained !== undefined) {
            const exam = await this.prisma.exam.findUnique({ where: { id: grade.exam.id } });
            if (exam) {
                if (dto.marksObtained > exam.totalMarks) throw new BadRequestException('Marks cannot exceed the exam total');
                const percentage = (dto.marksObtained / exam.totalMarks) * 100;
                letterGrade = calculateGrade(percentage);
            }
        }

        return this.prisma.grade.update({
            where: { id },
            data: {
                ...(dto.marksObtained !== undefined && { marksObtained: new Decimal(dto.marksObtained), grade: letterGrade }),
                ...(dto.remarks !== undefined && { remarks: dto.remarks }),
                ...(dto.isPublished !== undefined && { isPublished: dto.isPublished }),
            },
            include: {
                student: { include: { user: { select: { firstName: true, lastName: true } } } },
                exam: { select: { id: true, name: true, totalMarks: true } },
                subject: { select: { id: true, name: true } },
            },
        });
    }

    async remove(id: string, currentUser: AuthenticatedUser) {
        await this.findOne(id, currentUser);
        await this.prisma.grade.delete({ where: { id } });
        return { message: 'Grade deleted successfully' };
    }

    async publishGrades(examId: string, currentUser: AuthenticatedUser) {
        const exam = await this.getExam(examId, currentUser);
        await this.prisma.grade.updateMany({
            where: { examId, student: { schoolId: exam.subject.schoolId, deletedAt: null } },
            data: { isPublished: true },
        });
        return { message: 'Grades published successfully' };
    }
}
