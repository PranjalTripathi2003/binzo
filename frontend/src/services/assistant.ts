import { apiFetch } from "./api";

export type AssistantTurn = {
  role: "user" | "assistant";
  content: string;
};

export type PendingCartChangePreview = {
  confirmationId: string;
  variantId: string;
  productId: string;
  productName: string;
  unit: string;
  quantity: number;
  quotedUnitPrice: number;
  subtotal: number;
  status: "awaiting_confirmation";
};

export type AssistantReply = {
  text: string;
  pendingCartChanges: PendingCartChangePreview[];
  products?: AssistantProductPreview[];
};

export type AssistantProductPreview = {
  id: string;
  name: string;
  imageUrl?: string;
};

/** Sends one authenticated shopping-assistant turn with bounded recent context. */
export function sendAssistantTurn(input: {
  message: string;
  history?: AssistantTurn[];
  confirmationId?: string;
}): Promise<AssistantReply> {
  return apiFetch<AssistantReply>("/ai/tools/experiment", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
