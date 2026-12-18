import type { ProductCategory } from '../embeddings/embedding.types';

/** One query and the product IDs judged relevant for retrieval evaluation. */
export type RetrievalEvaluationCase = {
  id: string;
  query: string;
  category?: ProductCategory;
  relevantProductIds: string[];
};

/** Ranking metrics computed for one retrieval strategy and one query. */
export type RetrievalMetrics = {
  precisionAtK: number;
  recallAtK: number;
  reciprocalRank: number;
};
