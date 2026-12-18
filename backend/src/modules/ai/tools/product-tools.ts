import OpenAI from 'openai';

/** Lets the assistant search the live Binzo catalog by text and optional category. */
export const searchProductsTool = {
  type: 'function',
  name: 'search_products',
  description:
    'Search Binzo’s product catalog when a shopper wants to find products matching a name or need.',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'Product name or shopping need to search for.',
      },
      category_id: {
        type: ['string', 'null'],
        description:
          'Database ID of a category to filter by, or null to search all categories.',
      },
    },
    required: ['query', 'category_id'],
    additionalProperties: false,
  },
} satisfies OpenAI.Responses.FunctionTool;

/** Lets the assistant retrieve catalog details for a product found in Binzo. */
export const getProductDetailsTool = {
  type: 'function',
  name: 'get_product_details',
  description:
    'Get descriptive details for a Binzo product when a shopper asks about a specific product. Use a product ID returned by search_products; do not guess IDs.',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      product_id: {
        type: 'string',
        description: 'Database ID of the product to look up.',
      },
    },
    required: ['product_id'],
    additionalProperties: false,
  },
} satisfies OpenAI.Responses.FunctionTool;

/** Lets the assistant retrieve current variant prices and stock for a product. */
export const getProductPriceAndAvailabilityTool = {
  type: 'function',
  name: 'get_product_price_and_availability',
  description:
    'Get current prices and stock availability for every purchasable variant of a specific Binzo product. Use a product ID returned by search_products; do not guess IDs.',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      product_id: {
        type: 'string',
        description: 'Database ID of the product whose variants to check.',
      },
    },
    required: ['product_id'],
    additionalProperties: false,
  },
} satisfies OpenAI.Responses.FunctionTool;

/** Guides the model on when to search and when to fetch product data. */
export const productToolsInstructions = `You are Binzo's shopping assistant. Use search_products to find products when a shopper describes an item or shopping need. Use only product IDs returned by search_products when calling get_product_details or get_product_price_and_availability. Call the price and availability tool when the shopper asks about cost, stock, or available product sizes. Base product claims only on tool results; do not invent products, prices, or stock.`;

/** All read-only product tools exposed to the assistant for this milestone. */
export const productTools: OpenAI.Responses.FunctionTool[] = [
  searchProductsTool,
  getProductDetailsTool,
  getProductPriceAndAvailabilityTool,
];
