import { ReportingPeriod } from '@prisma/client';
import { IsEnum, IsNumber } from 'class-validator';

export class UpdateKpiConfigDto {
  @IsNumber()
  target!: number;

  @IsEnum(ReportingPeriod)
  reportingPeriod!: ReportingPeriod;
}
