import { BadRequestException, ConflictException, HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma';
import { AuthenticatedUser } from '../common/types';
import { canViewPortalSection, defaultPortalConfig, PortalConfig, validatePortalConfig } from './portal-config';
import { PortalPlanner } from './portal-planner';

@Injectable()
export class PortalService {
    constructor(private readonly prisma: PrismaService, private readonly planner: PortalPlanner) {}

    async current(schoolId: string | null) {
        const revision = schoolId ? await this.prisma.portalRevision.findFirst({
            where: { schoolId }, orderBy: { version: 'desc' },
        }) : null;
        return {
            version: revision?.version ?? 0,
            configuration: revision ? validatePortalConfig(revision.configuration) : defaultPortalConfig,
        };
    }

    async visibleConfiguration(user: AuthenticatedUser) {
        const { configuration, version } = await this.current(user.schoolId);
        return {
            version, configuration: {
                ...configuration, sections: configuration.sections.filter(({ audience }) => canViewPortalSection(audience, user.role)),
            },
        };
    }

    private async findSection(user: AuthenticatedUser, key: string) {
        if (!user.schoolId) throw new NotFoundException('Portal section not found');
        const { configuration } = await this.visibleConfiguration(user);
        const section = configuration.sections.find((item) => item.key === key);
        if (!section) throw new NotFoundException('Portal section not found');
        return { section, schoolId: user.schoolId };
    }

    async sectionProgress(user: AuthenticatedUser, key: string) {
        const { section, schoolId } = await this.findSection(user, key);
        const completed = await this.prisma.portalTaskCompletion.findMany({
            where: { schoolId, userId: user.id, sectionKey: key, taskKey: { in: section.tasks.map(({ key }) => key) } },
            select: { taskKey: true },
        });
        return { section, completed: completed.map(({ taskKey }) => taskKey) };
    }

    async updateSectionTask(user: AuthenticatedUser, key: string, taskKey: string, complete: boolean) {
        const { section, schoolId } = await this.findSection(user, key);
        if (!section.tasks.some((task) => task.key === taskKey)) throw new NotFoundException('Checklist item not found');
        const item = { schoolId, userId: user.id, sectionKey: key, taskKey };
        if (complete) {
            await this.prisma.portalTaskCompletion.createMany({ data: [item], skipDuplicates: true });
        } else {
            await this.prisma.portalTaskCompletion.deleteMany({ where: item });
        }
        return { taskKey, complete };
    }

    async preview(user: AuthenticatedUser, prompt: string) {
        const { configuration, version } = await this.current(user.schoolId);
        try {
            return { ...(await this.planner.propose(prompt, configuration)), baseVersion: version };
        } catch (error) {
            if (error instanceof HttpException) throw error;
            throw new BadRequestException('The requested settings are outside the supported limits.');
        }
    }

    async history(schoolId: string) {
        return this.prisma.portalRevision.findMany({
            where: { schoolId }, orderBy: { version: 'desc' }, take: 50,
            select: { version: true, summary: true, restoredVersion: true, createdAt: true },
        });
    }

    apply(user: AuthenticatedUser, baseVersion: number, configuration: unknown) {
        let validated: PortalConfig;
        try {
            validated = validatePortalConfig(configuration);
        } catch {
            throw new BadRequestException('The portal configuration contains invalid fields.');
        }
        return this.save(user, baseVersion, { configuration: validated });
    }

    restore(user: AuthenticatedUser, baseVersion: number, version: number) {
        return this.save(user, baseVersion, { restoredVersion: version });
    }

    private async save(user: AuthenticatedUser, baseVersion: number, change: { configuration?: PortalConfig; restoredVersion?: number }) {
        const schoolId = user.schoolId!;
        try {
            return await this.prisma.$transaction(async (tx) => {
                const latest = await tx.portalRevision.findFirst({ where: { schoolId }, orderBy: { version: 'desc' } });
                if ((latest?.version ?? 0) !== baseVersion) {
                    throw new ConflictException('The portal changed since this preview. Refresh and try again.');
                }
                let configuration = change.configuration ?? defaultPortalConfig;
                const restoredVersion = change.restoredVersion;
                if (restoredVersion) {
                    const target = await tx.portalRevision.findUnique({
                        where: { schoolId_version: { schoolId, version: restoredVersion } },
                    });
                    if (!target) throw new NotFoundException('Portal revision not found');
                    configuration = validatePortalConfig(target.configuration);
                }
                const previous = latest ? validatePortalConfig(latest.configuration) : defaultPortalConfig;
                if (JSON.stringify(configuration) === JSON.stringify(previous)) {
                    return { version: baseVersion, configuration: previous };
                }
                const summary = restoredVersion === undefined ? 'Published portal settings' : `Restored portal version ${restoredVersion}`;
                const revision = await tx.portalRevision.create({
                    data: { schoolId, version: baseVersion + 1, configuration, summary, restoredVersion, createdById: user.id },
                });
                return { version: revision.version, configuration };
            }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) {
                throw new ConflictException('The portal changed since this preview. Refresh and try again.');
            }
            throw error;
        }
    }
}
