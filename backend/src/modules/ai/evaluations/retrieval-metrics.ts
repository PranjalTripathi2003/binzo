import type { RetrievalMetrics } from './retrieval-evaluation.types';

/** Calculates Precision@K, Recall@K, and reciprocal rank for one ranked result list. */
export function calculateRetrievalMetrics(
  rankedProductIds: readonly string[],
  relevantProductIds: readonly string[],
  k: number,
): RetrievalMetrics {
  if (!Number.isInteger(k) || k < 1) {
    throw new RangeError('k must be a positive integer');
  }

  const relevantIds = new Set(relevantProductIds);
  const topK = rankedProductIds.slice(0, k);
  const relevantRetrieved = topK.filter((id) => relevantIds.has(id)).length;
  const firstRelevantIndex = rankedProductIds.findIndex((id) =>
    relevantIds.has(id),
  );

  return {
    precisionAtK: relevantRetrieved / k,
    recallAtK:
      relevantIds.size === 0 ? 0 : relevantRetrieved / relevantIds.size,
    reciprocalRank:
      firstRelevantIndex === -1 ? 0 : 1 / (firstRelevantIndex + 1),
  };
}
