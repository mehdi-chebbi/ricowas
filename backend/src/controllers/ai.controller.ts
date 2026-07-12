import { z } from 'zod';
import type { Request, Response, NextFunction } from 'express';
import { askAboutNOStream, getEmbeddingStatus } from '../services/rag.service.js';

const askQuestionSchema = z.object({
  question: z.string().min(1, 'La question est requise').max(1000, 'Question trop longue'),
});

/**
 * POST /:noId/ask — Ask a question about a NO request using RAG (SSE stream).
 */
export async function askQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Non authentifié' });
      return;
    }

    const parsed = askQuestionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Données invalides',
        details: parsed.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
      });
      return;
    }

    const noId = parseInt(String(req.params.noId), 10);
    if (isNaN(noId)) {
      res.status(400).json({ error: 'ID de demande invalide' });
      return;
    }

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const stream = askAboutNOStream(noId, parsed.data.question);

    for await (const event of stream) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    // If headers haven't been sent yet, respond with JSON error
    if (!res.headersSent) {
      next(err);
    } else {
      // Already streaming — send error as SSE event and close
      const message = err instanceof Error ? err.message : 'Erreur interne du serveur.';
      res.write(`data: ${JSON.stringify({ type: 'error', message })}\n\n`);
      res.end();
    }
  }
}

/**
 * GET /:noId/status — Get embedding status for a NO request.
 */
export async function getStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Non authentifié' });
      return;
    }

    const noId = parseInt(String(req.params.noId), 10);
    if (isNaN(noId)) {
      res.status(400).json({ error: 'ID de demande invalide' });
      return;
    }

    const status = await getEmbeddingStatus(noId);
    res.json(status);
  } catch (err) {
    next(err);
  }
}