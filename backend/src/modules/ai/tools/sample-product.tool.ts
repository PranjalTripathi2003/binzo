import OpenAI from 'openai';

/** Tool schema for looking up one of the three learning-catalog products. */
export const sampleProductTool = {
  type: 'function',
  name: 'get_sample_product',
  description:
    'Look up a sample Binzo product by its product ID. Use this when the shopper asks for details about one of the sample products.',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      product_id: {
        type: 'string',
        enum: [
          'nike-running-shoes',
          'comfortable-runner-footwear',
          'samsung-55-inch-tv',
        ],
      },
    },
    required: ['product_id'],
    additionalProperties: false,
  },
} satisfies OpenAI.Responses.FunctionTool;

/** Instructions for the isolated read-only product-tool exercise. */
export const sampleProductToolInstructions = `You are Binzo's product information assistant for a three-item learning catalog. Use get_sample_product when a shopper asks about one of these products. Only state product details returned by the tool. If the product is not in the sample catalog, say so clearly.`;
