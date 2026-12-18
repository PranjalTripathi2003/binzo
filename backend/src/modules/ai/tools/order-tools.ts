import OpenAI from 'openai';

/** Lets the assistant read the authenticated shopper's order status. */
export const getOrderStatusTool = {
  type: 'function',
  name: 'get_order_status',
  description:
    'Look up the status of an order belonging to the authenticated shopper. Use an order ID the shopper supplied; never guess an ID.',
  strict: true,
  parameters: {
    type: 'object',
    properties: {
      order_id: {
        type: 'string',
        description: 'The UUID of the order the shopper wants to check.',
      },
    },
    required: ['order_id'],
    additionalProperties: false,
  },
} satisfies OpenAI.Responses.FunctionTool;

/** Sets boundaries for read-only, user-owned order status lookups. */
export const orderToolsInstructions = `Use get_order_status only when the shopper supplies an order ID. The backend scopes the lookup to the authenticated shopper. If no order ID is available, ask the shopper for it. Never guess an order ID or claim a status that the live order result does not show. This tool only reads status; it cannot change or cancel an order.`;
