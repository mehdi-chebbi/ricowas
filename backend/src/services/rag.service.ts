import path from 'path';
import { query } from '../config/database.js';
import { env } from '../config/env.js';
import { extractText } from '../utils/document-extractor.js';
import { chunkText } from '../utils/chunker.js';
import { embedChunks } from './embedding.service.js';
import { askLLM, askLLMStream } from './llm.service.js';

const SYSTEM_PROMPT = `Tu es un assistant IA qui aide à analyser des demandes de Non-Objection (NO).
Réponds dans la même langue que la question de l'utilisateur.
Base tes réponses UNIQUEMENT sur les documents fournis.
Si les documents ne contiennent pas l'information, dis-le.`;

/**
 * Index all documents for a given NO request into the vector store.
 * Deletes existing embeddings first, then re-processes all documents.
 */
export async function indexNORequestDocuments(noRequestId: number): Promise<void> {
  console.log(`[RAG] Indexing documents for NO #${noRequestId} ...`);

  // Fetch the NO request to get document paths
  const rows = await query<{ documents: string[] }>(
    'SELECT documents FROM no_requests WHERE id = $1',
    [noRequestId],
  );

  if (rows.length === 0) {
    console.warn(`[RAG] NO request #${noRequestId} not found, skipping indexing.`);
    return;
  }

  const documents: string[] = rows[0].documents || [];
  if (documents.length === 0) {
    console.log(`[RAG] NO #${noRequestId} has no documents, skipping.`);
    // Delete any stale embeddings
    await deleteNORequestEmbeddings(noRequestId);
    return;
  }

  // Delete existing embeddings for this NO request
  await deleteNORequestEmbeddings(noRequestId);

  // Process each document
  for (const docPath of documents) {
    try {
      const absolutePath = path.join(env.UPLOAD_DIR, docPath);
      const text = await extractText(absolutePath);

      if (!text) {
        console.log(`[RAG] No text extracted from ${docPath}, skipping.`);
        continue;
      }

      const chunks = chunkText(text);
      if (chunks.length === 0) {
        console.log(`[RAG] No chunks produced from ${docPath}, skipping.`);
        continue;
      }

      console.log(`[RAG] Extracted ${chunks.length} chunks from ${docPath}`);

      // Embed all chunks
      const chunkTexts = chunks.map((c) => c.text);
      const embeddings = await embedChunks(chunkTexts, 'passage');

      if (embeddings.length !== chunks.length) {
        console.error(
          `[RAG] Embedding count mismatch for ${docPath}: expected ${chunks.length}, got ${embeddings.length}`,
        );
        continue;
      }

      // Insert into database
      for (let i = 0; i < chunks.length; i++) {
        const embeddingStr = '[' + embeddings[i].join(',') + ']';
        await query(
          `INSERT INTO document_embeddings (no_request_id, document_path, chunk_index, content, embedding)
           VALUES ($1, $2, $3, $4, $5::vector)`,
          [noRequestId, docPath, chunks[i].index, chunks[i].text, embeddingStr],
        );
      }

      console.log(`[RAG] Indexed ${chunks.length} chunks for ${docPath}`);
    } catch (err) {
      console.error(`[RAG] Error processing document ${docPath}:`, err);
    }
  }

  console.log(`[RAG] Finished indexing for NO #${noRequestId}`);
}

/**
 * Delete all embeddings for a given NO request.
 */
export async function deleteNORequestEmbeddings(noRequestId: number): Promise<void> {
  await query('DELETE FROM document_embeddings WHERE no_request_id = $1', [noRequestId]);
}

interface TopChunk {
  content: string;
  document_path: string;
  similarity: number;
}

/**
 * Ask a question about a specific NO request using RAG.
 */
export async function askAboutNO(
  noRequestId: number,
  question: string,
): Promise<{ answer: string; sources: string[] }> {
  // Embed the question
  const [questionEmbedding] = await embedChunks([question], 'query');
  const embeddingStr = '[' + questionEmbedding.join(',') + ']';

  // Similarity search
  const topChunks = await query<TopChunk>(
    `SELECT content, document_path,
            1 - (embedding <=> $1::vector) as similarity
     FROM document_embeddings
     WHERE no_request_id = $2
     ORDER BY embedding <=> $1::vector
     LIMIT 5`,
    [embeddingStr, noRequestId],
  );

  if (topChunks.length === 0) {
    return {
      answer: 'Aucun document n\'est indexé pour cette demande.',
      sources: [],
    };
  }

  // Build context from top chunks
  const context = topChunks.map((c) => c.content).join('\n\n---\n\n');

  const userMessage = `Contexte des documents:\n\n${context}\n\n---\n\nQuestion: ${question}`;

  const answer = await askLLM(SYSTEM_PROMPT, userMessage);

  return {
    answer,
    sources: [],
  };
}

/**
 * Get the embedding status for a given NO request.
 */
export async function getEmbeddingStatus(
  noRequestId: number,
): Promise<{ indexed: boolean; chunkCount: number }> {
  const result = await query<{ count: string }>(
    'SELECT COUNT(*) as count FROM document_embeddings WHERE no_request_id = $1',
    [noRequestId],
  );

  const chunkCount = parseInt(result[0]?.count || '0', 10);
  return {
    indexed: chunkCount > 0,
    chunkCount,
  };
}

export type SSEEvent =
  | { type: 'chunk'; content: string }
  | { type: 'done'; sources: string[] }
  | { type: 'error'; message: string };

/**
 * Stream a question about a specific NO request using RAG.
 * Yields SSE events: chunks of the LLM response, then done/error.
 */
export async function* askAboutNOStream(
  noRequestId: number,
  question: string,
): AsyncGenerator<SSEEvent, void, unknown> {
  try {
    // Embed the question
    const [questionEmbedding] = await embedChunks([question], 'query');
    const embeddingStr = '[' + questionEmbedding.join(',') + ']';

    // Similarity search
    const topChunks = await query<TopChunk>(
      `SELECT content, document_path,
              1 - (embedding <=> $1::vector) as similarity
       FROM document_embeddings
       WHERE no_request_id = $2
       ORDER BY embedding <=> $1::vector
       LIMIT 5`,
      [embeddingStr, noRequestId],
    );

    if (topChunks.length === 0) {
      yield { type: 'error', message: 'Aucun document n\'est indexé pour cette demande.' };
      return;
    }

    // Build context from top chunks
    const context = topChunks.map((c) => c.content).join('\n\n---\n\n');

    const userMessage = `Contexte des documents:\n\n${context}\n\n---\n\nQuestion: ${question}`;

    // Stream from LLM
    const sources: string[] = [];
    for await (const delta of askLLMStream(SYSTEM_PROMPT, userMessage)) {
      yield { type: 'chunk', content: delta };
    }

    yield { type: 'done', sources };
  } catch (err) {
    yield { type: 'error', message: err instanceof Error ? err.message : 'Erreur interne du serveur.' };
  }
}