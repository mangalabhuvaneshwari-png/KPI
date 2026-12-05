import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class AddProjectMemberDto {
  @IsString()
  userId!: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsString()
  responsibility?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  allocationPct?: number;
}
