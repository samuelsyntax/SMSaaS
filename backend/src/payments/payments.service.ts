import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { lockStudent } from '../common/prisma/student-lock';
import { CreateInvoiceDto, CreatePaymentDto, UpdateInvoiceStatusDto } from './dto';
import { PaginationDto } from '../common/dto';
import { createPaginatedResult, generateInvoiceNumber, generatePaymentNumber } from '../common/utils';
import { PaginatedResult, AuthenticatedUser, Role, PaymentStatus } from '../common/types';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class PaymentsService {
    constructor(private readonly prisma: PrismaService) { }

    private studentScope(user: AuthenticatedUser): Prisma.StudentWhereInput {
        return {
            deletedAt: null,
            ...(user.role !== Role.SUPER_ADMIN && { schoolId: user.schoolId! }),
            ...(user.role === Role.STUDENT && { userId: user.id }),
            ...(user.role === Role.PARENT && { parentLinks: { some: { parent: { userId: user.id, deletedAt: null } } } }),
        };
    }

    // ============================================================================
    // INVOICES
    // ============================================================================

    async createInvoice(dto: CreateInvoiceDto, currentUser: AuthenticatedUser) {
        const invoiceNumber = generateInvoiceNumber();

        const invoice = await this.prisma.$transaction(async (tx) => {
            const student = await tx.student.findFirst({
                where: { id: dto.studentId, ...this.studentScope(currentUser) },
                select: { schoolId: true },
            });
            if (!student) throw new NotFoundException('Student not found');
            await lockStudent(tx, dto.studentId);

            if (dto.registrationTermId && !await tx.academicTerm.findFirst({
                where: { id: dto.registrationTermId, academicYear: { schoolId: student.schoolId, deletedAt: null } },
                select: { id: true },
            })) throw new BadRequestException('Choose a registration term from the student’s institution');

            const feeIds = [...new Set(dto.items.flatMap((item) => item.feeStructureId ? [item.feeStructureId] : []))];
            if (feeIds.length && await tx.feeStructure.count({
                where: { id: { in: feeIds }, schoolId: student.schoolId, deletedAt: null },
            }) !== feeIds.length) throw new BadRequestException('Choose fees from the student school');

            const items = dto.items.map((item) => {
                const quantity = item.quantity ?? 1;
                const unitPrice = new Decimal(item.unitPrice);
                return { ...item, quantity, unitPrice, amount: unitPrice.mul(quantity) };
            });
            const subtotal = items.reduce((sum, item) => sum.plus(item.amount), new Decimal(0));
            const discount = new Decimal(dto.discount ?? 0);
            const tax = new Decimal(dto.tax ?? 0);
            const totalAmount = subtotal.minus(discount).plus(tax);
            if (totalAmount.lt(0) || [subtotal, discount, tax, totalAmount].some((amount) => amount.gte(100_000_000))) {
                throw new BadRequestException('Invoice totals are outside the supported range');
            }
            const inv = await tx.invoice.create({
                data: {
                    invoiceNumber,
                    studentId: dto.studentId,
                    registrationTermId: dto.registrationTermId || undefined,
                    dueDate: new Date(dto.dueDate),
                    subtotal,
                    discount,
                    tax,
                    totalAmount,
                    paidAmount: new Decimal(0),
                    balanceAmount: totalAmount,
                    status: totalAmount.isZero() ? PaymentStatus.PAID : PaymentStatus.PENDING,
                    notes: dto.notes,
                },
            });

            // Create invoice items
            await tx.invoiceItem.createMany({
                data: items.map((item) => ({ ...item, invoiceId: inv.id })),
            });

            return inv;
        });

        return this.getInvoice(invoice.id, currentUser);
    }

    async getInvoices(
        pagination: PaginationDto,
        currentUser: AuthenticatedUser,
        filters?: { studentId?: string; status?: PaymentStatus },
    ): Promise<PaginatedResult<any>> {
        const { skip, take, sortOrder } = pagination;
        const where: Prisma.InvoiceWhereInput = {
            deletedAt: null,
            ...(filters?.studentId && { studentId: filters.studentId }),
            ...(filters?.status && { status: filters.status }),
            student: this.studentScope(currentUser),
        };

        const [invoices, total] = await Promise.all([
            this.prisma.invoice.findMany({
                where,
                skip,
                take,
                orderBy: { createdAt: sortOrder || 'desc' },
                include: {
                    student: {
                        include: { user: { select: { firstName: true, lastName: true, email: true } } },
                    },
                    items: true,
                    registrationTerm: { select: { name: true, academicYear: { select: { name: true } } } },
                    _count: { select: { payments: true } },
                },
            }),
            this.prisma.invoice.count({ where }),
        ]);

        return createPaginatedResult(invoices, total, pagination.page!, pagination.limit!);
    }

    async getInvoice(id: string, currentUser: AuthenticatedUser) {
        const invoice = await this.prisma.invoice.findFirst({
            where: { id, deletedAt: null, student: this.studentScope(currentUser) },
            include: {
                student: {
                    include: {
                        user: { select: { firstName: true, lastName: true, email: true, phone: true } },
                        currentClass: { select: { id: true, name: true } },
                    },
                },
                items: {
                    include: { feeStructure: { select: { id: true, name: true } } },
                },
                payments: {
                    orderBy: { paymentDate: 'desc' },
                },
                registrationTerm: { select: { name: true, academicYear: { select: { name: true } } } },
            },
        });

        if (!invoice) throw new NotFoundException('Invoice not found');
        return invoice;
    }

    async updateInvoiceStatus(id: string, dto: UpdateInvoiceStatusDto, currentUser: AuthenticatedUser) {
        const invoice = await this.getInvoice(id, currentUser);
        return this.prisma.$transaction(async (tx) => {
            await lockStudent(tx, invoice.studentId);
            const { count } = await tx.invoice.updateMany({
                where: { id, deletedAt: null }, data: { status: dto.status },
            });
            if (!count) throw new NotFoundException('Invoice not found');
            return tx.invoice.findUniqueOrThrow({ where: { id } });
        });
    }

    async deleteInvoice(id: string, currentUser: AuthenticatedUser) {
        const invoice = await this.getInvoice(id, currentUser);

        await this.prisma.$transaction(async (tx) => {
            await lockStudent(tx, invoice.studentId);
            if (await tx.payment.findFirst({ where: { invoiceId: id }, select: { id: true } })) {
                throw new BadRequestException('Cannot delete invoice with existing payments');
            }
            const { count } = await tx.invoice.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
            if (!count) throw new NotFoundException('Invoice not found');
        });
        return { message: 'Invoice deleted successfully' };
    }

    // ============================================================================
    // PAYMENTS
    // ============================================================================

    async createPayment(dto: CreatePaymentDto, currentUser: AuthenticatedUser) {
        const invoice = await this.getInvoice(dto.invoiceId, currentUser);

        const amount = new Decimal(dto.amount);
        if (invoice.status === PaymentStatus.CANCELLED || amount.gt(invoice.balanceAmount)) {
            throw new BadRequestException('Payment exceeds the available balance or the invoice is cancelled');
        }

        const balanceAmount = invoice.balanceAmount.minus(amount);
        return this.prisma.$transaction(async (tx) => {
            await lockStudent(tx, invoice.studentId);
            const updated = await tx.invoice.updateMany({
                where: { id: invoice.id, deletedAt: null, status: invoice.status, balanceAmount: invoice.balanceAmount },
                data: {
                    paidAmount: { increment: amount },
                    balanceAmount,
                    status: balanceAmount.isZero() ? PaymentStatus.PAID : PaymentStatus.PARTIAL,
                },
            });
            if (!updated.count) throw new ConflictException('The invoice changed. Refresh the balance and try again.');
            return tx.payment.create({
                data: {
                    paymentNumber: generatePaymentNumber(),
                    invoiceId: dto.invoiceId,
                    amount,
                    paymentMethod: dto.paymentMethod,
                    referenceNumber: dto.referenceNumber,
                    notes: dto.notes,
                    receivedById: currentUser.id,
                },
            });
        });
    }

    async getPayments(
        pagination: PaginationDto,
        currentUser: AuthenticatedUser,
        filters?: { invoiceId?: string; from?: string; to?: string },
    ): Promise<PaginatedResult<any>> {
        const { skip, take, sortOrder } = pagination;
        const schoolId = currentUser.role === Role.SUPER_ADMIN ? undefined : currentUser.schoolId;

        const where: any = {
            ...(filters?.invoiceId && { invoiceId: filters.invoiceId }),
            ...(filters?.from && filters?.to && {
                paymentDate: { gte: new Date(filters.from), lte: new Date(filters.to) },
            }),
            ...(schoolId && { invoice: { student: { schoolId } } }),
        };

        const [payments, total] = await Promise.all([
            this.prisma.payment.findMany({
                where,
                skip,
                take,
                orderBy: { paymentDate: sortOrder || 'desc' },
                include: {
                    invoice: {
                        include: {
                            student: {
                                include: { user: { select: { firstName: true, lastName: true } } },
                            },
                        },
                    },
                },
            }),
            this.prisma.payment.count({ where }),
        ]);

        return createPaginatedResult(payments, total, pagination.page!, pagination.limit!);
    }

    async getPayment(id: string, currentUser: AuthenticatedUser) {
        const payment = await this.prisma.payment.findFirst({
            where: { id, invoice: { deletedAt: null, student: this.studentScope(currentUser) } },
            include: {
                invoice: {
                    include: {
                        student: {
                            include: { user: { select: { firstName: true, lastName: true, email: true } } },
                        },
                    },
                },
            },
        });

        if (!payment) throw new NotFoundException('Payment not found');
        return payment;
    }

    // ============================================================================
    // STUDENT FEE STATEMENT
    // ============================================================================

    async getStudentFeeStatement(studentId: string, currentUser: AuthenticatedUser) {
        const schoolId = currentUser.role === Role.SUPER_ADMIN ? undefined : currentUser.schoolId;

        const student = await this.prisma.student.findFirst({
            where: { id: studentId, ...this.studentScope(currentUser) },
            include: {
                user: { select: { firstName: true, lastName: true, email: true } },
                currentClass: { select: { id: true, name: true } },
            },
        });

        if (!student) throw new NotFoundException('Student not found');

        const invoices = await this.prisma.invoice.findMany({
            where: { studentId, deletedAt: null },
            include: { payments: true },
            orderBy: { createdAt: 'desc' },
        });

        const totalDue = invoices.reduce((sum, inv) => sum + Number(inv.totalAmount), 0);
        const totalPaid = invoices.reduce((sum, inv) => sum + Number(inv.paidAmount), 0);
        const currentBalance = totalDue - totalPaid;

        return {
            student: {
                id: student.id,
                studentId: student.studentId,
                name: `${student.user.firstName} ${student.user.lastName}`,
                email: student.user.email,
                class: student.currentClass?.name,
            },
            invoices: invoices.map((inv) => ({
                invoiceNumber: inv.invoiceNumber,
                issueDate: inv.issueDate,
                dueDate: inv.dueDate,
                totalAmount: Number(inv.totalAmount),
                paidAmount: Number(inv.paidAmount),
                balance: Number(inv.balanceAmount),
                status: inv.status,
            })),
            summary: {
                totalDue,
                totalPaid,
                currentBalance,
            },
        };
    }
}
