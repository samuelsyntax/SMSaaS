import {
    Injectable,
    NotFoundException,
    ConflictException,
    BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateSchoolDto, ProvisionSchoolDto, UpdateSchoolDto } from './dto';
import { PaginationDto } from '../common/dto';
import { createPaginatedResult } from '../common/utils';
import { AuthenticatedUser, PaginatedResult, Role } from '../common/types';

@Injectable()
export class SchoolsService {
    constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) { }

    async provision(dto: ProvisionSchoolDto) {
        const { adminFirstName, adminLastName, adminEmail, adminPassword,
            academicYearName, academicYearStart, academicYearEnd, termType, ...school } = dto;
        const startDate = new Date(academicYearStart);
        const endDate = new Date(academicYearEnd);
        const day = 86_400_000;
        const termCount = { SEMESTER: 2, TRIMESTER: 3, QUARTER: 4 }[termType];
        const days = (endDate.getTime() - startDate.getTime()) / day + 1;
        if (!Number.isFinite(days) || days < termCount ||
            startDate.toISOString().slice(0, 10) !== academicYearStart ||
            endDate.toISOString().slice(0, 10) !== academicYearEnd) {
            throw new BadRequestException('Enter a valid academic year date range with room for every term');
        }
        if (Buffer.byteLength(adminPassword, 'utf8') > 72) {
            throw new BadRequestException('Administrator password exceeds 72 UTF-8 bytes');
        }

        const password = await bcrypt.hash(adminPassword, Number(this.config.get('BCRYPT_ROUNDS') || 10));
        const terms = Array.from({ length: termCount }, (_, index) => ({
            name: `Term ${index + 1}`,
            termNumber: index + 1,
            startDate: new Date(startDate.getTime() + Math.floor(days * index / termCount) * day),
            endDate: new Date(startDate.getTime() + (Math.floor(days * (index + 1) / termCount) - 1) * day),
        }));

        try {
            return await this.prisma.school.create({
                data: {
                    ...school,
                    users: { create: { firstName: adminFirstName, lastName: adminLastName, email: adminEmail, password, role: 'SCHOOL_ADMIN' } },
                    academicYears: { create: { name: academicYearName, startDate, endDate, isCurrent: true, termType, terms: { create: terms } } },
                },
            });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                const field = Array.isArray(error.meta?.target) && error.meta.target.includes('email') ? 'Administrator email' : 'School code';
                throw new ConflictException(`${field} already exists`);
            }
            throw error;
        }
    }

    async create(dto: CreateSchoolDto) {
        const existingSchool = await this.prisma.school.findUnique({
            where: { code: dto.code },
        });

        if (existingSchool) {
            throw new ConflictException('School code already exists');
        }

        return this.prisma.school.create({
            data: dto,
        });
    }

    async findAll(pagination: PaginationDto): Promise<PaginatedResult<any>> {
        const { skip, take, search, sortBy, sortOrder } = pagination;

        const where: any = { deletedAt: null };

        if (search) {
            where.OR = [
                { name: { contains: search, mode: 'insensitive' } },
                { code: { contains: search, mode: 'insensitive' } },
                { city: { contains: search, mode: 'insensitive' } },
            ];
        }

        const [schools, total] = await Promise.all([
            this.prisma.school.findMany({
                where,
                skip,
                take,
                orderBy: sortBy ? { [sortBy]: sortOrder } : { createdAt: 'desc' },
                include: {
                    _count: {
                        select: { users: true, students: true, teachers: true, classes: true },
                    },
                },
            }),
            this.prisma.school.count({ where }),
        ]);

        return createPaginatedResult(schools, total, pagination.page!, pagination.limit!);
    }

    async findOne(id: string, user?: AuthenticatedUser) {
        if (user && user.role !== Role.SUPER_ADMIN && user.schoolId !== id) {
            throw new NotFoundException('School not found');
        }
        const school = await this.prisma.school.findFirst({
            where: { id, deletedAt: null },
            include: {
                _count: {
                    select: { users: true, students: true, teachers: true, classes: true },
                },
            },
        });

        if (!school) {
            throw new NotFoundException('School not found');
        }

        return school;
    }

    async update(id: string, dto: UpdateSchoolDto) {
        await this.findOne(id);

        if (dto.code) {
            const existingSchool = await this.prisma.school.findFirst({
                where: { code: dto.code, id: { not: id } },
            });
            if (existingSchool) {
                throw new ConflictException('School code already exists');
            }
        }

        return this.prisma.school.update({
            where: { id },
            data: dto,
        });
    }

    async remove(id: string) {
        await this.findOne(id);

        await this.prisma.school.update({
            where: { id },
            data: { deletedAt: new Date(), isActive: false },
        });

        return { message: 'School deleted successfully' };
    }
}
