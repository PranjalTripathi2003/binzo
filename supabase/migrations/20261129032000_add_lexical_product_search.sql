CREATE OR REPLACE FUNCTION public.search_ai_product_embeddings_lexical(
  query_text TEXT,
  match_count INTEGER DEFAULT 3,
  category_filter TEXT DEFAULT NULL
)
RETURNS TABLE (
  product_id TEXT,
  description TEXT,
  category TEXT,
  lexical_score DOUBLE PRECISION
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
    pg_catalog.ts_rank_cd(
      pg_catalog.to_tsvector('english'::pg_catalog.regconfig, p.description),
      pg_catalog.websearch_to_tsquery('english'::pg_catalog.regconfig, query_text)
    )::DOUBLE PRECISION AS lexical_score
  FROM public.ai_product_embeddings AS p
  WHERE pg_catalog.to_tsvector(
      'english'::pg_catalog.regconfig,
      p.description
    ) @@ pg_catalog.websearch_to_tsquery(
      'english'::pg_catalog.regconfig,
      query_text
    )
    AND (category_filter IS NULL OR p.category = category_filter)
  ORDER BY lexical_score DESC, p.product_id
  LIMIT GREATEST(match_count, 0);
$$;

COMMENT ON FUNCTION public.search_ai_product_embeddings_lexical(TEXT, INTEGER, TEXT) IS
  'Returns sample products ordered by PostgreSQL full-text relevance, optionally constrained by category.';

REVOKE ALL ON FUNCTION public.search_ai_product_embeddings_lexical(TEXT, INTEGER, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_ai_product_embeddings_lexical(TEXT, INTEGER, TEXT)
  TO service_role;
