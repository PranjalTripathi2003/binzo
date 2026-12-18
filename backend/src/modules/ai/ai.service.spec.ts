import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { AiService } from './ai.service';
import { SupabaseService } from '../supabase/supabase.service';
import { ProductService } from '../product/product.service';
import { CategoryService } from '../category/category.service';
import { CartService } from '../cart/cart.service';
import { OrderService } from '../order/order.service';

jest.mock('openai');

describe('AiService cart confirmation authorization', () => {
  const createResponse = jest.fn();
  const sdk = jest.mocked(OpenAI);
  const productService = {
    findVariantById: jest.fn(),
    findOne: jest.fn(),
  };
  const cartService = {
    getCart: jest.fn(),
    addToCart: jest.fn(),
  };
  let aiService: AiService;

  beforeEach(() => {
    jest.clearAllMocks();
    sdk.mockReset().mockReturnValue({
      responses: { create: createResponse },
    } as unknown as OpenAI);
    createResponse.mockReset();

    aiService = new AiService(
      {
        get: (key: string) =>
          ({
            OPENAI_API_KEY: 'test-key',
            OPENAI_MODEL: 'test-model',
          })[key],
      } as ConfigService,
      {} as SupabaseService,
      productService as unknown as ProductService,
      {} as CategoryService,
      cartService as unknown as CartService,
      {} as OrderService,
    );
  });

  it("does not let another user confirm the preview owner's cart change", async () => {
    const variant = {
      id: 'variant-1',
      product_id: 'product-1',
      unit: '1 L',
      price: 62,
      stock: 10,
    };
    productService.findVariantById.mockResolvedValue(variant);
    productService.findOne.mockResolvedValue({
      id: 'product-1',
      name: 'Amul Gold Milk',
      product_variants: [variant],
    });
    cartService.getCart.mockResolvedValue([]);

    createResponse
      .mockResolvedValueOnce({
        id: 'response-prepare',
        output: [
          {
            type: 'function_call',
            call_id: 'call-prepare',
            name: 'prepare_cart_change',
            arguments: JSON.stringify({ variant_id: 'variant-1', quantity: 1 }),
          },
        ],
        output_text: '',
      } as unknown as OpenAI.Responses.Response)
      .mockResolvedValueOnce({
        id: 'response-preview',
        output: [],
        output_text: 'Preview prepared. Please confirm.',
      } as unknown as OpenAI.Responses.Response);

    const preview = await aiService.runToolCallingExperiment(
      'Prepare one 1 L Amul Gold Milk for my cart.',
      'user-a',
    );
    const confirmationId = preview.pendingCartChanges[0]?.confirmationId;

    expect(confirmationId).toBeDefined();

    const otherUsersAttempt = await aiService.runToolCallingExperiment(
      'yes',
      'user-b',
      confirmationId,
    );

    expect(otherUsersAttempt.text).toContain('invalid or has expired');
    expect(cartService.addToCart).not.toHaveBeenCalled();
    expect(createResponse).toHaveBeenCalledTimes(2);
  });
});
