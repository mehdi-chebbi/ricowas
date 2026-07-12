/**
 * Pre-download script for the embedding model.
 * Run in Dockerfile to cache the model in the image layer.
 */
import { pipeline } from '@huggingface/transformers';

const model = process.env.EMBEDDING_MODEL || 'Xenova/multilingual-e5-large';

console.log(`[Model Download] Downloading ${model} ...`);
const embedder = await pipeline('feature-extraction', model, { dtype: 'q8' });
console.log('[Model Download] Model loaded and cached successfully.');

// Quick smoke test (use passage: prefix for test)
const result = await embedder('passage: test', { pooling: 'mean', normalize: true });
console.log(`[Model Download] Smoke test OK (output dim: ${Array.from(result.data).length})`);

process.exit(0);