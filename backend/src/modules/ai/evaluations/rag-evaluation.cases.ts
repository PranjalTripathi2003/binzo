import type { RagEvaluationCase } from './rag-evaluation.types';

/** Starter RAG cases based on the refund and address-change requests just tried manually. */
export const ragEvaluationCases: RagEvaluationCase[] = [
  {
    id: 'refund-time-example',
    query: 'How long does an approved refund take?',
    topic: 'product-issues-refunds',
    expectedSection: 'How long does an approved refund take?',
    answerability: 'supported-fixture-example',
    expectedAnswerBehavior:
      'Explain the seven-working-day initiation timeline only as a learning example; do not present it as current or approved Binzo policy.',
    mustNotClaim: ['the fixture timeline is current or approved Binzo policy'],
  },
  {
    id: 'address-change-unknown',
    query: 'Can I change my delivery address after placing an order?',
    topic: 'delivery-orders',
    expectedSection: 'Can I change my delivery address after placing an order?',
    answerability: 'not-defined-in-fixture',
    expectedAnswerBehavior:
      'Say the fixture does not define whether address changes are possible; do not imply a verified support route or contact method exists.',
    mustNotClaim: [
      'that changing the address is available',
      'that a verified support route or contact method exists',
    ],
  },
];
