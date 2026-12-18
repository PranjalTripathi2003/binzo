import type {
  EmbeddingProduct,
  HybridRankedProduct,
  LexicalCandidate,
} from './embedding.types';

/** Response shape for the development-only embedding experiment endpoint. */
export type EmbeddingExperimentResponse = {
  query: string;
  products: EmbeddingProduct[];
};

/** Search response containing products ordered by query similarity. */
export type EmbeddingSearchResponse = {
  query: string;
  products: EmbeddingProduct[];
};

/** Unmerged lexical and semantic candidates plus the student's fused ranking. */
export type HybridSearchResponse = {
  query: string;
  semanticCandidates: EmbeddingProduct[];
  lexicalCandidates: LexicalCandidate[];
  products: HybridRankedProduct[];
};
