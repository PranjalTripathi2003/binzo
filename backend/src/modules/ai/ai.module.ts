import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { DevelopmentOnlyGuard } from './development-only.guard';
import { ProductModule } from '../product/product.module';
import { CategoryModule } from '../category/category.module';
import { CartModule } from '../cart/cart.module';
import { OrderModule } from '../order/order.module';

/** Wires the development AI endpoint and its OpenAI service. */
@Module({
  imports: [ProductModule, CategoryModule, CartModule, OrderModule],
  controllers: [AiController],
  providers: [AiService, DevelopmentOnlyGuard],
})
export class AiModule {}
