import type {
  KnowledgeChunk,
  KnowledgeDocument,
} from './knowledge-document.types';

/** Splits a parsed FAQ document into retrievable passages while retaining citation metadata. */
export function chunkKnowledgeDocument(
  document: KnowledgeDocument,
  maxChunkCharacters: number,
): KnowledgeChunk[] {
  if (!Number.isInteger(maxChunkCharacters) || maxChunkCharacters <= 0) {
    throw new Error('maxChunkCharacters must be a positive integer.');
  }

  const sections = splitIntoSections(document.content);
  const chunks: KnowledgeChunk[] = [];

  for (const [sectionIndex, section] of sections.entries()) {
    const pieces = splitSectionRecursively(
      section.content,
      maxChunkCharacters,
    );

    for (const piece of pieces) {
      chunks.push({
        id: `${document.id}:${document.version}:${chunks.length + 1}`,
        documentId: document.id,
        documentTitle: document.title,
        topic: document.topic,
        version: document.version,
        effectivePolicy: document.effectivePolicy,
        sectionTitle: section.title,
        chunkIndex: chunks.length,
        content: piece,
        sourcePath: document.sourcePath,
      });
    }
  }

  return chunks;
}

/** Finds level-two Markdown headings and assigns the text below each one to it. */
function splitIntoSections(
  content: string,
): { title: string; content: string }[] {
  const sections: { title: string; content: string }[] = [];
  let currentTitle = 'Document overview';
  let currentLines: string[] = [];

  const saveCurrentSection = () => {
    const sectionContent = currentLines.join('\n').trim();
    if (sectionContent) {
      sections.push({ title: currentTitle, content: sectionContent });
    }
  };

  for (const line of content.split(/\r?\n/)) {
    const heading = line.match(/^##\s+(.+?)\s*#*$/);
    if (heading) {
      saveCurrentSection();
      currentTitle = heading[1].trim();
      currentLines = [];
    } else if (!line.startsWith('# ')) {
      currentLines.push(line);
    }
  }

  saveCurrentSection();
  return sections;
}

/** Splits an oversized section at paragraphs, then sentences, as needed. */
function splitSectionRecursively(
  text: string,
  maxChunkCharacters: number,
): string[] {
  const normalizedText = text.replace(/\n{3,}/g, '\n\n').trim();
  if (normalizedText.length <= maxChunkCharacters) {
    return normalizedText ? [normalizedText] : [];
  }

  const paragraphs = normalizedText
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  if (paragraphs.length > 1) {
    return packParts(paragraphs, maxChunkCharacters).flatMap((part) =>
      splitSectionRecursively(part, maxChunkCharacters),
    );
  }

  const sentences = splitIntoSentences(normalizedText);
  if (sentences.length > 1) {
    return packParts(sentences, maxChunkCharacters).flatMap((part) =>
      splitSectionRecursively(part, maxChunkCharacters),
    );
  }

  // A single unbroken token/string cannot be split at a natural boundary.
  return splitLongText(normalizedText, maxChunkCharacters);
}

/** Packs adjacent pieces together without exceeding the configured limit. */
function packParts(parts: string[], maxChunkCharacters: number): string[] {
  const packed: string[] = [];
  let current = '';

  for (const part of parts) {
    const candidate = current ? `${current}\n\n${part}` : part;
    if (candidate.length <= maxChunkCharacters) {
      current = candidate;
    } else {
      if (current) packed.push(current);
      current = part;
    }
  }

  if (current) packed.push(current);
  return packed;
}

/** Splits prose at punctuation followed by whitespace, retaining punctuation. */
function splitIntoSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/** Last-resort split for an unusually long sentence or unbroken string. */
function splitLongText(text: string, maxChunkCharacters: number): string[] {
  const chunks: string[] = [];
  for (let start = 0; start < text.length; start += maxChunkCharacters) {
    chunks.push(text.slice(start, start + maxChunkCharacters));
  }
  return chunks;
}
