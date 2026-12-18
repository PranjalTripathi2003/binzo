import type { RetrievalEvaluationCase } from './retrieval-evaluation.types';

/**
 * Starter relevance judgments for the three sample products.
 * Adjust these if your relevance judgment differs for a query.
 */
export const retrievalEvaluationCases: RetrievalEvaluationCase[] = [
  {
    id: 'running-sneakers',
    query: 'Best sneakers for running',
    category: 'footwear',
    relevantProductIds: ['nike-running-shoes', 'comfortable-runner-footwear'],
  },
  {
    id: 'comfortable-jogging-shoes',
    query: 'Comfortable shoes for jogging',
    category: 'footwear',
    relevantProductIds: ['nike-running-shoes', 'comfortable-runner-footwear'],
  },
  {
    id: 'television-for-movies',
    query: 'Samsung television for watching movies',
    category: 'electronics',
    relevantProductIds: ['samsung-55-inch-tv'],
  },
];
