---
document_id: binzo-learning-delivery-orders-v1
title: Binzo Delivery and Order FAQs (Learning Fixture)
topic: delivery-orders
version: 0.1
status: learning-fixture
effective_policy: false
source_basis:
  - Binzo order cancellation behavior in backend/src/modules/order/order.service.ts
  - Blinkit public FAQ at https://blinkit.com/faq, reviewed 2026-12-13
---

# Binzo Delivery and Order FAQs

> Learning fixture only. This is sample knowledge for the Stage 4 RAG exercise. It is not Binzo's published customer policy.

## When can I cancel an order?

In this learning example, an order may be cancelled while its status is pending, confirmed, or preparing. Cancellation is no longer available after the order is packed. The assistant must use the authenticated order service to check a specific order's current status; this document does not authorize or perform a cancellation.

## Can I change my delivery address after placing an order?

This learning fixture does not define an address-change policy. The assistant must not promise that an address can be changed. It should direct the customer to the verified Binzo support flow once one is defined.

## When will my order arrive, and what is the delivery fee?

The delivery estimate, availability, and fee may depend on the customer's address and current order state. They are live application facts, not facts to infer from this document. The assistant should use an authorized order or checkout tool when available, and otherwise say it cannot verify the current value.

## Can I reschedule an order?

This learning fixture does not define a rescheduling policy. The assistant must say it does not have verified information rather than inventing a rule.
