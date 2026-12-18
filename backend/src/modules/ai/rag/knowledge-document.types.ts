/** Parsed source document used as input to the Binzo RAG ingestion exercise. */
export type KnowledgeDocument = {
  id: string;
  title: string;
  topic: string;
  version: string;
  effectivePolicy: boolean;
  content: string;
  sourcePath: string;
};

/** One retrievable document passage with enough metadata to cite its source. */
export type KnowledgeChunk = {
  id: string;
  documentId: string;
  documentTitle: string;
  topic: string;
  version: string;
  effectivePolicy: boolean;
  sectionTitle: string;
  chunkIndex: number;
  content: string;
  sourcePath: string;
};
