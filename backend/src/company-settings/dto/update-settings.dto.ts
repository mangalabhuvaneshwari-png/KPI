import { IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class UpdateCompanySettingsDto {
  @IsOptional()
  @IsString()
  currencyCode?: string;

  @IsOptional()
  @IsString()
  currencySymbol?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  fiscalYearStartMonth?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(24)
  workingHoursPerDay?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  deadlineWarningDays?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  budgetUtilizationLimitPct?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.1)
  scheduleBehindSpi?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  testPassRateMinPct?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.1)
  defectDensityMax?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  csatMinPct?: number;
}
