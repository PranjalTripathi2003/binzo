ALTER TABLE public.ai_product_embeddings
  ADD COLUMN category TEXT NOT NULL DEFAULT 'electronics';

UPDATE public.ai_product_embeddings
SET category = CASE product_id
  WHEN 'nike-running-shoes' THEN 'footwear'
  WHEN 'comfortable-runner-footwear' THEN 'footwear'
  ELSE 'electronics'
END;

ALTER TABLE public.ai_product_embeddings
  ALTER COLUMN category DROP DEFAULT;

DROP FUNCTION public.search_ai_product_embeddings(extensions.vector, INTEGER);

CREATE OR REPLACE FUNCTION public.search_ai_product_embeddings(
  query_embedding extensions.vector(1536),
  match_count INTEGER DEFAULT 3
)
RETURNS TABLE (
  product_id TEXT,
  description TEXT,
  category TEXT,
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
    p.category,
    (1 - (p.embedding OPERATOR(extensions.<=>) query_embedding))::DOUBLE PRECISION AS similarity
  FROM public.ai_product_embeddings AS p
  ORDER BY p.embedding OPERATOR(extensions.<=>) query_embedding
  LIMIT GREATEST(match_count, 0);
$$;

COMMENT ON COLUMN public.ai_product_embeddings.category IS
  'Sample product category used to practice applying metadata constraints during semantic retrieval.';

REVOKE ALL ON FUNCTION public.search_ai_product_embeddings(extensions.vector, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_ai_product_embeddings(extensions.vector, INTEGER)
  TO service_role;
