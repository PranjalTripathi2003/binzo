import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chunkKnowledgeDocument } from './document-chunker';
import { parseKnowledgeDocument } from './knowledge-document.parser';
import type {
  KnowledgeChunk,
  KnowledgeDocument,
} from './knowledge-document.types';

/** Loads, parses, and chunks the bundled Markdown knowledge-base fixtures. */
export async function loadKnowledgeBase(
  maxChunkCharacters: number,
): Promise<{ documents: KnowledgeDocument[]; chunks: KnowledgeChunk[] }> {
  const knowledgeBaseDirectory = join(__dirname, 'knowledge-base');
  const filenames = (await readdir(knowledgeBaseDirectory))
    .filter((filename) => filename.endsWith('.md'))
    .sort();

  if (filenames.length === 0) {
    throw new Error(`No Markdown documents found in ${knowledgeBaseDirectory}`);
  }

  const documents = await Promise.all(
    filenames.map(async (filename) => {
      const sourcePath = join(knowledgeBaseDirectory, filename);
      const markdown = await readFile(sourcePath, 'utf8');
      return parseKnowledgeDocument(markdown, filename);
    }),
  );

  const chunks = documents.flatMap((document) =>
    chunkKnowledgeDocument(document, maxChunkCharacters),
  );

  return { documents, chunks };
}
