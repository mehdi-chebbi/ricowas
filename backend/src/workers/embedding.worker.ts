import { parentPort, workerData } from 'worker_threads';
import { pipeline } from '@huggingface/transformers';

const modelName: string = workerData.modelName;

// Queue for messages that arrive before the model is ready
const messageQueue: Array<{ type: string; chunks: string[]; mode: 'query' | 'passage' }> = [];
let embedder: Awaited<ReturnType<typeof pipeline>> | null = null;

async function handleEmbed(chunks: string[], mode: 'query' | 'passage') {
  if (!embedder || !parentPort) return;

  try {
    const prefix = mode === 'query' ? 'query: ' : 'passage: ';
    const embeddings: number[][] = [];

    for (const chunk of chunks) {
      const output = await embedder(prefix + chunk, {
        pooling: 'mean',
        normalize: true,
      });

      // Convert Tensor data to plain number array
      const data = output.data as Float32Array | number[];
      const arr: number[] = Array.from(data);
      embeddings.push(arr);
    }

    parentPort!.postMessage({ type: 'result', embeddings });
  } catch (err) {
    parentPort!.postMessage({
      type: 'error',
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

// Register the message listener IMMEDIATELY, before loading the model.
if (parentPort) {
  parentPort.on('message', async (msg: { type: string; chunks: string[]; mode?: 'query' | 'passage' }) => {
    if (msg.type === 'embed') {
      const mode = msg.mode || 'passage';
      if (embedder) {
        await handleEmbed(msg.chunks, mode);
      } else {
        messageQueue.push({ type: msg.type, chunks: msg.chunks, mode });
      }
    }
  });

  // Load the model in the background
  console.log(`[EmbeddingWorker] Loading model: ${modelName} ...`);

  try {
    embedder = await pipeline('feature-extraction', modelName, { dtype: 'q8' });
    console.log('[EmbeddingWorker] Model loaded successfully.');
    parentPort!.postMessage({ type: 'ready' });

    // Process any queued messages
    while (messageQueue.length > 0) {
      const queued = messageQueue.shift()!;
      await handleEmbed(queued.chunks, queued.mode);
    }
  } catch (err) {
    console.error('[EmbeddingWorker] Failed to load model:', err);
    parentPort!.postMessage({
      type: 'error',
      error: err instanceof Error ? err.message : String(err),
    });
  }
} else {
  throw new Error('This file must be run as a worker thread');
}