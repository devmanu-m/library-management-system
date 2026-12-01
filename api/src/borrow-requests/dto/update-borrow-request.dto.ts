import { BorrowStatus } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional } from 'class-validator';

export class UpdateBorrowRequestDto {
  @IsEnum(BorrowStatus)
  status!: BorrowStatus;

  // Used only when checking out (default: 14 days from now)
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  // Used only when returning (default: now). Lets a librarian record the real return date.
  @IsOptional()
  @IsDateString()
  returnedAt?: string;
}