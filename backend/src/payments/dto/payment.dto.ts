import { ArrayNotEmpty, IsInt, IsNotEmpty, IsString, IsOptional, IsNumber, IsEnum, IsArray, ValidateNested, IsDateString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod, PaymentStatus } from '../../common/types';

import { PaginationDto } from '../../common/dto';

export class InvoiceQueryDto extends PaginationDto {
    @IsOptional()
    @IsString()
    studentId?: string;

    @IsOptional()
    @IsEnum(PaymentStatus)
    status?: PaymentStatus;
}

// Invoice creation
export class InvoiceItemDto {
    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    description: string;

    @ApiPropertyOptional({ default: 1 })
    @IsOptional()
    @IsInt()
    @Min(1)
    quantity?: number;

    @ApiProperty()
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    unitPrice: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    feeStructureId?: string;
}

export class CreateInvoiceDto {
    @ApiProperty()
    @IsString()
    studentId: string;

    @ApiPropertyOptional({ description: 'Academic term this invoice applies to for course registration' })
    @IsOptional()
    @IsString()
    registrationTermId?: string;

    @ApiProperty()
    @IsDateString()
    dueDate: string;

    @ApiProperty({ type: [InvoiceItemDto] })
    @IsArray()
    @ArrayNotEmpty()
    @ValidateNested({ each: true })
    @Type(() => InvoiceItemDto)
    items: InvoiceItemDto[];

    @ApiPropertyOptional({ default: 0 })
    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    discount?: number;

    @ApiPropertyOptional({ default: 0 })
    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    tax?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    notes?: string;
}

// Payment creation
export class CreatePaymentDto {
    @ApiProperty()
    @IsString()
    invoiceId: string;

    @ApiProperty()
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0.01)
    amount: number;

    @ApiProperty({ enum: PaymentMethod })
    @IsEnum(PaymentMethod)
    paymentMethod: PaymentMethod;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    referenceNumber?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    notes?: string;
}

export class UpdateInvoiceStatusDto {
    @ApiProperty({ enum: PaymentStatus })
    @IsEnum(PaymentStatus)
    status: PaymentStatus;
}
