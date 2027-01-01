import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma';
import { AuthenticatedUser, Role } from '../common/types';
import { CourseRegistrationService } from './course-registration.service';

describe('course review concurrency', () => {
    const reviewer: AuthenticatedUser = {
        id: 'lecturer', email: 'reviewer@example.test', firstName: 'Course', lastName: 'Reviewer',
        role: Role.TEACHER, schoolId: 'institution',
    };
    const request = { decision: 'RETURNED' as const, version: 1, comment: 'Choose a course in your department.' };
    const serializationFailure = new Prisma.PrismaClientKnownRequestError('Transaction rolled back', {
        code: 'P2034', clientVersion: '5.22.0',
    });

    function serviceAt(version: number) {
        const courseRegistration = {
            findFirst: jest.fn().mockResolvedValue({ id: 'registration', studentId: 'learner', status: 'SUBMITTED', version }),
            update: jest.fn().mockResolvedValue({ id: 'registration', status: 'RETURNED', version: version + 1 }),
        };
        const transaction = jest.fn((operation: (tx: unknown) => Promise<unknown>) => operation({
            courseRegistration, $queryRaw: jest.fn().mockResolvedValue([{ id: 'learner' }]),
        }));
        const service = new CourseRegistrationService({ $transaction: transaction } as unknown as PrismaService);
        return { service, transaction, courseRegistration };
    }

    it('retries a rolled-back serialization conflict and records one decision', async () => {
        const { service, transaction, courseRegistration } = serviceAt(1);
        transaction.mockRejectedValueOnce(serializationFailure);

        await expect(service.review(reviewer, 'registration', request)).resolves.toMatchObject({ status: 'RETURNED', version: 2 });
        expect(transaction).toHaveBeenCalledTimes(2);
        expect(courseRegistration.update).toHaveBeenCalledTimes(1);
        expect(courseRegistration.findFirst).toHaveBeenCalledWith(expect.objectContaining({
            where: expect.objectContaining({ department: { schoolId: 'institution', reviewers: { some: { userId: 'lecturer' } } } }),
        }));
    });

    it('rechecks the submitted version after retry and preserves the newer record', async () => {
        const { service, transaction, courseRegistration } = serviceAt(2);
        transaction.mockRejectedValueOnce(serializationFailure);

        await expect(service.review(reviewer, 'registration', request)).rejects.toThrow(ConflictException);
        expect(transaction).toHaveBeenCalledTimes(2);
        expect(courseRegistration.update).not.toHaveBeenCalled();
    });

    it('returns a conflict after a bounded number of attempts', async () => {
        const { service, transaction, courseRegistration } = serviceAt(1);
        transaction.mockRejectedValue(serializationFailure);

        await expect(service.review(reviewer, 'registration', request)).rejects.toThrow(ConflictException);
        expect(transaction).toHaveBeenCalledTimes(5);
        expect(courseRegistration.update).not.toHaveBeenCalled();
    });
});
