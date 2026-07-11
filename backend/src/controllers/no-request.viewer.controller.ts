import type { Request, Response, NextFunction } from 'express';
import { NORequestModel } from '../models/no-request.model.js';
import type { NOStatus } from '../types/no-request.js';

// ─── Validation ──────────────────────────────────────────────────────────────

const VALID_STATUSES = new Set<string>(['pending', 'under_review', 'approved', 'rejected', 'resubmission_required']);

const VALID_STATUS_TRANSITIONS: Record<string, Set<string>> = {
  pending: new Set(['under_review', 'rejected']),
  under_review: new Set(['approved', 'rejected', 'resubmission_required']),
  resubmission_required: new Set(['under_review', 'rejected']),
};

const STATUS_LABELS: Record<NOStatus, string> = {
  pending: 'En attente',
  under_review: "En cours d'examen",
  approved: 'Approuvé',
  rejected: 'Rejeté',
  resubmission_required: 'À resoumettre',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parsePagination(query: Record<string, unknown>): { page: number; limit: number } {
  let page = parseInt(query.page as string, 10);
  let limit = parseInt(query.limit as string, 10);

  if (isNaN(page) || page < 1) page = 1;
  if (isNaN(limit) || limit < 1) limit = 20;
  if (limit > 100) limit = 100;

  return { page, limit };
}

function parseExportFilters(query: Record<string, unknown>) {
  const status = query.status as string | undefined;
  const entityCode = query.entity_code as string | undefined;
  const country = query.country as string | undefined;
  const dateFrom = query.date_from as string | undefined;
  const dateTo = query.date_to as string | undefined;
  const search = query.search as string | undefined;

  return {
    status: status && VALID_STATUSES.has(status) ? (status as NOStatus) : undefined,
    entityCode: entityCode || undefined,
    country: country || undefined,
    dateFrom: /^\d{4}-\d{2}-\d{2}$/.test(dateFrom || '') ? dateFrom : undefined,
    dateTo: /^\d{4}-\d{2}-\d{2}$/.test(dateTo || '') ? dateTo : undefined,
    search: search?.trim() || undefined,
  };
}

// ─── Controllers ─────────────────────────────────────────────────────────────

/** GET /api/no-requests/viewer — list all NOs with filters/sort/pagination */
export async function listAllNOs(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit } = parsePagination(req.query as Record<string, unknown>);
    const filters = parseExportFilters(req.query as Record<string, unknown>);
    const sort = req.query.sort as string | undefined;
    const sortDir = (req.query.sort_dir as string) === 'asc' ? 'asc' as const : 'desc' as const;

    const { data, total } = await NORequestModel.findAll({
      page,
      limit,
      ...filters,
      sort,
      sortDir,
    });

    res.json({
      data,
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
}

/** GET /api/no-requests/viewer/stats — dashboard statistics */
export async function getStats(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const stats = await NORequestModel.getStats();

    // Build a status count map
    const statusCounts: Record<string, number> = {};
    for (const row of stats.byStatus) {
      statusCounts[row.status] = parseInt(row.count, 10);
    }

    res.json({
      total: Object.values(statusCounts).reduce((a, b) => a + b, 0),
      total_budget: parseFloat(stats.totalBudget ?? '0'),
      by_status: statusCounts,
      by_entity: stats.byEntity.map((e) => ({
        entity_code: e.entity_code || 'Non assigné',
        count: parseInt(e.count, 10),
        total_budget: parseFloat(e.total_budget ?? '0'),
      })),
      by_month: stats.byMonth.map((m) => ({
        month: m.month,
        count: parseInt(m.count, 10),
      })),
    });
  } catch (err) {
    next(err);
  }
}

/** GET /api/no-requests/viewer/filters — entity codes & countries for dropdowns */
export async function getFilterOptions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const options = await NORequestModel.getFilterOptions();
    res.json(options);
  } catch (err) {
    next(err);
  }
}

/** GET /api/no-requests/viewer/:id — get single NO (no ownership check) */
export async function viewerGetNO(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: 'ID invalide' });
      return;
    }

    const noRequest = await NORequestModel.findById(id);
    if (!noRequest) {
      res.status(404).json({ error: 'Demande non trouvée' });
      return;
    }

    res.json(noRequest);
  } catch (err) {
    next(err);
  }
}

/** PUT /api/no-requests/viewer/:id/status — change NO status */
export async function updateNOStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: 'ID invalide' });
      return;
    }

    const { status, date_of_approbation, comment } = req.body;

    if (!status || !VALID_STATUSES.has(status)) {
      res.status(400).json({ error: 'Statut invalide' });
      return;
    }

    const existing = await NORequestModel.findById(id);
    if (!existing) {
      res.status(404).json({ error: 'Demande non trouvée' });
      return;
    }

    // Validate status transition
    const allowed = VALID_STATUS_TRANSITIONS[existing.status];
    if (!allowed || !allowed.has(status)) {
      res.status(400).json({
        error: `Transition invalide : "${STATUS_LABELS[existing.status as NOStatus]}" → "${STATUS_LABELS[status as NOStatus]}"`,
      });
      return;
    }

    // When approving, date_of_approbation is required
    if (status === 'approved') {
      if (!date_of_approbation || !/^\d{4}-\d{2}-\d{2}$/.test(date_of_approbation)) {
        res.status(400).json({ error: 'La date d\'approbation est requise (format YYYY-MM-DD)' });
        return;
      }
    }

    const updated = await NORequestModel.updateStatusWithHistory(
      id,
      existing.status as NOStatus,
      status as NOStatus,
      req.user!.userId,
      status === 'approved' ? date_of_approbation : (date_of_approbation === '' ? null : date_of_approbation),
      comment !== undefined ? (comment === '' ? null : comment) : undefined,
    );

    res.json(updated);
  } catch (err) {
    next(err);
  }
}

/** GET /api/no-requests/viewer/statistics — process/efficiency metrics */
export async function getStatistics(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const stats = await NORequestModel.getStatistics();
    res.json(stats);
  } catch (err) {
    next(err);
  }
}

/** GET /api/no-requests/viewer/export — export NOs as CSV or JSON */
export async function exportNOs(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const format = (req.query.format as string) === 'json' ? 'json' : 'csv';
    const filters = parseExportFilters(req.query as Record<string, unknown>);

    const data = await NORequestModel.exportAll(filters);

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="no-requests.json"');
      res.json(data);
      return;
    }

    // CSV format
    const header = [
      'ID', 'Référence NO', 'Soumetteur', 'Date de soumission', 'Statut',
      'Date d\'approbation', 'Titre', 'Activités', 'Budget demandé', 'Commentaires',
    ];
    const rows = data.map((nr) => [
      nr.id,
      nr.reference_no,
      nr.submitter_name,
      nr.date_of_submission,
      STATUS_LABELS[nr.status as NOStatus] || nr.status,
      nr.date_of_approbation || '',
      `"${(nr.title || '').replace(/"/g, '""')}"`,
      `"${(nr.activities || '').replace(/"/g, '""')}"`,
      nr.budget_demanded ?? '',
      `"${(nr.comments || '').replace(/"/g, '""')}"`,
    ]);

    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="no-requests.csv"');
    res.send('\uFEFF' + csv); // BOM for Excel UTF-8
  } catch (err) {
    next(err);
  }
}