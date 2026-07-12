import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { apiLimiter } from './middleware/rateLimiter.js';
import authRoutes from './routes/auth.routes.js';
import noRequestRoutes from './routes/no-request.routes.js';
import noRequestViewerRoutes from './routes/no-request.viewer.routes.js';
import noRequestDocumentRoutes from './routes/no-request.documents.routes.js';
import aiRoutes from './routes/ai.routes.js';
import { errorHandler, notFound } from './controllers/error.controller.js';
import { env, isDev } from './config/env.js';
import { initializeSchema } from './config/database.js';
import { initEmbeddingWorker } from './services/embedding.service.js';
import { UserModel } from './models/user.model.js';

const app = express();

// Trust the nginx proxy (required for rate-limiting behind reverse proxy)
app.set('trust proxy', 1);

// ─── Security ─────────────────────────────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // allow static assets
  contentSecurityPolicy: isDev ? false : undefined, // relax CSP in dev
}));

app.use(cors({
  origin: env.CORS_ORIGIN || (isDev ? 'http://localhost:5173' : undefined),
  credentials: true, // allow cookies
}));

app.use(apiLimiter);

// ─── Body Parsing ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser()); // JWTs are already cryptographically signed; no need for cookie signing

// NOTE: uploaded files are served via an auth'd download endpoint
// (GET /api/no-requests/:id/documents/:filename) — not via public static
// serving. This prevents unauthenticated access and cross-NO enumeration.

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
// Viewer routes MUST be mounted before submitter routes to avoid /:id catching "viewer"
app.use('/api/no-requests/viewer', noRequestViewerRoutes);
// Document routes (download/delete) MUST be mounted before the submitter router
// so that "/:id/documents/:filename" isn't captured as "/:id".
app.use('/api/no-requests', noRequestDocumentRoutes);
app.use('/api/no-requests', noRequestRoutes);
app.use('/api/ai', aiRoutes);

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Error Handling ──────────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────────────────────
async function start() {
  console.log('[1/2] Initializing database schema...');
  await initializeSchema();
  console.log('  Tables ready.');

  // Start loading the embedding model in the background (non-blocking)
  console.log('[2/3] Pre-loading embedding model...');
  initEmbeddingWorker();

  // Periodically purge expired refresh tokens (every hour). The cleanup method
  // is a cheap DELETE ... WHERE expires_at < NOW() so running it on a timer is
  // enough; no per-request overhead.
  const TOKEN_CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
  setInterval(() => {
    UserModel.cleanupExpiredTokens().catch((err) => {
      console.error('Refresh-token cleanup failed:', err);
    });
  }, TOKEN_CLEANUP_INTERVAL_MS);

  app.listen(env.PORT, () => {
    console.log(`\n  RICOWAS NO Tracker API`);
    console.log(`  → http://localhost:${env.PORT}`);
    console.log(`  → Environment: ${env.NODE_ENV}`);
    console.log('');
  });
}

start().catch((err) => {
  console.error('Failed to start:', err);
  process.exit(1);
});

export default app;