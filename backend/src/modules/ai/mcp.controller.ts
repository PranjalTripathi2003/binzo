import {
  All,
  Controller,
  Logger,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { NodeStreamableHTTPServerTransport } from '@modelcontextprotocol/node';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';
import { AiService } from './ai.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  searchProductsTool,
  getProductDetailsTool,
  getProductPriceAndAvailabilityTool,
} from './tools/product-tools';
import { getCartTool, prepareCartChangeTool } from './tools/cart-tools';
import { getOrderStatusTool } from './tools/order-tools';
import { searchKnowledgeBaseTool } from './tools/knowledge-tools';
import { AiRequestLimitService } from './ai-request-limit.service';

/** Hosts Binzo's authenticated remote MCP endpoint for OpenAI Responses. */
@Controller('ai')
export class McpController {
  private readonly logger = new Logger(McpController.name);

  constructor(
    private readonly aiService: AiService,
    private readonly supabaseService: SupabaseService,
    private readonly aiRequestLimitService: AiRequestLimitService,
  ) {}

  /** Handles Streamable HTTP MCP initialize, tool discovery, and tool calls at POST /api/ai/mcp. */
  @All('mcp')
  async handleMcpRequest(
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const userId = await this.authenticate(request);
    this.aiRequestLimitService.consumeMcpRequest(userId);
    const requestedTraceId = request.query.trace_id;
    const traceId =
      typeof requestedTraceId === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        requestedTraceId,
      )
        ? requestedTraceId
        : randomUUID();
    const server = new McpServer({
      name: 'binzo-shopping-assistant',
      version: '1.0.0',
    });
    this.registerTools(server, userId, traceId);

    const transport = new NodeStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    try {
      this.logger.debug({
        event: 'ai.mcp.request.started',
        traceId,
        httpMethod: request.method,
        mcpMethod:
          typeof request.body?.method === 'string'
            ? request.body.method
            : 'unknown',
      });
      await server.connect(transport);
      await transport.handleRequest(request, response, request.body);
      this.logger.debug({
        event: 'ai.mcp.request.completed',
        traceId,
        httpStatus: response.statusCode,
      });
    } catch (error) {
      this.logger.error({
        event: 'ai.mcp.request.failed',
        traceId,
        httpMethod: request.method,
        mcpMethod:
          typeof request.body?.method === 'string'
            ? request.body.method
            : 'unknown',
        errorType: error instanceof Error ? error.name : 'UnknownError',
      });
      throw error;
    } finally {
      await transport.close();
      await server.close();
    }
  }

  private async authenticate(request: Request): Promise<string> {
    const authorization = request.headers.authorization?.trim();
    const token = authorization?.replace(/^Bearer\s+/i, '') ?? '';
    if (!token) {
      throw new UnauthorizedException('A Supabase access token is required.');
    }

    const { data, error } = await this.supabaseService
      .getClient()
      .auth.getUser(token);
    if (error || !data.user) {
      throw new UnauthorizedException('Invalid or expired Supabase session.');
    }
    return data.user.id;
  }

  private registerTools(
    server: McpServer,
    userId: string,
    traceId: string,
  ): void {
    const register = (
      name: string,
      description: string,
      inputSchema: z.ZodType,
    ) =>
      server.registerTool(
        name,
        {
          description,
          inputSchema,
          annotations: { readOnlyHint: true, destructiveHint: false },
        },
        async (args) => ({
          content: [
            {
              type: 'text',
              text: await this.aiService.executeMcpTool(
                name,
                args,
                userId,
                traceId,
              ),
            },
          ],
        }),
      );

    register(
      searchKnowledgeBaseTool.name,
      searchKnowledgeBaseTool.description,
      z.object({ query: z.string().trim().min(1).max(500) }).strict(),
    );
    register(
      searchProductsTool.name,
      searchProductsTool.description,
      z
        .object({
          query: z.string().trim().min(1).max(500),
          category_id: z.string().nullable(),
        })
        .strict(),
    );
    register(
      getProductDetailsTool.name,
      getProductDetailsTool.description,
      z.object({ product_id: z.string().min(1) }).strict(),
    );
    register(
      getProductPriceAndAvailabilityTool.name,
      getProductPriceAndAvailabilityTool.description,
      z.object({ product_id: z.string().min(1) }).strict(),
    );
    register(getCartTool.name, getCartTool.description, z.object({}).strict());
    register(
      prepareCartChangeTool.name,
      prepareCartChangeTool.description,
      z
        .object({
          variant_id: z.string().min(1),
          quantity: z.number().int().min(1),
        })
        .strict(),
    );
    register(
      getOrderStatusTool.name,
      getOrderStatusTool.description,
      z.object({ order_id: z.string().uuid() }).strict(),
    );
  }
}
