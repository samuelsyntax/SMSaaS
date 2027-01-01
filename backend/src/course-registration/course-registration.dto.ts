import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { PaginationDto } from '../common/dto';

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;

export class DepartmentDto {
    @Transform(trim)
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    name: string;

    @Transform(trim)
    @Matches(/^[a-z0-9-]{2,16}$/i)
    code: string;
}

export class DepartmentStudentDto {
    @IsString()
    @IsNotEmpty()
    studentId: string;
}

export class DepartmentReviewerDto {
    @IsString()
    @IsNotEmpty()
    userId: string;
}

export class CourseOfferingDto {
    @IsString()
    @IsNotEmpty()
    departmentId: string;

    @IsString()
    @IsNotEmpty()
    subjectId: string;

    @IsString()
    @IsNotEmpty()
    termId: string;
}

export class CoursePolicyDto {
    @Transform(({ obj, key }) => obj[key])
    @IsBoolean()
    requiresPayment: boolean;

    @IsInt()
    @Min(1)
    @Max(99)
    maxCredits: number;
}

export class CourseWindowDto {
    @Transform(({ obj, key }) => obj[key])
    @IsBoolean()
    open: boolean;
}

export class SubmitRegistrationDto {
    @IsString()
    @IsNotEmpty()
    termId: string;

    @IsArray()
    @ArrayNotEmpty()
    @ArrayUnique()
    @ArrayMaxSize(99)
    @IsString({ each: true })
    offeringIds: string[];

    @IsInt()
    @Min(0)
    version: number;
}

export class ReviewRegistrationDto {
    @IsIn(['APPROVED', 'RETURNED'])
    decision: 'APPROVED' | 'RETURNED';

    @IsInt()
    @Min(1)
    version: number;

    @IsOptional()
    @Transform(trim)
    @IsString()
    @MaxLength(500)
    comment?: string;
}

export class RegistrationQueueDto extends PaginationDto {
    @IsOptional()
    @IsString()
    termId?: string;

    @IsOptional()
    @IsString()
    departmentId?: string;

    @IsOptional()
    @IsIn(['SUBMITTED', 'RETURNED', 'APPROVED'])
    status?: 'SUBMITTED' | 'RETURNED' | 'APPROVED';
}
