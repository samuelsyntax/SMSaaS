import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateAttendanceDto, UpdateAttendanceDto, BulkAttendanceDto } from './dto';
import { PaginationDto } from '../common/dto';
import { createPaginatedResult } from '../common/utils';
import { PaginatedResult, AuthenticatedUser, Role } from '../common/types';

@Injectable()
export class AttendanceService {
    constructor(private readonly prisma: PrismaService) { }

    private async record(
        tx: Prisma.TransactionClient,
        classId: string,
        date: string,
        entries: BulkAttendanceDto['attendances'],
        user: AuthenticatedUser,
    ) {
        const classroom = await tx.class.findFirst({
            where: {
                id: classId, deletedAt: null,
                ...(user.role !== Role.SUPER_ADMIN && { schoolId: user.schoolId! }),
            },
            select: { schoolId: true },
        });
        if (!classroom) throw new NotFoundException('Class not found');

        const studentIds = [...new Set(entries.map((entry) => entry.studentId))];
        if (!entries.length || studentIds.length !== entries.length || await tx.student.count({
            where: { id: { in: studentIds }, schoolId: classroom.schoolId, currentClassId: classId, deletedAt: null },
        }) !== studentIds.length) throw new BadRequestException('Select each enrolled student once');

        const teacher = await tx.teacher.findFirst({
            where: { userId: user.id, schoolId: classroom.schoolId, deletedAt: null },
            select: { id: true },
        });
        if (!teacher && user.role === Role.TEACHER) throw new ForbiddenException('Teacher profile is unavailable');

        const attendanceDate = new Date(date.slice(0, 10));
        return Promise.all(entries.map((entry) => {
            const identity = { studentId: entry.studentId, classId, date: attendanceDate };
            const values = { status: entry.status, remarks: entry.remarks, markedById: teacher?.id ?? null, markedByUserId: user.id };
            return tx.attendance.upsert({
                where: { studentId_classId_date: identity },
                create: { ...identity, ...values },
                update: values,
                include: { student: { include: { user: { select: { firstName: true, lastName: true } } } } },
            });
        }));
    }

    async create(dto: CreateAttendanceDto, currentUser: AuthenticatedUser) {
        const [record] = await this.prisma.$transaction((tx) =>
            this.record(tx, dto.classId, dto.date, [dto], currentUser),
        );
        return record;
    }

    async bulkCreate(dto: BulkAttendanceDto, currentUser: AuthenticatedUser) {
        const records = await this.prisma.$transaction((tx) =>
            this.record(tx, dto.classId, dto.date, dto.attendances, currentUser),
        );
        return { count: records.length, message: 'Attendance marked successfully' };
    }

    async findAll(
        pagination: PaginationDto,
        currentUser: AuthenticatedUser,
        filters?: { classId?: string; studentId?: string; date?: string; from?: string; to?: string },
    ): Promise<PaginatedResult<any>> {
        const { skip, take, sortOrder } = pagination;
        const schoolId = currentUser.role === Role.SUPER_ADMIN ? undefined : currentUser.schoolId;

        const where: any = {
            ...(filters?.classId && { classId: filters.classId }),
            ...(filters?.studentId && { studentId: filters.studentId }),
            ...(filters?.date && { date: new Date(filters.date) }),
            ...(filters?.from && filters?.to && {
                date: { gte: new Date(filters.from), lte: new Date(filters.to) },
            }),
            ...(schoolId && { student: { schoolId } }),
        };

        const [attendances, total] = await Promise.all([
            this.prisma.attendance.findMany({
                where,
                skip,
                take,
                orderBy: { date: sortOrder || 'desc' },
                include: {
                    student: {
                        include: { user: { select: { firstName: true, lastName: true } } },
                    },
                    class: { select: { id: true, name: true } },
                    markedBy: {
                        include: { user: { select: { firstName: true, lastName: true } } },
                    },
                },
            }),
            this.prisma.attendance.count({ where }),
        ]);

        return createPaginatedResult(attendances, total, pagination.page!, pagination.limit!);
    }

    async findOne(id: string, currentUser: AuthenticatedUser) {
        const schoolId = currentUser.role === Role.SUPER_ADMIN ? undefined : currentUser.schoolId;

        const attendance = await this.prisma.attendance.findFirst({
            where: { id, ...(schoolId && { student: { schoolId } }) },
            include: {
                student: {
                    include: { user: { select: { firstName: true, lastName: true, email: true } } },
                },
                class: { select: { id: true, name: true, grade: true } },
                markedBy: {
                    include: { user: { select: { firstName: true, lastName: true } } },
                },
            },
        });

        if (!attendance) {
            throw new NotFoundException('Attendance record not found');
        }

        return attendance;
    }

    async update(id: string, dto: UpdateAttendanceDto, currentUser: AuthenticatedUser) {
        await this.findOne(id, currentUser);
        return this.prisma.attendance.update({
            where: { id },
            data: dto,
            include: {
                student: {
                    include: { user: { select: { firstName: true, lastName: true } } },
                },
            },
        });
    }

    async remove(id: string, currentUser: AuthenticatedUser) {
        await this.findOne(id, currentUser);
        await this.prisma.attendance.delete({ where: { id } });
        return { message: 'Attendance record deleted successfully' };
    }

    async getClassAttendanceByDate(classId: string, date: string, currentUser: AuthenticatedUser) {
        const schoolId = currentUser.role === Role.SUPER_ADMIN ? undefined : currentUser.schoolId;

        const attendances = await this.prisma.attendance.findMany({
            where: {
                classId,
                date: new Date(date),
                ...(schoolId && { student: { schoolId } }),
            },
            include: {
                student: {
                    include: { user: { select: { firstName: true, lastName: true } } },
                },
            },
            orderBy: { student: { user: { firstName: 'asc' } } },
        });

        return attendances;
    }
}
