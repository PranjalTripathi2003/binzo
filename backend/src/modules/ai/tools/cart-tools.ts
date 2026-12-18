import OpenAI from 'openai';

/** Lets the assistant inspect only the authenticated shopper's cart. */
export const getCartTool = {
  type: 'function',
  name: 'get_cart',
  description:
    'Read the current cart for the authenticated shopper. Use when they ask what is in their cart or ask about its contents. This is read-only.',
  strict: true,
  parameters: {
    type: 'object',
    properties: {},
    required: [],
    additionalProperties: false,
  },
} satisfies OpenAI.Responses.FunctionTool;

/** Requests a cart-change preview; this tool must not mutate cart_items. */
export const prepareCartChangeTool = {
  type: 'function',
  name: 'prepare_cart_change',
  description:
    'Prepare a preview for adding a product variant to the shopper’s cart. Use a variant ID returned by product search. This only checks and previews the change; it does not add anything to the cart.',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      variant_id: {
        type: 'string',
        description: 'Database ID of the product variant to add.',
      },
      quantity: {
        type: 'integer',
        description: 'Number of units the shopper requested.',
        minimum: 1,
      },
    },
    required: ['variant_id', 'quantity'],
    additionalProperties: false,
  },
} satisfies OpenAI.Responses.FunctionTool;

/** Guides the assistant to preview a cart change and obtain approval first. */
export const cartToolsInstructions = `You are Binzo's shopping assistant. Use get_cart to answer questions about the authenticated shopper's current cart. When a shopper asks to add an item, use prepare_cart_change to check and preview the requested variant and quantity. The tool does not add anything. Show the exact product, unit, quantity, current price, and availability, then ask for explicit confirmation. Do not claim that the cart changed before the backend confirms a later, approved mutation.`;
