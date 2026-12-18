import {
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

/** Validates a message for the development-only function-calling exercise. */
export class ToolCallingExperimentDto {
  @IsString()
  @Matches(/\S/, { message: 'message must contain non-whitespace text' })
  @MaxLength(1000)
  message: string;

  @IsOptional()
  @IsUUID()
  confirmationId?: string;
}
