import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { setTimeout as delay } from 'node:timers/promises';
import { PrismaService } from '../common/prisma';
import { lockStudent } from '../common/prisma/student-lock';
import { AuthenticatedUser, Role } from '../common/types';
import { createPaginatedResult } from '../common/utils';
import { CourseOfferingDto, CoursePolicyDto, DepartmentDto, RegistrationQueueDto, ReviewRegistrationDto, SubmitRegistrationDto } from './course-registration.dto';

const courseInclude = {
    courses: { include: { offering: { include: { subject: { select: { name: true, code: true, deletedAt: true } } } } } },
} satisfies Prisma.CourseRegistrationInclude;
const termSelect = {
    id: true, name: true, termNumber: true, registrationOpen: true,
    academicYearId: true, academicYear: { select: { name: true, isCurrent: true } },
} satisfies Prisma.AcademicTermSelect;

@Injectable()
export class CourseRegistrationService {
    constructor(private readonly prisma: PrismaService) {}

    private school(user: AuthenticatedUser) {
        if (!user.schoolId) throw new ForbiddenException('An institution account is required');
        return user.schoolId;
    }

    private departmentScope(user: AuthenticatedUser): Prisma.DepartmentWhereInput {
        return {
            schoolId: this.school(user),
            ...(user.role === Role.TEACHER && { reviewers: { some: { userId: user.id } } }),
        };
    }

    private async department(id: string, user: AuthenticatedUser) {
        const department = await this.prisma.department.findFirst({ where: { id, ...this.departmentScope(user) } });
        if (!department) throw new NotFoundException('Department not found');
        return department;
    }

    private termsFor(schoolId: string): Prisma.AcademicTermWhereInput {
        return { academicYear: { schoolId, deletedAt: null } };
    }

    private async term(tx: Prisma.TransactionClient, schoolId: string, id: string) {
        const term = await tx.academicTerm.findFirst({
            where: { id, ...this.termsFor(schoolId) },
            select: termSelect,
        });
        if (!term) throw new NotFoundException('Academic term not found');
        return term;
    }

    private async policy(tx: Prisma.TransactionClient, schoolId: string) {
        return tx.school.findUniqueOrThrow({
            where: { id: schoolId },
            select: { registrationRequiresPayment: true, registrationMaxCredits: true },
        });
    }

    private async billing(tx: Prisma.TransactionClient, studentId: string, termId: string, required: boolean) {
        if (!required) return { eligible: true, reason: null };
        const invoices = await tx.invoice.findMany({
            where: { studentId, registrationTermId: termId, deletedAt: null, status: { not: 'CANCELLED' } },
            select: { status: true, balanceAmount: true },
        });
        if (!invoices.length) return { eligible: false, reason: 'No active invoice is linked to this term. Contact the bursary.' };
        if (invoices.some((invoice) => invoice.status !== 'PAID' || !invoice.balanceAmount.isZero())) {
            return { eligible: false, reason: 'Pay all invoices linked to this term before registering.' };
        }
        return { eligible: true, reason: null };
    }

    private async activeEnrollment(tx: Prisma.TransactionClient, studentId: string, academicYearId: string) {
        return tx.enrollment.findFirst({
            where: { studentId, academicYearId, deletedAt: null, status: 'ACTIVE', class: { deletedAt: null } },
            select: { id: true },
        });
    }

    private async student(tx: Prisma.TransactionClient, user: AuthenticatedUser) {
        const student = await tx.student.findFirst({
            where: { userId: user.id, schoolId: this.school(user), deletedAt: null },
            select: {
                id: true, studentId: true, departmentId: true,
                department: { select: { id: true, code: true, name: true } },
                user: { select: { firstName: true, lastName: true } },
            },
        });
        if (!student) throw new NotFoundException('Student profile not found');
        return student;
    }

    private async consistent<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
        const attempts = 5;
        for (let attempt = 0; attempt < attempts; attempt++) {
            try {
                return await this.prisma.$transaction(operation, { isolationLevel: 'ReadCommitted' });
            } catch (error) {
                if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !['P2002', 'P2034'].includes(error.code)) throw error;
                if (error.code === 'P2002' || attempt === attempts - 1) break;
                // PostgreSQL rolled back the entire transaction. Recheck the student's submitted version on retry.
                await delay(20 * 2 ** attempt + Math.random() * 30);
            }
        }
        throw new ConflictException('Registration data changed during this request. Refresh and try again.');
    }

    async catalog(user: AuthenticatedUser) {
        const schoolId = this.school(user);
        const [terms, departments, policy] = await Promise.all([
            this.prisma.academicTerm.findMany({
                where: this.termsFor(schoolId), select: termSelect,
                orderBy: [{ academicYear: { startDate: 'desc' } }, { termNumber: 'asc' }],
            }),
            this.prisma.department.findMany({
                where: this.departmentScope(user), orderBy: { name: 'asc' },
                select: { id: true, name: true, code: true },
            }),
            this.policy(this.prisma, schoolId),
        ]);
        return { terms, departments, policy };
    }

    async createDepartment(dto: DepartmentDto, user: AuthenticatedUser) {
        try {
            return await this.prisma.department.create({
                data: { schoolId: this.school(user), name: dto.name, code: dto.code.toUpperCase() },
            });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                throw new ConflictException('Department code already exists');
            }
            throw error;
        }
    }

    async assignStudent(user: AuthenticatedUser, departmentId: string, studentId: string) {
        await this.department(departmentId, user);
        const result = await this.prisma.student.updateMany({
            where: { id: studentId, schoolId: this.school(user), deletedAt: null },
            data: { departmentId },
        });
        if (!result.count) throw new NotFoundException('Student not found');
        return { studentId, departmentId };
    }

    async assignReviewer(user: AuthenticatedUser, departmentId: string, userId: string) {
        await this.department(departmentId, user);
        const reviewer = await this.prisma.user.findFirst({
            where: { id: userId, schoolId: this.school(user), role: 'TEACHER', isActive: true, deletedAt: null },
            select: { id: true },
        });
        if (!reviewer) throw new NotFoundException('Lecturer not found');
        return this.prisma.departmentReviewer.upsert({
            where: { departmentId_userId: { departmentId, userId } },
            create: { departmentId, userId }, update: {},
        });
    }

    async removeReviewer(user: AuthenticatedUser, departmentId: string, userId: string) {
        await this.department(departmentId, user);
        await this.prisma.departmentReviewer.deleteMany({ where: { departmentId, userId } });
        return { departmentId, userId };
    }

    async reviewers(user: AuthenticatedUser, departmentId: string) {
        await this.department(departmentId, user);
        return this.prisma.departmentReviewer.findMany({
            where: { departmentId, user: { deletedAt: null, isActive: true, schoolId: this.school(user), role: 'TEACHER' } },
            select: { user: { select: { id: true, firstName: true, lastName: true } } },
        });
    }

    updatePolicy(user: AuthenticatedUser, dto: CoursePolicyDto) {
        return this.prisma.school.update({
            where: { id: this.school(user) },
            data: { registrationRequiresPayment: dto.requiresPayment, registrationMaxCredits: dto.maxCredits },
            select: { registrationRequiresPayment: true, registrationMaxCredits: true },
        });
    }

    async updateWindow(user: AuthenticatedUser, termId: string, open: boolean) {
        const result = await this.prisma.academicTerm.updateMany({
            where: { id: termId, ...this.termsFor(this.school(user)) },
            data: { registrationOpen: open },
        });
        if (!result.count) throw new NotFoundException('Academic term not found');
        return { id: termId, registrationOpen: open };
    }

    async offerings(user: AuthenticatedUser, departmentId: string, termId: string) {
        await this.department(departmentId, user);
        await this.term(this.prisma, this.school(user), termId);
        return this.prisma.courseOffering.findMany({
            where: { departmentId, termId, subject: { deletedAt: null } },
            include: { subject: { select: { name: true, code: true } } },
            orderBy: { subject: { code: 'asc' } },
        });
    }

    async createOffering(user: AuthenticatedUser, dto: CourseOfferingDto) {
        const schoolId = this.school(user);
        const [department, term, subject] = await Promise.all([
            this.department(dto.departmentId, user),
            this.term(this.prisma, schoolId, dto.termId),
            this.prisma.subject.findFirst({
                where: { id: dto.subjectId, schoolId, deletedAt: null },
                select: { id: true, creditHours: true },
            }),
        ]);
        if (!subject) throw new NotFoundException('Course not found');
        try {
            return await this.prisma.courseOffering.create({
                data: { departmentId: department.id, termId: term.id, subjectId: subject.id, credits: subject.creditHours },
            });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                throw new ConflictException('This course is already offered for this department and term');
            }
            throw error;
        }
    }

    async mine(user: AuthenticatedUser, requestedTerm?: string) {
        const schoolId = this.school(user);
        const [student, terms, policy] = await Promise.all([
            this.student(this.prisma, user),
            this.prisma.academicTerm.findMany({
                where: this.termsFor(schoolId), select: termSelect,
                orderBy: [{ academicYear: { startDate: 'desc' } }, { termNumber: 'asc' }],
            }),
            this.policy(this.prisma, schoolId),
        ]);
        const term = requestedTerm ? terms.find(({ id }) => id === requestedTerm) :
            terms.find((item) => item.academicYear.isCurrent && item.registrationOpen) ?? terms[0];
        if (requestedTerm && !term) throw new NotFoundException('Academic term not found');
        if (!term) return { student, terms, term: null, policy, offerings: [], registration: null, billing: null, enrolled: false };
        const [offerings, registration, billing, enrollment] = await Promise.all([
            student.departmentId ? this.prisma.courseOffering.findMany({
                where: { termId: term.id, departmentId: student.departmentId, subject: { deletedAt: null } },
                include: { subject: { select: { code: true, name: true } } }, orderBy: { subject: { code: 'asc' } },
            }) : [],
            this.prisma.courseRegistration.findUnique({
                where: { studentId_termId: { studentId: student.id, termId: term.id } },
                include: { ...courseInclude, department: { select: { id: true, code: true, name: true } } },
            }),
            this.billing(this.prisma, student.id, term.id, policy.registrationRequiresPayment),
            this.activeEnrollment(this.prisma, student.id, term.academicYearId),
        ]);
        return { student, terms, term, policy, offerings, registration, billing, enrolled: !!enrollment };
    }

    submit(user: AuthenticatedUser, dto: SubmitRegistrationDto) {
        const schoolId = this.school(user);
        return this.consistent(async (tx) => {
            const identity = await this.student(tx, user);
            await lockStudent(tx, identity.id);
            const student = await this.student(tx, user);
            if (!student.departmentId) throw new BadRequestException('Ask your institution to assign you to a department');
            const term = await this.term(tx, schoolId, dto.termId);
            if (!term.registrationOpen) throw new ConflictException('Registration is closed for this term');
            if (!await this.activeEnrollment(tx, student.id, term.academicYearId)) {
                throw new BadRequestException('An active enrollment for this academic year is required');
            }
            const policy = await this.policy(tx, schoolId);
            const billing = await this.billing(tx, student.id, term.id, policy.registrationRequiresPayment);
            if (!billing.eligible) throw new BadRequestException(billing.reason);

            const offerings = await tx.courseOffering.findMany({
                where: { id: { in: dto.offeringIds }, termId: term.id, departmentId: student.departmentId, subject: { deletedAt: null } },
                select: { id: true, credits: true },
            });
            if (offerings.length !== dto.offeringIds.length || !offerings.length) {
                throw new BadRequestException('Select courses offered by your department for this term');
            }
            const credits = offerings.reduce((sum, offering) => sum + offering.credits, 0);
            if (credits > policy.registrationMaxCredits) {
                throw new BadRequestException(`Registration exceeds the ${policy.registrationMaxCredits}-credit limit`);
            }
            const where = { studentId_termId: { studentId: student.id, termId: term.id } };
            const existing = await tx.courseRegistration.findUnique({ where });
            if ((existing?.version ?? 0) !== dto.version) throw new ConflictException('Refresh before submitting this registration');
            if (existing && existing.status !== 'RETURNED') throw new ConflictException('This registration has already been submitted');

            const create = offerings.map(({ id }) => ({ offeringId: id }));
            if (!existing) {
                return tx.courseRegistration.create({
                    data: { studentId: student.id, termId: term.id, departmentId: student.departmentId, courses: { create } },
                    include: courseInclude,
                });
            }
            return tx.courseRegistration.update({
                where,
                data: {
                    status: 'SUBMITTED', version: { increment: 1 }, submittedAt: new Date(), departmentId: student.departmentId,
                    reviewedAt: null, reviewerId: null, comment: null, courses: { deleteMany: {}, create },
                },
                include: courseInclude,
            });
        });
    }

    async queue(user: AuthenticatedUser, query: RegistrationQueueDto) {
        const where: Prisma.CourseRegistrationWhereInput = {
            department: this.departmentScope(user), student: { deletedAt: null },
            termId: query.termId, departmentId: query.departmentId, status: query.status,
        };
        const [rows, total] = await Promise.all([
            this.prisma.courseRegistration.findMany({
                where, skip: query.skip, take: query.take, orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
                include: {
                    ...courseInclude,
                    department: { select: { code: true, name: true } },
                    term: { select: termSelect },
                    student: { select: { studentId: true, user: { select: { firstName: true, lastName: true } } } },
                },
            }),
            this.prisma.courseRegistration.count({ where }),
        ]);
        return createPaginatedResult(rows, total, query.page!, query.limit!);
    }

    review(user: AuthenticatedUser, id: string, dto: ReviewRegistrationDto) {
        const schoolId = this.school(user);
        return this.consistent(async (tx) => {
            const scope: Prisma.CourseRegistrationWhereInput = {
                id, department: this.departmentScope(user), student: { schoolId, deletedAt: null },
            };
            const identity = await tx.courseRegistration.findFirst({ where: scope, select: { studentId: true } });
            if (!identity) throw new NotFoundException('Registration not found');
            await lockStudent(tx, identity.studentId);
            const registration = await tx.courseRegistration.findFirst({
                where: scope,
                include: { student: { select: { departmentId: true } }, term: { select: { academicYearId: true } }, ...courseInclude },
            });
            if (!registration) throw new NotFoundException('Registration not found');
            if (registration.status !== 'SUBMITTED' || registration.version !== dto.version) {
                throw new ConflictException('This registration has already changed. Refresh and try again.');
            }
            if (dto.decision === 'RETURNED' && !dto.comment) throw new BadRequestException('Explain what the student should correct');
            if (dto.decision === 'APPROVED') {
                if (registration.student.departmentId !== registration.departmentId ||
                    !await this.activeEnrollment(tx, registration.studentId, registration.term.academicYearId)) {
                    throw new BadRequestException('The student no longer meets the department and enrollment requirements');
                }
                const policy = await this.policy(tx, schoolId);
                const billing = await this.billing(tx, registration.studentId, registration.termId, policy.registrationRequiresPayment);
                if (!billing.eligible) throw new BadRequestException(billing.reason);
                if (registration.courses.some(({ offering }) => offering.subject.deletedAt)) {
                    throw new BadRequestException('A selected course is no longer available. Return the registration for changes.');
                }
                const credits = registration.courses.reduce((sum, { offering }) => sum + offering.credits, 0);
                if (credits > policy.registrationMaxCredits) throw new BadRequestException('The selected courses exceed the current credit limit');
            }
            return tx.courseRegistration.update({
                where: { id, version: dto.version, status: 'SUBMITTED' },
                data: { status: dto.decision, version: { increment: 1 }, reviewedAt: new Date(), reviewerId: user.id, comment: dto.comment || null },
            });
        });
    }
}
