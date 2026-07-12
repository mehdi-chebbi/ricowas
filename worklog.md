# RICOWAS NO Tracker — Worklog

## Project Overview
Production rebuild of the RICOWAS NO Tracker (Flask MVP → React + Express + PostgreSQL).
Original MVP: Flask + SQLite + vanilla JS SPA.
Target: React 19 + Express + PostgreSQL + Tailwind CSS, Docker Compose deployment.

**Architecture:** Strict front/back separation. `frontend/` (React 19 + Vite) and `backend/` (Express + TypeScript). No shared types between front and back.

**Three Roles:**
- **Viewer** — reads all NOs from all entities, changes statuses, exports data
- **Submitter** — creates/edits own NOs only, views only own NOs, bound to ONE entity
- **Admin** — everything: user CRUD + all viewer/submitter capabilities

**Submitter extra profile fields:** email, entity_code, country
**Admin/Viewer profile fields:** name, email

---

## Completed

### 1. Auth (Backend + Frontend + DB)

**Backend** (`backend/`)
- [x] Project setup: TypeScript, Bun, package.json, tsconfig
- [x] Config: Zod-validated env vars, PG connection pool, query helpers
- [x] Database: `initializeSchema()` auto-creates tables on startup
- [x] Types: User, UserWithHash, request/response interfaces
- [x] Models: UserModel — all SQL queries (parametrized, no injection)
- [x] Middleware:
  - JWT auth (httpOnly + secure + sameSite cookies)
  - Refresh token rotation (SHA-256 hashed in DB)
  - Role-based access (requireAuth, requireAdmin, requireSubmitter)
  - Rate limiting (login: 10/15min per IP+username, API: 200/min)
  - Zod request validation
  - Global error handler + 404
- [x] Controllers:
  - Login, logout, getMe, changePassword, refreshAccessToken
  - Admin: listUsers, createUser (with submitter fields), updateUserRole, resetUserPassword, deleteUser
- [x] Routes: All /api/auth/* endpoints defined
- [x] Security: helmet, cors, trust proxy, bcrypt (12 rounds), JWT, password policy enforcement
- [x] Entry point: Express server with async startup (schema init → listen)

**Frontend** (`frontend/`)
- [x] Project setup: Vite, React 19, TypeScript, Tailwind CSS, Bun
- [x] Types: User, LoginRequest, MeResponse, ChangePasswordRequest, etc.
- [x] API client (axios): withCredentials, base interceptor for silent token refresh
- [x] Auth service: all auth API calls typed
- [x] Zustand auth store: user state, login/logout/changePassword/clearUser
- [x] Login page: form with show/hide password, error display, loading state
- [x] Change password modal: requirement checklist, confirmation match
- [x] ProtectedRoute: auth guard, admin guard, submitter guard, forced password change (non-closeable modal)
- [x] Router: /login (public), / and /dashboard (protected, role-based redirect)
- [x] Dashboard placeholder page

**Infrastructure**
- [x] docker-compose.yml: postgres, backend (bun), frontend (nginx)
- [x] Backend Dockerfile: bun image, dev mode with hot reload
- [x] Frontend Dockerfile: multi-stage (bun build → nginx serve)
- [x] nginx.conf: SPA fallback, API proxy, static caching, gzip
- [x] Git init
- [x] Root .gitignore

**Bugs Fixed**
- [x] Race condition: backend started before PG ready → added healthcheck + `service_healthy`
- [x] `trust proxy` not set → express-rate-limit threw on X-Forwarded-For
- [x] Infinite redirect loop: axios interceptor redirected to /login on 401 → now clears auth state silently
- [x] TypeScript error: Promise resolve type mismatch in failedQueue

### 2. Role System Update + NO Requests (Submitter Side)

**Role Changes**
- [x] Updated role type from `'admin' | 'user'` to `'admin' | 'viewer' | 'submitter'` across entire codebase
- [x] Updated users table: added `email`, `entity_code` (nullable), `country` (nullable) columns
- [x] Updated User model: create now accepts submitter-specific fields
- [x] Updated auth middleware: added `requireSubmitter` middleware
- [x] Updated auth controller: `createUser` supports submitter fields (email, entity_code, country)
- [x] Updated frontend types/services to match new role system

**NO Requests — DB**
- [x] `no_requests` table with: id, submitter_user_id (FK), submitter_name, reference_no, date_of_submission, status, date_of_approbation, title, activities, budget_demanded, documents (TEXT[]), comments, created_at, updated_at
- [x] Statuses: pending, under_review, approved, rejected, resubmission_required

**NO Requests — Backend**
- [x] NO types: NORequest, CreateNORequest, UpdateNORequest, PaginatedResponse
- [x] NO model: all CRUD SQL queries (create, findById, findBySubmitter, update, delete, count)
- [x] Upload middleware: multer config, files saved to `backend/uploads/no-documents/`
- [x] NO controller: create (with file upload), list (submitter's own, paginated), getById, update (with file upload), delete
- [x] NO routes: /api/no-requests/* with requireAuth + requireSubmitter
- [x] Static file serving: /api/uploads/* for uploaded documents

**NO Requests — Frontend (Submitter Side)**
- [x] NO types: NORequest, CreateNORequest, UpdateNORequest, PaginatedResponse
- [x] NO service: all NO API calls (list, create, update, delete, get)
- [x] NO store: Zustand store for NO list, pagination, filters, loading state
- [x] Submitter NOs page: table with status badges, pagination, action buttons
- [x] New/Edit NO form: all fields including file upload, validation, status-based edit restrictions
- [x] App routing: role-based redirect (submitter → /submitter/nos), submitter routes

---

## Remaining (Ordered)

### 3. App Layout (Frontend)
- [x] Sidebar navigation (collapsible on mobile) — unified `AppLayout` component, drawer + overlay on mobile, fixed on desktop
- [x] Top bar (breadcrumb/title, user badge, logout button) — desktop + mobile top bar with route-derived title, user badge (email + role chip), change-password button, logout
- [x] Main content area
- [x] Responsive design (mobile hamburger menu)
- [ ] Partner logos (OSS + Adaptation Fund) — need image assets

**Notes**
- Created unified `frontend/src/components/AppLayout.tsx` (single source of truth: sidebar + top bar + footer + voluntary change-password modal).
- Refactored `ViewerLayout`, `AdminLayout`, `SubmitterLayout` into thin wrappers passing `navItems` + `roleLabel` + `routeTitles`.
- Fixed inconsistency: Submitter previously had no sidebar (top-bar only); now consistent with Viewer/Admin.
- Fixed dead feature: change-password trigger now wired into top bar (was unreachable in `ProtectedRoute`).
- Title resolver uses longest-prefix match across `routeTitles` + `navItems`.
- Sticky footer via `min-h-screen` + `flex-col` + `mt-auto`.

### 4. Entities (Backend + Frontend + DB)
- [ ] DB: `entities` table + auto-init in `initializeSchema()`
- [ ] Backend: entity model, controller, routes (CRUD)
- [ ] Frontend: entities page (cards/list view)

### 5. NO Requests — Viewer Side
- [ ] Viewer can see all NOs from all entities and submitters
- [ ] Viewer can change NO status (with optional date_of_approbation)
- [ ] Filtering by entity, status, date range, submitter
- [ ] Sorting by any column

### 5. NO Requests — Viewer Side

**Viewer — Backend**
- [x] NO model: `findAll` (global, with filters/sort/pagination), `getStats`, `getFilterOptions`, `updateStatus`, `exportAll`
- [x] Viewer controller: `listAllNOs`, `getStats`, `getFilterOptions`, `viewerGetNO`, `updateNOStatus`, `exportNOs`
- [x] Viewer routes: `/api/no-requests/viewer/*` with `requireViewer` middleware
- [x] Status transition validation (pending→under_review/rejected, etc.)
- [x] CSV/JSON export with all filters applied, BOM for Excel

**Viewer — Frontend**
- [x] Viewer NO service: list, stats, filter options, status change, export URL builder
- [x] Viewer NO store: Zustand store with filters, pagination, status update
- [x] ViewerLayout: sidebar with navigation (Tableau de bord, Demandes NO, Export)
- [x] ViewerDashboardPage: KPI cards (total + per status) + 4 Recharts charts (donut by status, horizontal bar by entity, area by month, bar by budget)
- [x] ViewerNOsPage: full table with 6 filter types (search, status, entity, country, date range, sort), pagination, status change modal with transition validation
- [x] ViewerExportPage: filter form + CSV/JSON download buttons
- [x] App.tsx routes: /viewer, /viewer/nos, /viewer/export
- [x] DashboardPage: viewer redirect to /viewer
- [x] Added `recharts` to package.json

### 6. Dashboard (Frontend + Backend)
- [x] Backend: stats endpoints — `GET /api/no-requests/viewer/stats` (total, total_budget, by_status, by_entity, by_month)
- [x] Frontend: KPI cards + 4 Recharts charts (donut by status, horizontal bar by entity, area by month, bar by budget) on ViewerDashboardPage
- [x] DashboardPage: role-based redirect (viewer → /viewer dashboard, admin → /admin, submitter → /submitter/nos)

### 7. Statistics Page (Frontend + Backend)
- [x] Processing time by entity (AVG/MIN/MAX days to approve, approved-only)
- [x] Resubmission rates (% of NOs that ever hit resubmission_required, per entity)
- [x] Activity breakdown (top-15 keywords from free-text activities field, stopword-filtered)

**Backend**
- [x] New `no_request_status_history` table (audit trail: no_request_id, from_status, to_status, changed_by_user_id, comment, created_at) + indexes, auto-created in `initializeSchema()`
- [x] `NORequestModel.updateStatusWithHistory()` — transactional status update + history insert (replaces non-transactional `updateStatus` in viewer flow)
- [x] Viewer `updateNOStatus` controller now writes history rows (actor = `req.user.userId`)
- [x] `NORequestModel.getStatistics()` — 3 metric queries (date-diff arithmetic for processing time, history-table join for resubmission, word-frequency for activities)
- [x] `GET /api/no-requests/viewer/statistics` route (mounted before `/:id`)

**Frontend**
- [x] `Statistics` types + `viewerNOService.getStatistics()`
- [x] `ViewerStatisticsPage` at `/viewer/statistics` — 3 sections (horizontal bar charts via Recharts + detail table for processing time + color-coded rate legend)
- [x] Nav item "Statistiques" + route title in ViewerLayout
- [x] Route in App.tsx

### 8. Export (Backend)
- [x] CSV export with filters
- [x] JSON export

### 9. Admin Panel (Frontend)
- [x] User management UI (list, create, edit role, reset password, deactivate)
- [x] Permanent delete for inactive users (with NO request safety check)
- [x] Bug fix: change-password modal reappeared after successful change

### 10. File Upload Improvements
- [x] Download endpoint for uploaded files — auth'd `GET /api/no-requests/:id/documents/:filename` (ownership check for submitters, read access for viewers/admins, `Content-Disposition: attachment`, path-traversal guard, cross-NO access prevented)
- [x] Delete individual documents from a NO — `DELETE /api/no-requests/:id/documents/:filename` (submitter-only, own NO, editable-state check, removes from DB array + deletes file from disk)
- [x] Orphan cleanup: `deleteNORequest` now deletes the NO's files from disk before the DB row
- [x] Removed public static serving of `/api/uploads` (was unauthenticated + enumerable)
- [x] Frontend: per-document download + delete buttons in NORequestFormPage (confirm dialog, loading state, error display)

**Backend files**
- `middleware/upload.ts` — added `deleteFilesFromDisk()` helper (idempotent, logs non-ENOENT errors)
- `controllers/no-request.controller.ts` — `downloadDocument`, `deleteDocument` controllers; orphan cleanup in `deleteNORequest`; `safeFilenameFromParam` path-traversal guard
- `routes/no-request.documents.routes.ts` — new router (download = any auth role; delete = submitter only), mounted BEFORE the submitter router to avoid `/:id` capturing `/documents`
- `index.ts` — removed `express.static('/api/uploads')`, mounted document routes

**Frontend files**
- `services/no-request.service.ts` — `getDocumentDownloadURL()`, `deleteDocument()`
- `pages/NORequestFormPage.tsx` — replaced `/api/uploads/` links with auth'd download URLs; added per-doc delete button + confirm + loading state + error display

### 11. Data Migration
- [ ] Export SQLite data from original MVP
- [ ] Import into PostgreSQL (entities + no_requests)

### 12. Polish
- [ ] ~~Loading states / skeletons on all pages~~ — skipped (data loads in ms; skeletons would flash)
- [x] Error boundaries — top-level `<ErrorBoundary>` wraps the router in `App.tsx`; fallback UI with reload button + dev-only error details
- [ ] ~~Accessibility (ARIA, keyboard nav)~~ — skipped (not in scope); existing partial a11y in AppLayout/LoginPage kept as-is
- [ ] Favicon
- [ ] Production hardening (env vars, no dev secrets in compose)
- [ ] Auto-generate reference numbers per entity — blocked by #4
- [ ] Auto-fill submitter info from user profile — blocked (needs `full_name` column on users)

**Per-item status assessment:**

- **Loading states / skeletons:** Partial. Spinner exists on dashboard + statistics + login. NO list pages show skeleton-ish states. But not consistent across all pages, and no real skeleton components (just spinners). Needs: a reusable Skeleton component, apply to UserManagementPage, ViewerNOsPage table, form fetch states.
- **Error boundaries:** NOT done. Zero error boundary components in the app. A runtime error in any page crashes the whole app white-screen. Needs: a top-level `<ErrorBoundary>` wrapper in `App.tsx` + a fallback UI.
- **Accessibility (ARIA, keyboard nav):** Partial. AppLayout has `aria-label`/`aria-current` on nav + buttons. But: no skip-to-content link, no focus-trap on modals (ChangePasswordModal), no visible focus rings on custom buttons (relies on browser default), color contrast unverified, form inputs lack `id`/`aria-describedby` for screen readers.
- **Favicon:** NOT done. `frontend/public/` has no favicon file (only the default Vite `vite.svg`). `index.html` likely references a non-existent favicon.
- **Production hardening:** NOT done. `docker-compose.yml` has hardcoded dev secrets: `POSTGRES_PASSWORD: ricowas_dev_2024`, `JWT_SECRET: ricowas-jwt-access-secret-do-not-use-in-production-32ch`, `JWT_REFRESH_SECRET: ...`. Should come from `.env` file / env vars.
- **Auto-generate reference numbers per entity:** NOT done. Currently `reference_no` is a free-text required field in the form (submitter types it manually). The schema has no entity table yet (#4 not done), so this can't be fully implemented until entities exist. Could do a partial version (timestamp-based) but the real intent is per-entity sequential numbering (e.g. `OSS-001`, `OSS-002`).
- **Auto-fill submitter info from user profile:** NOT done. The NO form's `submitter_name` field is empty on create — submitter must type it every time. The user profile has email (and for submitters, entity_code + country), but NO `submitter_name` field exists on the user. Needs: either add a `full_name` column to users, or derive from email.

### 13. AI/RAG System (Backend)

**Dependencies added**
- `@huggingface/transformers` — local embedding model (ONNX runtime)
- `pdf-parse` — PDF text extraction (class-based API: `PDFParse({ data: buf })`)
- `mammoth` — Word (.docx) text extraction
- `openai` — OpenAI-compatible client for OpenRouter LLM calls
- `@types/pdf-parse` — dev type definitions

**Config** (`src/config/env.ts`)
- Added: `OPENROUTER_API_KEY`, `LLM_MODEL` (default: `google/gemini-2.0-flash-001`), `EMBEDDING_MODEL` (default: `Xenova/paraphrase-multilingual-MiniLM-L12-v2`)

**Database** (`src/config/database.ts`)
- Added `CREATE EXTENSION IF NOT EXISTS vector` (pgvector)
- Added `document_embeddings` table: `id`, `no_request_id` (FK → no_requests), `document_path`, `chunk_index`, `content`, `embedding vector(384)`, `created_at`
- Added indexes: `idx_doc_embeddings_no_request` (B-tree on no_request_id), `idx_doc_embeddings_vector` (IVFFlat on embedding, cosine ops, 100 lists)

**Utilities**
- `src/utils/document-extractor.ts` — `extractText(filePath)` handles `.pdf` (via `PDFParse` class) and `.docx` (via `mammoth.extractRawText`), returns empty string for other types or on error
- `src/utils/chunker.ts` — `chunkText(text, { maxChunkSize, overlap })` splits on paragraph → sentence → word boundaries with overlap, filters chunks < 50 chars, returns `{ text, index }[]`

**Services**
- `src/workers/embedding.worker.ts` — Worker thread that loads the HuggingFace embedding model once, listens for `{ type: 'embed', chunks }` messages, returns `{ type: 'result', embeddings }` via `parentPort`
- `src/services/embedding.service.ts` — Singleton worker manager. Exports `embedChunks(chunks)` (sends to worker, returns `number[][]`) and `isReady()`
- `src/services/llm.service.ts` — OpenRouter LLM client via `openai` npm package. Exports `askLLM(systemPrompt, userMessage)`
- `src/services/rag.service.ts` — RAG orchestrator:
  - `indexNORequestDocuments(noRequestId)` — extracts text from all NO docs, chunks, embeds, inserts into `document_embeddings`
  - `deleteNORequestEmbeddings(noRequestId)` — deletes all embeddings for an NO
  - `askAboutNO(noRequestId, question)` — embeds question, cosine similarity search (top 5), builds context, calls LLM, returns `{ answer, sources }`
  - `getEmbeddingStatus(noRequestId)` — returns `{ indexed, chunkCount }`

**Controller & Routes**
- `src/controllers/ai.controller.ts` — `askQuestion` (POST, validates `{ question }` via zod) and `getStatus` (GET)
- `src/routes/ai.routes.ts` — `POST /:noId/ask`, `GET /:noId/status`, both behind `requireAuth`
- Mounted in `src/index.ts` as `/api/ai`

**NO Request Controller Integration** (`src/controllers/no-request.controller.ts`)
- `createNORequest` — triggers `indexNORequestDocuments()` fire-and-forget after 201 response
- `updateNORequest` — triggers `indexNORequestDocuments()` fire-and-forget after JSON response
- `deleteNORequest` — triggers `deleteNORequestEmbeddings()` fire-and-forget after DB delete, before response
- `deleteDocument` — triggers `indexNORequestDocuments()` fire-and-forget after removing doc from DB

**Design Notes**
- Embedding vector inserted as `'[' + embedding.join(',') + ']'` string cast to `::vector`
- Similarity search uses `<=>` (cosine distance) with `$1::vector` parameter casting
- Worker thread uses singleton pattern — only one worker ever created
- French-language system prompt for the LLM assistant
- All RAG operations are fire-and-forget (don't block HTTP responses)
---
Task ID: 6
Agent: main
Task: Frontend AI chat modal, IA button, docker-compose + Dockerfile updates

Work Log:
- Created `frontend/src/services/ai.service.ts` — ask + getStatus API calls
- Created `frontend/src/components/AIChatModal.tsx` — full chat modal with:
  - Embedding status badge (green = indexed, amber = indexing)
  - Chat message bubbles (user right, assistant left)
  - Loading animation (bouncing dots)
  - Auto-scroll, auto-focus input
- Updated `frontend/src/pages/viewer/ViewerNOsPage.tsx` — added violet sparkle IA button per row, Fragment wrapper, AIChatModal render
- Updated `docker-compose.yml` — postgres image → `pgvector/pgvector:pg16`, added OPENROUTER_API_KEY, LLM_MODEL, EMBEDDING_MODEL env vars
- Created `backend/scripts/download-model.ts` — pre-download script for embedding model cache
- Updated `backend/Dockerfile` — added `bun run scripts/download-model.ts` step for model pre-download
- Cleaned node_modules (1.6M total project size)

Stage Summary:
- Complete AI RAG feature: backend services + frontend UI + infra config
- Viewer can click IA button on any NO row to open AI chat modal
- Documents auto-indexed on upload/update, deleted on NO/doc delete
- pgvector for vector storage, transformers.js for local embeddings, OpenRouter for LLM
