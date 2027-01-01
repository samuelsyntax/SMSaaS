import { IsString, IsOptional, IsBoolean, IsEmail, IsIn, IsNotEmpty, Length, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;

export class CreateSchoolDto {
    @ApiProperty({ example: 'Lincoln High School' })
    @IsString()
    @Transform(trim)
    @IsNotEmpty()
    name: string;

    @ApiProperty({ example: 'LHS' })
    @IsString()
    @Transform(trim)
    @Matches(/^[A-Za-z0-9][A-Za-z0-9-]{1,31}$/, { message: 'Use a 2–32 character school code with letters, numbers or hyphens' })
    code: string;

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

    @ApiPropertyOptional({ default: 'US' })
    @IsOptional()
    @IsString()
    country?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    phone?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsEmail()
    email?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    website?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    logo?: string;

    @ApiPropertyOptional({ default: true })
    @IsOptional()
    @IsBoolean()
    isActive?: boolean;
}

export class UpdateSchoolDto extends PartialType(CreateSchoolDto) { }

export class ProvisionSchoolDto extends CreateSchoolDto {
    @ApiProperty()
    @Transform(trim)
    @IsString()
    @IsNotEmpty()
    adminFirstName: string;

    @ApiProperty()
    @Transform(trim)
    @IsString()
    @IsNotEmpty()
    adminLastName: string;

    @ApiProperty()
    @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
    @IsEmail()
    adminEmail: string;

    @ApiProperty()
    @IsString()
    @Length(12, 72)
    adminPassword: string;

    @ApiProperty({ example: '2027–2028' })
    @Transform(trim)
    @IsString()
    @IsNotEmpty()
    academicYearName: string;

    @ApiProperty({ example: '2027-09-01' })
    @Matches(/^\d{4}-\d{2}-\d{2}$/)
    academicYearStart: string;

    @ApiProperty({ example: '2028-06-30' })
    @Matches(/^\d{4}-\d{2}-\d{2}$/)
    academicYearEnd: string;

    @ApiProperty({ enum: ['SEMESTER', 'TRIMESTER', 'QUARTER'] })
    @IsIn(['SEMESTER', 'TRIMESTER', 'QUARTER'])
    termType: 'SEMESTER' | 'TRIMESTER' | 'QUARTER';
}
