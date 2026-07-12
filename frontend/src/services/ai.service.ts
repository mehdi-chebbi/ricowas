import api from './api';

export interface AIStatusResponse {
  indexed: boolean;
  chunkCount: number;
}

export const aiService = {
  /** Get embedding status for a NO request. */
  async getStatus(noId: number): Promise<AIStatusResponse> {
    const res = await api.get<AIStatusResponse>(`/ai/${noId}/status`);
    return res.data;
  },

  /**
   * Ask a question about a NO request using RAG (SSE streaming).
   * Calls onChunk for each text delta, onDone when finished, onError on failure.
   * Returns an abort controller so the caller can cancel the request.
   */
  askStream(
    noId: number,
    question: string,
    callbacks: {
      onChunk: (text: string) => void;
      onDone: () => void;
      onError: (message: string) => void;
    },
  ): AbortController {
    const controller = new AbortController();

    (async () => {
      try {
        // Use fetch directly for SSE (axios doesn't support streaming well)
        const response = await fetch(`/api/ai/${noId}/ask`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ question }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let msg = `Erreur ${response.status}`;
          try {
            const data = await response.json();
            msg = data.error || msg;
          } catch { /* use default msg */ }
          callbacks.onError(msg);
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          callbacks.onError('Impossible de lire la réponse.');
          return;
        }

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          // Keep the last (potentially incomplete) line in the buffer
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith('data: ')) continue;

            const payload = trimmed.slice(6); // strip "data: "
            if (payload === '[DONE]') {
              callbacks.onDone();
              return;
            }

            try {
              const event = JSON.parse(payload);
              if (event.type === 'chunk') {
                callbacks.onChunk(event.content);
              } else if (event.type === 'done') {
                callbacks.onDone();
                return;
              } else if (event.type === 'error') {
                callbacks.onError(event.message);
                return;
              }
            } catch { /* skip malformed JSON lines */ }
          }
        }

        // Stream ended without explicit done/error
        callbacks.onDone();
      } catch (err) {
        if (controller.signal.aborted) return;
        callbacks.onError(err instanceof Error ? err.message : 'Erreur lors de la requête IA.');
      }
    })();

    return controller;
  },
};