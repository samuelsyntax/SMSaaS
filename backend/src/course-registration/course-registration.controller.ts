import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../common/decorators';
import { AuthenticatedUser, Role } from '../common/types';
import { RequiresPortalCapability } from '../portal/portal-capability.guard';
import { CourseOfferingDto, CoursePolicyDto, CourseWindowDto, DepartmentDto, DepartmentReviewerDto, DepartmentStudentDto, RegistrationQueueDto, ReviewRegistrationDto, SubmitRegistrationDto } from './course-registration.dto';
import { CourseRegistrationService } from './course-registration.service';

@ApiTags('Course registration')
@ApiBearerAuth()
@Controller('course-registration')
@RequiresPortalCapability('courseRegistration')
export class CourseRegistrationController {
    constructor(private readonly registrations: CourseRegistrationService) {}

    @Get('catalog')
    @Roles(Role.SCHOOL_ADMIN, Role.TEACHER)
    catalog(@CurrentUser() user: AuthenticatedUser) {
        return this.registrations.catalog(user);
    }

    @Post('departments')
    @Roles(Role.SCHOOL_ADMIN)
    createDepartment(@CurrentUser() user: AuthenticatedUser, @Body() dto: DepartmentDto) {
        return this.registrations.createDepartment(dto, user);
    }

    @Post('departments/:id/students')
    @Roles(Role.SCHOOL_ADMIN)
    assignStudent(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: DepartmentStudentDto) {
        return this.registrations.assignStudent(user, id, dto.studentId);
    }

    @Post('departments/:id/reviewers')
    @Roles(Role.SCHOOL_ADMIN)
    assignReviewer(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: DepartmentReviewerDto) {
        return this.registrations.assignReviewer(user, id, dto.userId);
    }

    @Delete('departments/:id/reviewers/:userId')
    @Roles(Role.SCHOOL_ADMIN)
    removeReviewer(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Param('userId') userId: string) {
        return this.registrations.removeReviewer(user, id, userId);
    }

    @Get('departments/:id/reviewers')
    @Roles(Role.SCHOOL_ADMIN)
    reviewers(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
        return this.registrations.reviewers(user, id);
    }

    @Patch('policy')
    @Roles(Role.SCHOOL_ADMIN)
    policy(@CurrentUser() user: AuthenticatedUser, @Body() dto: CoursePolicyDto) {
        return this.registrations.updatePolicy(user, dto);
    }

    @Patch('terms/:id/window')
    @Roles(Role.SCHOOL_ADMIN)
    window(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: CourseWindowDto) {
        return this.registrations.updateWindow(user, id, dto.open);
    }

    @Get('offerings/:departmentId/:termId')
    @Roles(Role.SCHOOL_ADMIN, Role.TEACHER)
    offerings(@CurrentUser() user: AuthenticatedUser, @Param('departmentId') department: string, @Param('termId') term: string) {
        return this.registrations.offerings(user, department, term);
    }

    @Post('offerings')
    @Roles(Role.SCHOOL_ADMIN)
    createOffering(@CurrentUser() user: AuthenticatedUser, @Body() dto: CourseOfferingDto) {
        return this.registrations.createOffering(user, dto);
    }

    @Get('mine')
    @Roles(Role.STUDENT)
    mine(@CurrentUser() user: AuthenticatedUser, @Query('termId') termId?: string) {
        return this.registrations.mine(user, termId);
    }

    @Post('mine')
    @Roles(Role.STUDENT)
    submit(@CurrentUser() user: AuthenticatedUser, @Body() dto: SubmitRegistrationDto) {
        return this.registrations.submit(user, dto);
    }

    @Get('queue')
    @Roles(Role.SCHOOL_ADMIN, Role.TEACHER)
    queue(@CurrentUser() user: AuthenticatedUser, @Query() query: RegistrationQueueDto) {
        return this.registrations.queue(user, query);
    }

    @Patch('queue/:id')
    @Roles(Role.SCHOOL_ADMIN, Role.TEACHER)
    review(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ReviewRegistrationDto) {
        return this.registrations.review(user, id, dto);
    }
}
