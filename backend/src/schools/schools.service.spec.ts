import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuthenticatedUser, Role } from '../common/types';
import { ProvisionSchoolDto } from './dto';
import { SchoolsService } from './schools.service';

describe('School provisioning', () => {
    const school = { create: jest.fn(), findFirst: jest.fn() };
    const service = new SchoolsService(
        { school } as unknown as PrismaService,
        new ConfigService({ BCRYPT_ROUNDS: '4' }),
    );
    const dto: ProvisionSchoolDto = {
        name: 'Lagos Academy',
        code: 'LA',
        adminFirstName: 'Ada',
        adminLastName: 'Okafor',
        adminEmail: 'ada@example.test',
        adminPassword: 'temporary-demo-pass',
        academicYearName: '2027–2028',
        academicYearStart: '2027-09-01',
        academicYearEnd: '2028-06-30',
        termType: 'TRIMESTER',
    };

    beforeEach(() => jest.resetAllMocks());

    it('writes the tenant, admin and contiguous academic terms through one nested create', async () => {
        school.create.mockResolvedValue({ id: 'school-one' });
        await expect(service.provision(dto)).resolves.toEqual({ id: 'school-one' });

        expect(school.create).toHaveBeenCalledTimes(1);
        const { data } = school.create.mock.calls[0][0];
        expect(data).toMatchObject({ name: dto.name, code: dto.code });
        expect(data).not.toHaveProperty('adminPassword');
        expect(data.users.create).toMatchObject({ email: dto.adminEmail, role: Role.SCHOOL_ADMIN });
        await expect(bcrypt.compare(dto.adminPassword, data.users.create.password)).resolves.toBe(true);

        const year = data.academicYears.create;
        expect(year).toMatchObject({ name: dto.academicYearName, isCurrent: true, termType: dto.termType });
        const terms: { termNumber: number; startDate: Date; endDate: Date }[] = year.terms.create;
        expect(terms.map(({ termNumber }) => termNumber)).toEqual([1, 2, 3]);
        expect(terms[0].startDate).toEqual(year.startDate);
        expect(terms[2].endDate).toEqual(year.endDate);
        expect(terms[1].startDate.getTime() - terms[0].endDate.getTime()).toBe(86_400_000);
    });

    it('rejects rolled-over calendar dates before writing any records', async () => {
        await expect(service.provision({ ...dto, academicYearStart: '2027-02-29' })).rejects.toBeInstanceOf(BadRequestException);
        expect(school.create).not.toHaveBeenCalled();
    });

    it('returns a conflict for an administrator email already in use', async () => {
        school.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Unique constraint', {
            code: 'P2002', clientVersion: '5.22.0', meta: { target: ['email'] },
        }));
        await expect(service.provision(dto)).rejects.toThrow(ConflictException);
    });

    it('refuses to look up another tenant from a school administrator account', async () => {
        const user: AuthenticatedUser = {
            id: 'admin', email: dto.adminEmail, schoolId: 'one', role: Role.SCHOOL_ADMIN,
            firstName: dto.adminFirstName, lastName: dto.adminLastName,
        };
        await expect(service.findOne('two', user)).rejects.toBeInstanceOf(NotFoundException);
        expect(school.findFirst).not.toHaveBeenCalled();
    });
});
