import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Validates a semantic search request against the bundled knowledge topics. */
export class SearchKnowledgeDto {
  @IsString()
  @Matches(/\S/, { message: 'query must contain non-whitespace text' })
  @MaxLength(500)
  query: string;

  @IsOptional()
  @IsIn(['delivery-orders', 'payments-support', 'product-issues-refunds'])
  topic?: string;

  @IsOptional()
  @IsBoolean()
  effectivePolicyOnly?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(16)
  limit?: number;
}
