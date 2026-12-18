CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

CREATE TABLE public.ai_product_embeddings (
  product_id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  embedding extensions.vector(1536) NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.ai_product_embeddings IS
  'Development learning table for product descriptions and their OpenAI text-embedding-3-small vectors.';
COMMENT ON COLUMN public.ai_product_embeddings.product_id IS
  'Stable sample product identifier used by the Stage 2 semantic retrieval exercise.';
COMMENT ON COLUMN public.ai_product_embeddings.description IS
  'Text used to generate the stored embedding vector.';
COMMENT ON COLUMN public.ai_product_embeddings.embedding IS
  '1536-dimensional OpenAI text-embedding-3-small vector. Recompute when description or embedding model changes.';

ALTER TABLE public.ai_product_embeddings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ai_product_embeddings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ai_product_embeddings TO service_role;

CREATE INDEX ai_product_embeddings_embedding_hnsw
  ON public.ai_product_embeddings
  USING hnsw (embedding extensions.vector_cosine_ops);

CREATE OR REPLACE FUNCTION public.search_ai_product_embeddings(
  query_embedding extensions.vector(1536),
  match_count INTEGER DEFAULT 3
)
RETURNS TABLE (
  product_id TEXT,
  description TEXT,
  similarity DOUBLE PRECISION
)
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    p.product_id,
    p.description,
    (1 - (p.embedding OPERATOR(extensions.<=>) query_embedding))::DOUBLE PRECISION AS similarity
  FROM public.ai_product_embeddings AS p
  ORDER BY p.embedding OPERATOR(extensions.<=>) query_embedding
  LIMIT GREATEST(match_count, 0);
$$;

COMMENT ON FUNCTION public.search_ai_product_embeddings(extensions.vector, INTEGER) IS
  'Returns sample products ordered by cosine similarity to the supplied query embedding.';
REVOKE ALL ON FUNCTION public.search_ai_product_embeddings(extensions.vector, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_ai_product_embeddings(extensions.vector, INTEGER) TO service_role;
