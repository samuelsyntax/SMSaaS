import {
    Injectable,
    NotFoundException,
    ConflictException,
    ForbiddenException,
    BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateGuardianDto, CreateStudentDto, UpdateStudentDto } from './dto';
import { PaginationDto } from '../common/dto';
import { createPaginatedResult } from '../common/utils';
import { PaginatedResult, AuthenticatedUser, Role } from '../common/types';
import { PortalService } from '../portal/portal.service';
import { validateStudentFields } from '../portal/portal-config';

@Injectable()
export class StudentsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly configService: ConfigService,
        private readonly portals: PortalService,
    ) { }

    private async intakeFields(schoolId: string, values: Record<string, unknown>, creating: boolean) {
        const { configuration } = await this.portals.current(schoolId);
        try {
            return validateStudentFields(configuration, values, creating);
        } catch (error) {
            throw new BadRequestException(error instanceof Error ? error.message : 'Invalid student fields');
        }
    }

    async create(dto: CreateStudentDto, currentUser: AuthenticatedUser) {
        // Check email uniqueness
        const existingUser = await this.prisma.user.findUnique({
            where: { email: dto.email },
        });
        if (existingUser) {
            throw new ConflictException('Email already exists');
        }

        const schoolId = currentUser.role === Role.SUPER_ADMIN
            ? dto.currentClassId
                ? (await this.prisma.class.findUnique({ where: { id: dto.currentClassId } }))?.schoolId
                : null
            : currentUser.schoolId;

        if (!schoolId) {
            throw new ForbiddenException('School ID is required');
        }
        const customFields = await this.intakeFields(schoolId, dto.customFields ?? {}, true);

        // Generate student ID
        const studentCount = await this.prisma.student.count({
            where: { schoolId },
        });
        const studentId = this.prisma.generatePrefixedId('STU', studentCount + 1);

        // Hash password
        const hashedPassword = await bcrypt.hash(
            dto.password,
            parseInt(this.configService.get('BCRYPT_ROUNDS') || '10'),
        );

        // Create user and student in transaction
        const result = await this.prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    email: dto.email,
                    password: hashedPassword,
                    firstName: dto.firstName,
                    lastName: dto.lastName,
                    phone: dto.phone,
                    role: Role.STUDENT,
                    schoolId,
                },
            });

            const student = await tx.student.create({
                data: {
                    studentId,
                    userId: user.id,
                    schoolId,
                    dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
                    gender: dto.gender,
                    address: dto.address,
                    city: dto.city,
                    state: dto.state,
                    country: dto.country,
                    emergencyContact: dto.emergencyContact,
                    emergencyPhone: dto.emergencyPhone,
                    bloodGroup: dto.bloodGroup,
                    medicalNotes: dto.medicalNotes,
                    currentClassId: dto.currentClassId,
                    customFields,
                },
                include: {
                    user: {
                        select: {
                            id: true,
                            email: true,
                            firstName: true,
                            lastName: true,
                            phone: true,
                            isActive: true,
                        },
                    },
                    currentClass: {
                        select: { id: true, name: true, grade: true },
                    },
                },
            });

            return student;
        });

        return result;
    }

    async createGuardian(studentId: string, dto: CreateGuardianDto, currentUser: AuthenticatedUser) {
        const schoolId = currentUser.schoolId;
        if (!schoolId) throw new ForbiddenException('School ID is required');
        const password = await bcrypt.hash(dto.password, parseInt(this.configService.get('BCRYPT_ROUNDS') || '10'));
        try {
            return await this.prisma.$transaction(async (tx) => {
                const student = await tx.student.findFirst({ where: { id: studentId, schoolId, deletedAt: null }, select: { id: true } });
                if (!student) throw new NotFoundException('Student not found');
                const guardian = await tx.parent.create({
                    data: {
                        school: { connect: { id: schoolId } },
                        relationship: dto.relationship.trim(),
                        user: { create: {
                            school: { connect: { id: schoolId } }, role: Role.PARENT, email: dto.email.trim().toLowerCase(), password,
                            firstName: dto.firstName.trim(), lastName: dto.lastName.trim(),
                        } },
                        studentLinks: { create: { student: { connect: { id: studentId } } } },
                    },
                    select: { id: true, user: { select: { email: true, firstName: true, lastName: true } } },
                });
                return guardian;
            });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                throw new ConflictException('This email already has an account.');
            }
            throw error;
        }
    }

    async findAll(
        pagination: PaginationDto,
        currentUser: AuthenticatedUser,
        classId?: string,
    ): Promise<PaginatedResult<any>> {
        const { skip, take, search, sortBy, sortOrder } = pagination;

        const schoolId = currentUser.role === Role.SUPER_ADMIN ? undefined : currentUser.schoolId;

        const where: any = {
            deletedAt: null,
            ...(schoolId && { schoolId }),
            ...(classId && { currentClassId: classId }),
        };

        if (search) {
            where.OR = [
                { studentId: { contains: search, mode: 'insensitive' } },
                { user: { firstName: { contains: search, mode: 'insensitive' } } },
                { user: { lastName: { contains: search, mode: 'insensitive' } } },
                { user: { email: { contains: search, mode: 'insensitive' } } },
            ];
        }

        const [students, total] = await Promise.all([
            this.prisma.student.findMany({
                where,
                skip,
                take,
                orderBy: sortBy === 'name'
                    ? { user: { firstName: sortOrder } }
                    : { createdAt: sortOrder || 'desc' },
                include: {
                    user: {
                        select: {
                            id: true,
                            email: true,
                            firstName: true,
                            lastName: true,
                            phone: true,
                            isActive: true,
                        },
                    },
                    currentClass: {
                        select: { id: true, name: true, grade: true },
                    },
                },
            }),
            this.prisma.student.count({ where }),
        ]);

        return createPaginatedResult(students, total, pagination.page!, pagination.limit!);
    }

    async findOne(id: string, currentUser: AuthenticatedUser) {
        const schoolId = currentUser.role === Role.SUPER_ADMIN ? undefined : currentUser.schoolId;

        const student = await this.prisma.student.findFirst({
            where: {
                id,
                deletedAt: null,
                ...(schoolId && { schoolId }),
                ...(currentUser.role === Role.STUDENT && { userId: currentUser.id }),
                ...(currentUser.role === Role.PARENT && { parentLinks: { some: { parent: { userId: currentUser.id, deletedAt: null } } } }),
            },
            include: {
                user: {
                    select: {
                        id: true,
                        email: true,
                        firstName: true,
                        lastName: true,
                        phone: true,
                        avatar: true,
                        isActive: true,
                        lastLoginAt: true,
                        createdAt: true,
                    },
                },
                currentClass: {
                    select: { id: true, name: true, grade: true, section: true },
                },
                school: {
                    select: { id: true, name: true },
                },
                enrollments: {
                    include: {
                        class: { select: { id: true, name: true } },
                        academicYear: { select: { id: true, name: true } },
                    },
                },
            },
        });

        if (!student) {
            throw new NotFoundException('Student not found');
        }

        return student;
    }

    async update(id: string, dto: UpdateStudentDto, currentUser: AuthenticatedUser) {
        const student = await this.findOne(id, currentUser);
        const fieldUpdates = dto.customFields ? await this.intakeFields(student.schoolId, dto.customFields, false) : undefined;

        // Check email uniqueness if changing
        if (dto.email && dto.email !== student.user.email) {
            const existingUser = await this.prisma.user.findUnique({
                where: { email: dto.email },
            });
            if (existingUser) {
                throw new ConflictException('Email already exists');
            }
        }

        // Extract user fields
        const userFields: any = {};
        if (dto.email) userFields.email = dto.email;
        if (dto.firstName) userFields.firstName = dto.firstName;
        if (dto.lastName) userFields.lastName = dto.lastName;
        if (dto.phone !== undefined) userFields.phone = dto.phone;
        if (dto.password) {
            userFields.password = await bcrypt.hash(
                dto.password,
                parseInt(this.configService.get('BCRYPT_ROUNDS') || '10'),
            );
        }

        // Update in transaction
        await this.prisma.$transaction(async (tx) => {
            if (Object.keys(userFields).length > 0) {
                await tx.user.update({
                    where: { id: student.user.id },
                    data: userFields,
                });
            }

            await tx.student.update({
                where: { id },
                data: {
                    dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
                    gender: dto.gender,
                    address: dto.address,
                    city: dto.city,
                    state: dto.state,
                    country: dto.country,
                    emergencyContact: dto.emergencyContact,
                    emergencyPhone: dto.emergencyPhone,
                    bloodGroup: dto.bloodGroup,
                    medicalNotes: dto.medicalNotes,
                    currentClassId: dto.currentClassId,
                    customFields: fieldUpdates && { ...(student.customFields as Record<string, string | number | boolean | null>), ...fieldUpdates },
                },
            });
        });

        return this.findOne(id, currentUser);
    }

    async remove(id: string, currentUser: AuthenticatedUser) {
        const student = await this.findOne(id, currentUser);

        await this.prisma.$transaction(async (tx) => {
            await tx.user.update({
                where: { id: student.user.id },
                data: { deletedAt: new Date() },
            });
            await tx.student.update({
                where: { id },
                data: { deletedAt: new Date() },
            });
        });

        return { message: 'Student deleted successfully' };
    }
}
