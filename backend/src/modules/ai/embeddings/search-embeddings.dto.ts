import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import type { ProductCategory } from './embedding.types';

/** Validates a text query for the development semantic-search exercise. */
export class SearchEmbeddingsDto {
  @IsString()
  @Matches(/\S/, { message: 'query must contain non-whitespace text' })
  @MaxLength(500)
  query: string;

  @IsOptional()
  @IsIn(['footwear', 'electronics'])
  category?: ProductCategory;
}
