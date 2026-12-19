import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { DevelopmentOnlyGuard } from './development-only.guard';
import { ProductModule } from '../product/product.module';
import { CategoryModule } from '../category/category.module';
import { CartModule } from '../cart/cart.module';
import { OrderModule } from '../order/order.module';
import { McpController } from './mcp.controller';
import { ToolCallingController } from './tool-calling.controller';
import { AiRequestLimitService } from './ai-request-limit.service';

/** Wires the development AI endpoint and its OpenAI service. */
@Module({
  imports: [ProductModule, CategoryModule, CartModule, OrderModule],
  controllers: [AiController, McpController, ToolCallingController],
  providers: [AiService, DevelopmentOnlyGuard, AiRequestLimitService],
})
export class AiModule {}
