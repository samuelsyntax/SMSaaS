import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { lockStudent } from '../common/prisma/student-lock';
import { CreateEnrollmentDto, UpdateEnrollmentDto } from './dto';
import { PaginationDto } from '../common/dto';
import { createPaginatedResult } from '../common/utils';
import { PaginatedResult, AuthenticatedUser, Role } from '../common/types';

@Injectable()
export class EnrollmentService {
    constructor(private readonly prisma: PrismaService) { }

    async create(dto: CreateEnrollmentDto, currentUser: AuthenticatedUser) {
        const enrollmentKey = {
            studentId: dto.studentId,
            classId: dto.classId,
            academicYearId: dto.academicYearId,
        };
        try {
            return await this.prisma.$transaction(async (tx) => {
                const student = await tx.student.findFirst({
                    where: {
                        id: dto.studentId,
                        deletedAt: null,
                        ...(currentUser.role !== Role.SUPER_ADMIN && { schoolId: currentUser.schoolId! }),
                    },
                    select: { schoolId: true },
                });
                if (!student) throw new NotFoundException('Student not found');
                await lockStudent(tx, dto.studentId);
                const year = await tx.academicYear.findFirst({
                    where: {
                        id: dto.academicYearId,
                        schoolId: student.schoolId,
                        deletedAt: null,
                        school: { classes: { some: { id: dto.classId, deletedAt: null } } },
                    },
                    select: { isCurrent: true },
                });
                if (!year) throw new BadRequestException('Choose a class and academic year from the student school');

                const where = { studentId_classId_academicYearId: enrollmentKey };
                const existing = await tx.enrollment.findUnique({ where, select: { deletedAt: true } });
                if (existing && !existing.deletedAt) {
                    throw new ConflictException('Student is already enrolled in this class for this academic year');
                }

                const status = dto.status ?? 'ACTIVE';
                const enrollment = await tx.enrollment.upsert({
                    where,
                    create: { ...enrollmentKey, status },
                    update: { deletedAt: null, enrollmentDate: new Date(), status },
                    include: {
                        student: { include: { user: { select: { firstName: true, lastName: true } } } },
                        class: { select: { id: true, name: true, grade: true } },
                        academicYear: { select: { id: true, name: true } },
                    },
                });
                if (year.isCurrent && status === 'ACTIVE') {
                    await tx.student.update({ where: { id: dto.studentId }, data: { currentClassId: dto.classId } });
                }
                return enrollment;
            }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) {
                throw new ConflictException('Enrollment changed during this request. Refresh and try again.');
            }
            throw error;
        }
    }

    async findAll(
        pagination: PaginationDto,
        currentUser: AuthenticatedUser,
        filters?: { classId?: string; academicYearId?: string; studentId?: string },
    ): Promise<PaginatedResult<any>> {
        const { skip, take, sortOrder } = pagination;
        const schoolId = currentUser.role === Role.SUPER_ADMIN ? undefined : currentUser.schoolId;

        const where: any = {
            deletedAt: null,
            ...(filters?.classId && { classId: filters.classId }),
            ...(filters?.academicYearId && { academicYearId: filters.academicYearId }),
            ...(filters?.studentId && { studentId: filters.studentId }),
            ...(schoolId && { student: { schoolId } }),
        };

        const [enrollments, total] = await Promise.all([
            this.prisma.enrollment.findMany({
                where,
                skip,
                take,
                orderBy: { enrollmentDate: sortOrder || 'desc' },
                include: {
                    student: {
                        include: { user: { select: { firstName: true, lastName: true, email: true } } },
                    },
                    class: { select: { id: true, name: true, grade: true } },
                    academicYear: { select: { id: true, name: true } },
                },
            }),
            this.prisma.enrollment.count({ where }),
        ]);

        return createPaginatedResult(enrollments, total, pagination.page!, pagination.limit!);
    }

    async findOne(id: string, currentUser: AuthenticatedUser) {
        const schoolId = currentUser.role === Role.SUPER_ADMIN ? undefined : currentUser.schoolId;

        const enrollment = await this.prisma.enrollment.findFirst({
            where: {
                id,
                deletedAt: null,
                ...(schoolId && { student: { schoolId } }),
            },
            include: {
                student: {
                    include: { user: { select: { firstName: true, lastName: true, email: true } } },
                },
                class: { select: { id: true, name: true, grade: true, section: true } },
                academicYear: { select: { id: true, name: true, startDate: true, endDate: true } },
            },
        });

        if (!enrollment) {
            throw new NotFoundException('Enrollment not found');
        }

        return enrollment;
    }

    async update(id: string, dto: UpdateEnrollmentDto, currentUser: AuthenticatedUser) {
        const enrollment = await this.findOne(id, currentUser);
        return this.prisma.$transaction(async (tx) => {
            await lockStudent(tx, enrollment.studentId);
            const { count } = await tx.enrollment.updateMany({ where: { id, deletedAt: null }, data: dto });
            if (!count) throw new NotFoundException('Enrollment not found');
            return tx.enrollment.findUniqueOrThrow({
                where: { id },
                include: {
                    student: { include: { user: { select: { firstName: true, lastName: true } } } },
                    class: { select: { id: true, name: true, grade: true } },
                    academicYear: { select: { id: true, name: true } },
                },
            });
        });
    }

    async remove(id: string, currentUser: AuthenticatedUser) {
        const enrollment = await this.findOne(id, currentUser);
        await this.prisma.$transaction(async (tx) => {
            await lockStudent(tx, enrollment.studentId);
            await tx.enrollment.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
        });
        return { message: 'Enrollment deleted successfully' };
    }
}
