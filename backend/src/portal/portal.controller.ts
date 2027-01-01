import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsObject, IsString, Length, Min } from 'class-validator';
import { CurrentUser, Roles } from '../common/decorators';
import { AuthenticatedUser, Role } from '../common/types';
import { PortalService } from './portal.service';

class PreviewDto {
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    @IsString()
    @Length(3, 1_600)
    prompt: string;
}

class PublishDto {
    @IsInt()
    @Min(0)
    baseVersion: number;

    @IsObject()
    configuration: unknown;
}

class RestoreDto {
    @IsInt()
    @Min(0)
    baseVersion: number;

    @IsInt()
    @Min(0)
    version: number;
}

class SectionTaskDto {
    @Transform(({ obj, key }) => obj[key])
    @IsBoolean()
    complete: boolean;
}

@Controller('portal')
export class PortalController {
    constructor(private readonly portals: PortalService) {}

    @Get('configuration')
    @Roles(Role.SCHOOL_ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT)
    current(@CurrentUser() user: AuthenticatedUser) {
        return this.portals.visibleConfiguration(user);
    }

    @Get('sections/:key')
    @Roles(Role.SCHOOL_ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT)
    section(@CurrentUser() user: AuthenticatedUser, @Param('key') key: string) {
        return this.portals.sectionProgress(user, key);
    }

    @Patch('sections/:key/tasks/:taskKey')
    @Roles(Role.SCHOOL_ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT)
    updateTask(@CurrentUser() user: AuthenticatedUser, @Param('key') key: string,
        @Param('taskKey') taskKey: string, @Body() dto: SectionTaskDto) {
        return this.portals.updateSectionTask(user, key, taskKey, dto.complete);
    }

    @Get('revisions')
    @Roles(Role.SCHOOL_ADMIN)
    history(@CurrentUser() user: AuthenticatedUser) {
        return this.portals.history(user.schoolId!);
    }

    @Post('preview')
    @Roles(Role.SCHOOL_ADMIN)
    preview(@CurrentUser() user: AuthenticatedUser, @Body() dto: PreviewDto) {
        return this.portals.preview(user, dto.prompt);
    }

    @Post('publish')
    @Roles(Role.SCHOOL_ADMIN)
    apply(@CurrentUser() user: AuthenticatedUser, @Body() dto: PublishDto) {
        return this.portals.apply(user, dto.baseVersion, dto.configuration);
    }

    @Post('restore')
    @Roles(Role.SCHOOL_ADMIN)
    rollback(@CurrentUser() user: AuthenticatedUser, @Body() dto: RestoreDto) {
        return this.portals.restore(user, dto.baseVersion, dto.version);
    }
}
