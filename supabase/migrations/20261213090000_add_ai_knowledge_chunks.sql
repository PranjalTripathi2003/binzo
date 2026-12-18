CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.ai_knowledge_chunks (
  chunk_id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  document_title TEXT NOT NULL,
  topic TEXT NOT NULL,
  document_version TEXT NOT NULL,
  effective_policy BOOLEAN NOT NULL DEFAULT FALSE,
  section_title TEXT NOT NULL,
  chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),
  content TEXT NOT NULL,
  source_path TEXT NOT NULL,
  embedding extensions.vector(1536) NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (document_id, document_version, chunk_index)
);

COMMENT ON TABLE public.ai_knowledge_chunks IS
  'RAG passages from Binzo product and support knowledge documents, with citation metadata and embeddings.';
COMMENT ON COLUMN public.ai_knowledge_chunks.chunk_id IS
  'Stable identifier for an individual document chunk.';
COMMENT ON COLUMN public.ai_knowledge_chunks.document_id IS
  'Identifier shared by chunks originating from the same source document.';
COMMENT ON COLUMN public.ai_knowledge_chunks.document_title IS
  'Human-readable source title used when presenting citations.';
COMMENT ON COLUMN public.ai_knowledge_chunks.topic IS
  'Topic label used for metadata filtering and retrieval evaluation.';
COMMENT ON COLUMN public.ai_knowledge_chunks.document_version IS
  'Source document version; a new version can be indexed alongside or replace an older version.';
COMMENT ON COLUMN public.ai_knowledge_chunks.effective_policy IS
  'True only for approved, effective Binzo policy content; learning fixtures remain false.';
COMMENT ON COLUMN public.ai_knowledge_chunks.section_title IS
  'Markdown FAQ heading from which this chunk was created.';
COMMENT ON COLUMN public.ai_knowledge_chunks.chunk_index IS
  'Zero-based chunk position within its document version.';
COMMENT ON COLUMN public.ai_knowledge_chunks.content IS
  'Text passage embedded and retrieved for grounded answers.';
COMMENT ON COLUMN public.ai_knowledge_chunks.source_path IS
  'Relative path of the source Markdown document, retained for citation traceability.';
COMMENT ON COLUMN public.ai_knowledge_chunks.embedding IS
  '1536-dimensional text-embedding-3-small vector for the chunk content.';

ALTER TABLE public.ai_knowledge_chunks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ai_knowledge_chunks FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ai_knowledge_chunks TO service_role;

CREATE INDEX IF NOT EXISTS ai_knowledge_chunks_embedding_hnsw
  ON public.ai_knowledge_chunks
  USING hnsw (embedding extensions.vector_cosine_ops);

CREATE INDEX IF NOT EXISTS ai_knowledge_chunks_topic_idx
  ON public.ai_knowledge_chunks (topic, effective_policy);

CREATE OR REPLACE FUNCTION public.search_ai_knowledge_chunks(
  query_embedding extensions.vector,
  match_count INTEGER DEFAULT 5,
  topic_filter TEXT DEFAULT NULL,
  effective_policy_only BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
  chunk_id TEXT,
  document_id TEXT,
  document_title TEXT,
  topic TEXT,
  document_version TEXT,
  effective_policy BOOLEAN,
  section_title TEXT,
  chunk_index INTEGER,
  content TEXT,
  source_path TEXT,
  similarity DOUBLE PRECISION
)
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    knowledge.chunk_id,
    knowledge.document_id,
    knowledge.document_title,
    knowledge.topic,
    knowledge.document_version,
    knowledge.effective_policy,
    knowledge.section_title,
    knowledge.chunk_index,
    knowledge.content,
    knowledge.source_path,
    (1 - (knowledge.embedding OPERATOR(extensions.<=>) query_embedding))::DOUBLE PRECISION AS similarity
  FROM public.ai_knowledge_chunks AS knowledge
  WHERE (topic_filter IS NULL OR knowledge.topic = topic_filter)
    AND (NOT effective_policy_only OR knowledge.effective_policy)
  ORDER BY knowledge.embedding OPERATOR(extensions.<=>) query_embedding
  LIMIT GREATEST(match_count, 0);
$$;

COMMENT ON FUNCTION public.search_ai_knowledge_chunks(
  extensions.vector, INTEGER, TEXT, BOOLEAN
) IS
  'Returns knowledge chunks ordered by cosine similarity, optionally filtered by topic and approved-policy status.';

REVOKE ALL ON FUNCTION public.search_ai_knowledge_chunks(
  extensions.vector, INTEGER, TEXT, BOOLEAN
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_ai_knowledge_chunks(
  extensions.vector, INTEGER, TEXT, BOOLEAN
) TO service_role;
