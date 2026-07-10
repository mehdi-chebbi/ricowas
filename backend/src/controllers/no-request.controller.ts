import { z } from 'zod';
import type { Request, Response, NextFunction } from 'express';
import { NORequestModel } from '../models/no-request.model.js';
import { getRelativeFilePath } from '../middleware/upload.js';
import type { NOStatus } from '../types/no-request.js';

// ─── Validation Schemas ──────────────────────────────────────────────────────

export const createNOSchema = z.object({
  submitter_name: z
    .string()
    .min(1, 'Le nom du soumetteur est requis')
    .max(200)
    .transform((s) => s.trim()),
  reference_no: z
    .string()
    .min(1, 'La référence NO est requise')
    .max(100)
    .transform((s) => s.trim()),
  date_of_submission: z
    .string()
    .min(1, 'La date de soumission est requise')
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format de date invalide (YYYY-MM-DD requis)'),
  title: z
    .string()
    .min(1, 'Le titre est requis')
    .max(500)
    .transform((s) => s.trim()),
  activities: z
    .string()
    .max(5000)
    .transform((s) => s.trim())
    .optional()
    .or(z.literal('')),
  budget_demanded: z.coerce
    .number({ invalid_type_error: 'Le budget doit être un nombre' })
    .nonnegative('Le budget doit être positif ou zéro')
    .max(99_999_999_999, 'Le budget est trop élevé')
    .optional(),
  comments: z
    .string()
    .max(5000)
    .transform((s) => s.trim())
    .optional()
    .or(z.literal('')),
});

export const updateNOSchema = z.object({
  submitter_name: z
    .string()
    .min(1, 'Le nom du soumetteur est requis')
    .max(200)
    .transform((s) => s.trim())
    .optional(),
  reference_no: z
    .string()
    .min(1, 'La référence NO est requise')
    .max(100)
    .transform((s) => s.trim())
    .optional(),
  date_of_submission: z
    .string()
    .min(1, 'La date de soumission est requise')
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format de date invalide (YYYY-MM-DD requis)')
    .optional(),
  title: z
    .string()
    .min(1, 'Le titre est requis')
    .max(500)
    .transform((s) => s.trim())
    .optional(),
  activities: z
    .string()
    .max(5000)
    .transform((s) => s.trim())
    .optional()
    .or(z.literal('')),
  budget_demanded: z.coerce
    .number({ invalid_type_error: 'Le budget doit être un nombre' })
    .nonnegative('Le budget doit être positif ou zéro')
    .max(99_999_999_999, 'Le budget est trop élevé')
    .optional(),
  comments: z
    .string()
    .max(5000)
    .transform((s) => s.trim())
    .optional()
    .or(z.literal('')),
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

const VALID_STATUSES = new Set<string>(['pending', 'under_review', 'approved', 'rejected', 'resubmission_required']);

/** Statuses in which a submitter is allowed to edit. */
const EDITABLE_STATUSES = new Set<string>(['pending', 'resubmission_required']);

/** Status labels in French. */
export const STATUS_LABELS: Record<NOStatus, string> = {
  pending: 'En attente',
  under_review: 'En cours d\'examen',
  approved: 'Approuvé',
  rejected: 'Rejeté',
  resubmission_required: 'À resoumettre',
};

function parsePagination(query: Record<string, unknown>): { page: number; limit: number } {
  let page = parseInt(query.page as string, 10);
  let limit = parseInt(query.limit as string, 10);

  if (isNaN(page) || page < 1) page = 1;
  if (isNaN(limit) || limit < 1) limit = 10;
  if (limit > 100) limit = 100;

  return { page, limit };
}

// ─── Controllers ─────────────────────────────────────────────────────────────

export async function listNORequests(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Non authentifié' });
      return;
    }

    const { page, limit } = parsePagination(req.query as Record<string, unknown>);
    const statusFilter = req.query.status as string | undefined;

    let status: NOStatus | undefined;
    if (statusFilter && VALID_STATUSES.has(statusFilter)) {
      status = statusFilter as NOStatus;
    } else if (statusFilter) {
      res.status(400).json({ error: 'Statut invalide' });
      return;
    }

    const { data, total } = await NORequestModel.findBySubmitter(
      req.user.userId,
      page,
      limit,
      status,
    );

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

export async function getNORequest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Non authentifié' });
      return;
    }

    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: 'ID invalide' });
      return;
    }

    const noRequest = await NORequestModel.findByIdAndUser(id, req.user.userId);
    if (!noRequest) {
      res.status(404).json({ error: 'Demande non trouvée' });
      return;
    }

    res.json(noRequest);
  } catch (err) {
    next(err);
  }
}

export async function createNORequest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Non authentifié' });
      return;
    }

    const { submitter_name, reference_no, date_of_submission, title, activities, budget_demanded, comments } = req.body;

    // Check reference uniqueness
    const refExists = await NORequestModel.referenceExists(reference_no);
    if (refExists) {
      res.status(409).json({ error: 'Cette référence NO existe déjà' });
      return;
    }

    // Process uploaded files
    const files = req.files as Express.Multer.File[] | undefined;
    const documentPaths = files
      ? files.map((f) => getRelativeFilePath(f.filename))
      : [];

    const noRequest = await NORequestModel.create(
      req.user.userId,
      submitter_name,
      reference_no,
      date_of_submission,
      title,
      activities || null,
      budget_demanded ?? null,
      documentPaths,
      comments || null,
    );

    res.status(201).json(noRequest);
  } catch (err) {
    next(err);
  }
}

export async function updateNORequest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Non authentifié' });
      return;
    }

    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: 'ID invalide' });
      return;
    }

    // Check ownership
    const existing = await NORequestModel.findByIdAndUser(id, req.user.userId);
    if (!existing) {
      res.status(404).json({ error: 'Demande non trouvée' });
      return;
    }

    // Check editability
    if (!EDITABLE_STATUSES.has(existing.status)) {
      res.status(403).json({
        error: `Impossible de modifier une demande avec le statut "${STATUS_LABELS[existing.status as NOStatus] || existing.status}"`,
      });
      return;
    }

    const { submitter_name, reference_no, date_of_submission, title, activities, budget_demanded, comments } = req.body;

    // Check reference uniqueness (exclude current)
    if (reference_no && reference_no !== existing.reference_no) {
      const refExists = await NORequestModel.referenceExists(reference_no, id);
      if (refExists) {
        res.status(409).json({ error: 'Cette référence NO existe déjà' });
        return;
      }
    }

    // Update text fields
    const updated = await NORequestModel.update(
      id,
      submitter_name,
      reference_no,
      date_of_submission,
      title,
      activities !== undefined ? (activities === '' ? null : activities) : undefined,
      budget_demanded !== undefined ? budget_demanded : undefined,
      comments !== undefined ? (comments === '' ? null : comments) : undefined,
    );

    // Process newly uploaded files (append to existing)
    const files = req.files as Express.Multer.File[] | undefined;
    if (files && files.length > 0) {
      const newPaths = files.map((f) => getRelativeFilePath(f.filename));
      await NORequestModel.addDocuments(id, newPaths);
    }

    // Fetch the final state (with updated documents)
    const final = await NORequestModel.findById(id);
    res.json(final);
  } catch (err) {
    next(err);
  }
}

export async function deleteNORequest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Non authentifié' });
      return;
    }

    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: 'ID invalide' });
      return;
    }

    // Check ownership
    const existing = await NORequestModel.findByIdAndUser(id, req.user.userId);
    if (!existing) {
      res.status(404).json({ error: 'Demande non trouvée' });
      return;
    }

    // Only allow deleting in editable states
    if (!EDITABLE_STATUSES.has(existing.status)) {
      res.status(403).json({
        error: `Impossible de supprimer une demande avec le statut "${STATUS_LABELS[existing.status as NOStatus] || existing.status}"`,
      });
      return;
    }

    await NORequestModel.delete(id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function getStatusCounts(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Non authentifié' });
      return;
    }

    const counts = await NORequestModel.countByStatusForUser(req.user.userId);
    const result: Record<string, number> = {};
    for (const row of counts) {
      result[row.status] = parseInt(row.count, 10);
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
}