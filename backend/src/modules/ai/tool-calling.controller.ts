import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AiService } from './ai.service';
import { SupabaseAuthGuard } from '../supabase/supabase-auth.guard';
import { ToolCallingExperimentDto } from './tools/tool-calling-experiment.dto';
import { AiRequestLimitService } from './ai-request-limit.service';

/** Exposes the authenticated shopping assistant and its cart-confirmation flow in every environment. */
@Controller('ai/tools')
@UseGuards(SupabaseAuthGuard)
export class ToolCallingController {
  constructor(
    private readonly aiService: AiService,
    private readonly aiRequestLimitService: AiRequestLimitService,
  ) {}

  /** POST /api/ai/tools/experiment runs the OpenAI MCP assistant for this shopper and resolves their pending cart decision. */
  @Post('experiment')
  @HttpCode(HttpStatus.OK)
  async toolCallingExperiment(
    @Req()
    request: {
      user: { userId: string };
      supabaseAccessToken: string;
    },
    @Body() body: ToolCallingExperimentDto,
  ) {
    this.aiRequestLimitService.consumeAssistantRequest(request.user.userId);
    const result = await this.aiService.runToolCallingExperiment(
      body.message.trim(),
      request.user.userId,
      request.supabaseAccessToken,
      body.confirmationId,
      body.history,
    );
    return {
      success: true,
      data: result,
      message: 'Tool-calling experiment completed',
      timestamp: new Date().toISOString(),
    };
  }
}
