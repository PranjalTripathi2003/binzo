import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

type RequestWindow = {
  count: number;
  resetsAt: number;
};

/** Applies per-user request caps to AI orchestration and direct MCP traffic. */
@Injectable()
export class AiRequestLimitService {
  private readonly windows = new Map<string, RequestWindow>();
  private requestCount = 0;
  private readonly windowMs = 60_000;

  /** Allows up to 10 assistant requests per user in each 60-second window. */
  consumeAssistantRequest(userId: string): void {
    this.consume(userId, 'assistant', 10);
  }

  /** Allows up to 30 authenticated MCP requests per user in each 60-second window. */
  consumeMcpRequest(userId: string): void {
    this.consume(userId, 'mcp', 30);
  }

  private consume(userId: string, scope: string, limit: number): void {
    const now = Date.now();
    const key = `${scope}:${userId}`;
    const current = this.windows.get(key);

    if (!current || current.resetsAt <= now) {
      this.windows.set(key, { count: 1, resetsAt: now + this.windowMs });
    } else if (current.count >= limit) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((current.resetsAt - now) / 1000),
      );
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: 'AI request limit reached. Please try again later.',
          retryAfterSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    } else {
      current.count += 1;
    }

    // Periodically discard expired keys so inactive users do not accumulate in memory.
    this.requestCount += 1;
    if (this.requestCount % 100 === 0) {
      for (const [windowKey, window] of this.windows) {
        if (window.resetsAt <= now) this.windows.delete(windowKey);
      }
    }
  }
}
