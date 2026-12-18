/** A manually reviewable question, expected retrieval target, and answer boundary. */
export type RagEvaluationCase = {
  id: string;
  query: string;
  topic: string;
  expectedSection: string;
  answerability: 'supported-fixture-example' | 'not-defined-in-fixture';
  expectedAnswerBehavior: string;
  mustNotClaim: string[];
};
