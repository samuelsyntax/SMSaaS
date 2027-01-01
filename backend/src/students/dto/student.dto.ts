import {
    IsString,
    IsOptional,
    IsEnum,
    IsDateString,
    IsEmail,
    IsObject,
    Length,
    MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Gender } from '../../common/types';
import { PaginationDto } from '../../common/dto';

export class StudentQueryDto extends PaginationDto {
    @IsOptional()
    @IsString()
    classId?: string;
}

export class CreateStudentDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsObject()
    customFields?: Record<string, unknown>;

    // User fields
    @ApiProperty({ example: 'student@school.com' })
    @IsEmail()
    email: string;

    @ApiProperty({ example: 'password123' })
    @IsString()
    @MinLength(6)
    password: string;

    @ApiProperty({ example: 'John' })
    @IsString()
    firstName: string;

    @ApiProperty({ example: 'Doe' })
    @IsString()
    lastName: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    phone?: string;

    // Student-specific fields
    @ApiPropertyOptional({ example: '2010-05-15' })
    @IsOptional()
    @IsDateString()
    dateOfBirth?: string;

    @ApiPropertyOptional({ enum: Gender })
    @IsOptional()
    @IsEnum(Gender)
    gender?: Gender;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    address?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    city?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    state?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    country?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    emergencyContact?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    emergencyPhone?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    bloodGroup?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    medicalNotes?: string;

    @ApiPropertyOptional({ description: 'Class ID to assign the student to' })
    @IsOptional()
    @IsString()
    currentClassId?: string;
}

export class UpdateStudentDto extends PartialType(CreateStudentDto) {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    @MinLength(6)
    password?: string;
}

export class CreateGuardianDto {
    @IsEmail()
    email: string;

    @IsString()
    @Length(8, 64)
    password: string;

    @IsString()
    @Length(1, 80)
    firstName: string;

    @IsString()
    @Length(1, 80)
    lastName: string;

    @IsString()
    @Length(1, 40)
    relationship: string;
}
