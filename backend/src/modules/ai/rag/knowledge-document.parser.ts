import type { KnowledgeDocument } from './knowledge-document.types';

/** Parses the scalar frontmatter fields and Markdown body from one RAG fixture. */
export function parseKnowledgeDocument(
  markdown: string,
  sourcePath: string,
): KnowledgeDocument {
  const lines = markdown.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines[0]?.trim() !== '---') {
    throw new Error(`Knowledge document must start with frontmatter: ${sourcePath}`);
  }

  const closingDelimiter = lines.findIndex(
    (line, index) => index > 0 && line.trim() === '---',
  );
  if (closingDelimiter === -1) {
    throw new Error(`Knowledge document has unterminated frontmatter: ${sourcePath}`);
  }

  const metadata = parseScalarFrontmatter(
    lines.slice(1, closingDelimiter),
    sourcePath,
  );
  const content = lines.slice(closingDelimiter + 1).join('\n').trim();

  const id = requiredString(metadata, 'document_id', sourcePath);
  const title = requiredString(metadata, 'title', sourcePath);
  const topic = requiredString(metadata, 'topic', sourcePath);
  const version = requiredString(metadata, 'version', sourcePath);
  const effectivePolicy = metadata.effective_policy;

  if (typeof effectivePolicy !== 'boolean') {
    throw new Error(
      `Knowledge document frontmatter requires boolean effective_policy: ${sourcePath}`,
    );
  }
  if (!content) {
    throw new Error(`Knowledge document body cannot be empty: ${sourcePath}`);
  }

  return {
    id,
    title,
    topic,
    version,
    effectivePolicy,
    content,
    sourcePath,
  };
}

/** Reads the simple scalar values this learning corpus needs and ignores other YAML fields. */
function parseScalarFrontmatter(
  lines: string[],
  sourcePath: string,
): Record<string, string | boolean> {
  const metadata: Record<string, string | boolean> = {};

  for (const line of lines) {
    const match = line.match(/^([a-z_]+):\s*(.*?)\s*$/);
    if (!match) continue;

    const [, key, rawValue] = match;
    if (rawValue === 'true') {
      metadata[key] = true;
    } else if (rawValue === 'false') {
      metadata[key] = false;
    } else if (rawValue && !rawValue.startsWith('[')) {
      metadata[key] = rawValue.replace(/^['"]|['"]$/g, '');
    }
  }

  if (Object.keys(metadata).length === 0) {
    throw new Error(`Knowledge document frontmatter is empty: ${sourcePath}`);
  }

  return metadata;
}

/** Returns a required non-empty metadata value or reports the source document. */
function requiredString(
  metadata: Record<string, string | boolean>,
  key: string,
  sourcePath: string,
): string {
  const value = metadata[key];
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(
      `Knowledge document frontmatter requires string ${key}: ${sourcePath}`,
    );
  }
  return value.trim();
}
