import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsObject,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/** Validates a caller-supplied user or assistant message from an earlier turn. */
export class ConversationMessageDto {
  @IsIn(['user', 'assistant'])
  role: 'user' | 'assistant';

  @IsString()
  @Matches(/\S/, { message: 'content must contain non-whitespace text' })
  @MaxLength(2000)
  content: string;
}

/** Validates the latest message and optional history for the local AI endpoint. */
export class GenerateAiResponseDto {
  @IsString()
  @Matches(/\S/, { message: 'message must contain non-whitespace text' })
  @MaxLength(2000)
  message: string;

  @ValidateIf((_: GenerateAiResponseDto, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(20)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ConversationMessageDto)
  history?: ConversationMessageDto[];
}
