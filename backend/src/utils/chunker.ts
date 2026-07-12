export interface Chunk {
  text: string;
  index: number;
}

interface ChunkOptions {
  maxChunkSize?: number;
  overlap?: number;
}

/**
 * Split text into overlapping chunks, preferring paragraph and sentence boundaries.
 * Filters out chunks shorter than 50 characters (noise).
 */
export function chunkText(
  text: string,
  options?: ChunkOptions,
): Chunk[] {
  const maxChunkSize = options?.maxChunkSize ?? 500;
  const overlap = options?.overlap ?? 100;
  const minChunkLength = 50;

  // Normalize whitespace
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();

  if (!normalized) return [];

  // Step 1: Split into paragraphs
  const paragraphs = normalized.split(/\n\n+/).filter((p) => p.trim().length > 0);

  // Step 2: Further split paragraphs that exceed maxChunkSize into sentences
  const segments: string[] = [];
  for (const para of paragraphs) {
    if (para.length <= maxChunkSize) {
      segments.push(para.trim());
    } else {
      // Split by sentences (period + newline or period + space)
      const sentences = para
        .split(/(?<=[.!?])\s*\n|(?<=[.!?])\s+/)
        .filter((s) => s.trim().length > 0);

      for (const sentence of sentences) {
        if (sentence.length <= maxChunkSize) {
          segments.push(sentence.trim());
        } else {
          // Split by newlines first, then by words
          const lines = sentence.split('\n').filter((l) => l.trim().length > 0);
          for (const line of lines) {
            if (line.length <= maxChunkSize) {
              segments.push(line.trim());
            } else {
              // Word-level split
              const words = line.split(/\s+/);
              let current = '';
              for (const word of words) {
                if (current.length + word.length + 1 > maxChunkSize && current.length > 0) {
                  segments.push(current.trim());
                  current = word;
                } else {
                  current = current ? current + ' ' + word : word;
                }
              }
              if (current.trim()) {
                segments.push(current.trim());
              }
            }
          }
        }
      }
    }
  }

  if (segments.length === 0) return [];

  // Step 3: Build overlapping chunks from segments
  const chunks: Chunk[] = [];
  let buffer = '';
  let chunkIndex = 0;

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    const potential = buffer ? buffer + '\n\n' + segment : segment;

    if (potential.length <= maxChunkSize) {
      buffer = potential;
    } else {
      // Emit current buffer as a chunk
      if (buffer.length >= minChunkLength) {
        chunks.push({ text: buffer, index: chunkIndex++ });
      }

      // Start new buffer with overlap from previous buffer
      if (buffer.length > 0) {
        const overlapText = getOverlapText(buffer, overlap);
        buffer = overlapText ? overlapText + '\n\n' + segment : segment;
      } else {
        buffer = segment;
      }
    }
  }

  // Emit remaining buffer
  if (buffer.length >= minChunkLength) {
    chunks.push({ text: buffer, index: chunkIndex++ });
  }

  // Re-index chunks sequentially
  return chunks.map((c, i) => ({ text: c.text, index: i }));
}

/**
 * Extract the tail of a string up to `overlap` characters, ending at a word boundary.
 */
function getOverlapText(text: string, overlap: number): string {
  if (text.length <= overlap) return text;

  // Start from `overlap` characters from the end
  const start = text.length - overlap;
  const candidate = text.slice(start);

  // Try to break at a word boundary
  const spaceIdx = candidate.indexOf(' ');
  if (spaceIdx > 0) {
    return candidate.slice(spaceIdx + 1);
  }

  return candidate;
}