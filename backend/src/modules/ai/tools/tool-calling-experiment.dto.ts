import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsObject,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/** A prior user or assistant turn included as bounded conversation context. */
class AssistantConversationMessageDto {
  @IsIn(['user', 'assistant'])
  role: 'user' | 'assistant';

  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  content: string;
}

/** Validates a user turn, bounded context, and optional cart confirmation. */
export class ToolCallingExperimentDto {
  @IsString()
  @Matches(/\S/, { message: 'message must contain non-whitespace text' })
  @MaxLength(1000)
  message: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => AssistantConversationMessageDto)
  history?: AssistantConversationMessageDto[];

  @IsOptional()
  @IsUUID()
  confirmationId?: string;
}
