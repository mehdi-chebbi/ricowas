import { Worker } from 'worker_threads';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let worker: Worker | null = null;
let ready = false;
let pendingResolve: ((embeddings: number[][]) => void) | null = null;
let pendingReject: ((err: Error) => void) | null = null;

export type EmbedMode = 'query' | 'passage';

function createWorker(): void {
  const workerPath = path.join(__dirname, '..', 'workers', 'embedding.worker.ts');

  worker = new Worker(workerPath, {
    workerData: { modelName: env.EMBEDDING_MODEL },
  });

  worker.on('message', (msg: { type: string; embeddings?: number[][]; error?: string }) => {
    if (msg.type === 'ready') {
      ready = true;
      console.log('[EmbeddingService] Worker reported model ready.');
      return;
    }
    if (msg.type === 'result' && msg.embeddings) {
      if (pendingResolve) {
        pendingResolve(msg.embeddings);
        pendingResolve = null;
        pendingReject = null;
      }
    } else if (msg.type === 'error' && msg.error) {
      if (pendingReject) {
        pendingReject(new Error(msg.error));
        pendingResolve = null;
        pendingReject = null;
      }
    }
  });

  worker.on('error', (err: Error) => {
    console.error('[EmbeddingService] Worker error:', err);
    if (pendingReject) {
      pendingReject(err);
      pendingResolve = null;
      pendingReject = null;
    }
  });

  worker.on('exit', (code) => {
    if (code !== 0) {
      console.error(`[EmbeddingService] Worker exited with code ${code}`);
    }
    worker = null;
    ready = false;
  });
}

/**
 * Eagerly initialize the embedding worker at startup.
 */
export function initEmbeddingWorker(): void {
  if (worker) return;
  createWorker();
}

/**
 * Embed an array of text chunks into vectors.
 * @param chunks - Text strings to embed
 * @param mode - 'passage' for document chunks, 'query' for user questions
 */
export async function embedChunks(chunks: string[], mode: EmbedMode = 'passage'): Promise<number[][]> {
  if (chunks.length === 0) return [];

  if (!worker) {
    createWorker();
  }

  return new Promise<number[][]>((resolve, reject) => {
    pendingResolve = resolve;
    pendingReject = reject;

    worker!.postMessage({ type: 'embed', chunks, mode });
  });
}

/**
 * Check whether the embedding model is loaded and ready.
 */
export function isReady(): boolean {
  return ready;
}