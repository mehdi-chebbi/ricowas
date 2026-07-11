import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Ensure upload directory exists
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'no-documents');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    // Unique filename: timestamp + original name (sanitized)
    const timestamp = Date.now();
    const sanitized = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${timestamp}-${sanitized}`);
  },
});

// Allow common document types
const ALLOWED_MIMETYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/zip',
  'application/x-rar-compressed',
]);

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB per file

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 10, // max 10 files per request
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIMETYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Type de fichier non autorisé: ${file.mimetype}. Types acceptés: PDF, Word, Excel, CSV, images, ZIP.`));
    }
  },
});

/**
 * Get the relative path for a stored file (for DB storage).
 */
export function getRelativeFilePath(filename: string): string {
  return `no-documents/${filename}`;
}

/**
 * Get the full absolute path for a stored file.
 */
export function getAbsoluteFilePath(relativePath: string): string {
  return path.resolve(process.cwd(), 'uploads', relativePath);
}

/**
 * Delete one or more files from disk by their relative paths.
 * Missing files are silently ignored (idempotent). Returns the count of files
 * actually removed (best-effort, for logging only).
 */
export function deleteFilesFromDisk(relativePaths: string[]): number {
  let removed = 0;
  for (const rel of relativePaths) {
    const abs = getAbsoluteFilePath(rel);
    try {
      fs.unlinkSync(abs);
      removed++;
    } catch (err) {
      // File already gone, or permission issue — log and continue.
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error(`Failed to delete file ${abs}:`, err);
      }
    }
  }
  return removed;
}