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
- [ ] Sidebar navigation (collapsible on mobile)
- [ ] Top bar (breadcrumb/title, user badge, logout button)
- [ ] Main content area
- [ ] Responsive design (mobile hamburger menu)
- [ ] Partner logos (OSS + Adaptation Fund) — need image assets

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
- [ ] Backend: stats endpoints (summary, by status, by entity, timeline, etc.)
- [ ] Frontend: KPI cards, charts (Chart.js or Recharts), recent requests table

### 7. Statistics Page (Frontend + Backend)
- [ ] Processing time by entity
- [ ] Resubmission rates
- [ ] Activity breakdown

### 8. Export (Backend)
- [x] CSV export with filters
- [x] JSON export

### 9. Admin Panel (Frontend)
- [x] User management UI (list, create, edit role, reset password, deactivate)
- [x] Permanent delete for inactive users (with NO request safety check)
- [x] Bug fix: change-password modal reappeared after successful change

### 10. File Upload Improvements
- [ ] Download endpoint for uploaded files
- [ ] Delete individual documents from a NO

### 11. Data Migration
- [ ] Export SQLite data from original MVP
- [ ] Import into PostgreSQL (entities + no_requests)

### 12. Polish
- [ ] Loading states / skeletons on all pages
- [ ] Error boundaries
- [ ] Accessibility (ARIA, keyboard nav)
- [ ] Favicon
- [ ] Production hardening (env vars, no dev secrets in compose)
- [ ] Auto-generate reference numbers per entity
- [ ] Auto-fill submitter info from user profile