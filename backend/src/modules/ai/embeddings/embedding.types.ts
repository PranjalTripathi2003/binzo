/** Category metadata used by the small semantic-search exercise. */
export type ProductCategory = 'footwear' | 'electronics';

/** One hardcoded product and its similarity score in the embedding exercise. */
export type EmbeddingProduct = {
  id: string;
  description: string;
  category: ProductCategory;
  similarity: number | null;
};

/** Product data paired with its in-memory embedding for retrieval practice. */
export type EmbeddedProduct = {
  id: string;
  description: string;
  category: ProductCategory;
  embedding: number[];
};

/** Product ranked by lexical full-text search, with the raw PostgreSQL rank. */
export type LexicalCandidate = Omit<EmbeddingProduct, 'similarity'> & {
  lexicalScore: number;
};

/** Product score and its positions in the two candidate lists after fusion. */
export type HybridRankedProduct = Omit<EmbeddingProduct, 'similarity'> & {
  semanticRank: number | null;
  lexicalRank: number | null;
  fusionScore: number;
};
