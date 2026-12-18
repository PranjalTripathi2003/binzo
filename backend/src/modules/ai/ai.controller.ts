import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { AiService } from './ai.service';
import OpenAI from 'openai';
import { DevelopmentOnlyGuard } from './development-only.guard';
import { GenerateAiResponseDto } from './dto/generate-ai-response.dto';
import { SearchEmbeddingsDto } from './embeddings/search-embeddings.dto';
import { ToolCallingExperimentDto } from './tools/tool-calling-experiment.dto';
import { SupabaseAuthGuard } from '../supabase/supabase-auth.guard';
import { SearchKnowledgeDto } from './rag/search-knowledge.dto';

/** Exposes the backend's development-only text generation endpoint. */
@Controller('ai')
@UseGuards(DevelopmentOnlyGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  /** POST /api/ai/generate accepts one validated message in development and accesses no database tables. */
  @Post('generate')
  @HttpCode(HttpStatus.OK)
  async generate(@Body() body: GenerateAiResponseDto) {
    const text = await this.aiService.generateResponse(
      body.message.trim(),
      body.history,
    );
    return {
      success: true,
      data: { text },
      message: 'AI response generated successfully',
      timestamp: new Date().toISOString(),
    };
  }

  /** POST /api/ai/embeddings/experiment runs the fixed product similarity exercise in development. */
  @Post('embeddings/experiment')
  @HttpCode(HttpStatus.OK)
  async compareProductEmbeddings() {
    const data = await this.aiService.compareProductEmbeddings();
    return {
      success: true,
      data,
      message: 'Product embedding experiment completed',
      timestamp: new Date().toISOString(),
    };
  }

  /** POST /api/ai/embeddings/index stores sample vectors in the development learning table. */
  @Post('embeddings/index')
  @HttpCode(HttpStatus.OK)
  async indexSampleEmbeddings() {
    const data = await this.aiService.indexSampleProductEmbeddings();
    return {
      success: true,
      data,
      message: 'Sample product embeddings indexed',
      timestamp: new Date().toISOString(),
    };
  }

  /** POST /api/ai/embeddings/search retrieves sample products and accepts an optional category constraint. */
  @Post('embeddings/search')
  @HttpCode(HttpStatus.OK)
  async searchEmbeddedProducts(@Body() body: SearchEmbeddingsDto) {
    const data = await this.aiService.searchEmbeddedProducts(
      body.query.trim(),
      body.category,
    );
    return {
      success: true,
      data,
      message: 'Embedding search completed',
      timestamp: new Date().toISOString(),
    };
  }

  /** POST /api/ai/embeddings/hybrid-search returns lexical and semantic candidates for the hybrid-ranking exercise. */
  @Post('embeddings/hybrid-search')
  @HttpCode(HttpStatus.OK)
  async searchHybridProducts(@Body() body: SearchEmbeddingsDto) {
    const data = await this.aiService.searchHybridProducts(
      body.query.trim(),
      body.category,
    );
    return {
      success: true,
      data,
      message: 'Hybrid search candidates retrieved',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * POST /api/ai/rag/index embeds the bundled learning corpus and upserts
   * chunk metadata and vectors into public.ai_knowledge_chunks via service role.
   */
  @Post('rag/index')
  @HttpCode(HttpStatus.OK)
  async indexKnowledgeBase() {
    const data = await this.aiService.indexKnowledgeBase();
    return {
      success: true,
      data,
      message: 'Knowledge base indexed successfully',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * POST /api/ai/rag/search embeds a query and ranks matching rows from
   * public.ai_knowledge_chunks; the development guard limits this experiment.
   */
  @Post('rag/search')
  @HttpCode(HttpStatus.OK)
  async searchKnowledgeBase(@Body() body: SearchKnowledgeDto) {
    const data = await this.aiService.searchKnowledgeBase(
      body.query.trim(),
      body.topic,
      body.effectivePolicyOnly ?? false,
      body.limit ?? 5,
    );
    return {
      success: true,
      data,
      message: 'Knowledge search completed',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * POST /api/ai/rag/answer retrieves knowledge passages, generates a grounded
   * answer, and returns citations from public.ai_knowledge_chunks.
   */
  @Post('rag/answer')
  @HttpCode(HttpStatus.OK)
  async answerKnowledgeQuestion(@Body() body: SearchKnowledgeDto) {
    const data = await this.aiService.answerKnowledgeQuestion(
      body.query.trim(),
      body.topic,
      body.effectivePolicyOnly ?? false,
      body.limit ?? 5,
    );
    return {
      success: true,
      data,
      message: 'Knowledge-based answer generated',
      timestamp: new Date().toISOString(),
    };
  }

  /** POST /api/ai/tools/experiment runs product tools and resolves this authenticated user's cart preview decisions. */
  @Post('tools/experiment')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SupabaseAuthGuard)
  async toolCallingExperiment(
    @Req() request: { user: { userId: string } },
    @Body() body: ToolCallingExperimentDto,
  ) {
    const result = await this.aiService.runToolCallingExperiment(
      body.message.trim(),
      request.user.userId,
      body.confirmationId,
    );
    return {
      success: true,
      data: result,
      message: 'Tool-calling experiment completed',
      timestamp: new Date().toISOString(),
    };
  }

  /** POST /api/ai/generate/stream sends server-sent text events for a development-only request. */
  @Post('generate/stream')
  async generateStream(
    @Body() body: GenerateAiResponseDto,
    @Res() response: Response,
  ): Promise<void> {
    response.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('Connection', 'keep-alive');
    response.flushHeaders();

    const stream = await this.aiService.streamResponse(
      body.message.trim(),
      body.history,
    );
    await this.forwardStreamEvents(stream, response);
  }

  /** TODO(student): Forward text deltas as SSE data events, then send a done event. */
  private async forwardStreamEvents(
    stream: AsyncIterable<OpenAI.Responses.ResponseStreamEvent>,
    response: Response,
  ): Promise<void> {
    for await (const event of stream) {
      if (event.type === 'response.output_text.delta') {
        response.write(`event: text\ndata: ${JSON.stringify(event.delta)}\n\n`);
      }
    }
  }
}
