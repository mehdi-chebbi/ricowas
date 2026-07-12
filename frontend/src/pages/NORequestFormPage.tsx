import { type FC, type FormEvent, useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { noRequestService } from '../services/no-request.service';
import { EDITABLE_STATUSES } from '../types/no-request';
import type { NOStatus } from '../types/no-request';
import SubmitterLayout from '../components/SubmitterLayout';
import { useAuthStore } from '../store/auth.store';
import type { ApiError } from '../types/auth';

interface FormErrors {
  [key: string]: string;
}

const NORequestFormPage: FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = !!id;

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auth
  const userName = useAuthStore((s) => s.user?.name || '');

  // Form state
  const [submitterName, setSubmitterName] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [dateOfSubmission, setDateOfSubmission] = useState(() => new Date().toISOString().split('T')[0]);
  const [title, setTitle] = useState('');
  const [activities, setActivities] = useState('');
  const [budgetDemanded, setBudgetDemanded] = useState('');
  const [comments, setComments] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [existingDocuments, setExistingDocuments] = useState<string[]>([]);

  // UI state
  const [errors, setErrors] = useState<FormErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(isEditMode);
  const [serverError, setServerError] = useState('');
  const [deletingDoc, setDeletingDoc] = useState<string | null>(null);
  const [docError, setDocError] = useState('');

  // Auto-fill submitter name from auth (new mode only — edit mode loads from DB)
  useEffect(() => {
    if (!isEditMode && userName) {
      setSubmitterName(userName);
    }
  }, [isEditMode, userName]);

  // Fetch existing data in edit mode
  useEffect(() => {
    if (!isEditMode) return;

    async function fetchNO() {
      try {
        const noRequest = await noRequestService.getById(parseInt(id!, 10));

        // Check if editable
        if (!EDITABLE_STATUSES.includes(noRequest.status as NOStatus)) {
          navigate('/submitter/nos', { replace: true });
          return;
        }

        setSubmitterName(noRequest.submitter_name);
        setReferenceNo(noRequest.reference_no);
        setDateOfSubmission(noRequest.date_of_submission);
        setTitle(noRequest.title);
        setActivities(noRequest.activities || '');
        setBudgetDemanded(noRequest.budget_demanded !== null ? String(noRequest.budget_demanded) : '');
        setComments(noRequest.comments || '');
        setExistingDocuments(noRequest.documents || []);
      } catch {
        navigate('/submitter/nos', { replace: true });
      } finally {
        setIsFetching(false);
      }
    }

    fetchNO();
  }, [id, isEditMode, navigate]);

  // Delete a single existing document (edit mode only).
  const handleDeleteDocument = async (relativePath: string) => {
    if (!id) return;
    const noId = parseInt(id, 10);
    if (isNaN(noId)) return;

    const filename = relativePath.split('/').pop() ?? relativePath;
    const confirmed = window.confirm(`Supprimer le document "${filename.replace(/^\d+-/, '')}" ?`);
    if (!confirmed) return;

    setDeletingDoc(relativePath);
    setDocError('');
    try {
      const updated = await noRequestService.deleteDocument(noId, relativePath);
      setExistingDocuments(updated.documents || []);
    } catch (err) {
      const apiErr = (err as { response?: { data?: ApiError } })?.response?.data;
      setDocError(apiErr?.error || 'Erreur lors de la suppression du document.');
    } finally {
      setDeletingDoc(null);
    }
  };

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!submitterName.trim()) newErrors.submitter_name = 'Le nom du soumetteur est requis';
    if (!referenceNo.trim()) newErrors.reference_no = 'La référence NO est requise';
    if (!dateOfSubmission) {
      newErrors.date_of_submission = 'La date de soumission est requise';
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfSubmission)) {
      newErrors.date_of_submission = 'Format invalide (YYYY-MM-DD)';
    }
    if (!title.trim()) newErrors.title = 'Le titre est requis';
    if (budgetDemanded && isNaN(Number(budgetDemanded))) {
      newErrors.budget_demanded = 'Le budget doit être un nombre valide';
    } else if (Number(budgetDemanded) < 0) {
      newErrors.budget_demanded = 'Le budget ne peut pas être négatif';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');

    if (!validate()) return;

    const formData = new FormData();
    formData.append('submitter_name', submitterName.trim());
    formData.append('reference_no', referenceNo.trim());
    formData.append('date_of_submission', dateOfSubmission);
    formData.append('title', title.trim());

    if (activities.trim()) formData.append('activities', activities.trim());
    if (budgetDemanded) formData.append('budget_demanded', budgetDemanded);
    if (comments.trim()) formData.append('comments', comments.trim());

    // Append new files
    files.forEach((file) => {
      formData.append('documents', file);
    });

    setIsLoading(true);
    try {
      if (isEditMode) {
        await noRequestService.update(parseInt(id!, 10), formData);
      } else {
        await noRequestService.create(formData);
      }
      navigate('/submitter/nos');
    } catch (err) {
      const apiErr = (err as { response?: { data?: ApiError } })?.response?.data;
      setServerError(apiErr?.error || "Une erreur est survenue lors de l'enregistrement");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setFiles((prev) => [...prev, ...newFiles]);
    }
    // Reset input so the same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  };

  if (isFetching) {
    return (
      <SubmitterLayout>
        <div className="max-w-3xl mx-auto flex items-center justify-center py-20">
          <svg className="animate-spin h-8 w-8 text-brand-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
        </div>
      </SubmitterLayout>
    );
  }

  return (
    <SubmitterLayout>
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/submitter/nos')}
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 transition-colors mb-3"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
            Retour aux demandes
          </button>
          <h1 className="text-xl font-bold text-slate-800">
            {isEditMode ? 'Modifier la demande' : 'Nouvelle demande de Non-Objection'}
          </h1>
          {isEditMode && (
            <p className="text-xs text-slate-400 mt-1">
              Référence : {referenceNo}
            </p>
          )}
        </div>

        {serverError && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600 mb-5">
            {serverError}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          {/* Row: Submitter Name + Reference */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                Nom du soumetteur <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={submitterName}
                readOnly
                placeholder="Nom complet"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-500 cursor-not-allowed"
              />
              {errors.submitter_name && <p className="text-[11px] text-red-500 mt-1">{errors.submitter_name}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                Référence NO <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="Ex: NO-2025-001"
                className={`w-full px-4 py-2.5 rounded-xl border text-sm text-slate-800 font-mono outline-none transition-all focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300 ${
                  errors.reference_no ? 'border-red-300 focus:border-red-500 bg-red-50/30' : 'border-slate-200 bg-slate-50 focus:border-brand-500 focus:bg-white'
                }`}
              />
              {errors.reference_no && <p className="text-[11px] text-red-500 mt-1">{errors.reference_no}</p>}
            </div>
          </div>

          {/* Date of submission */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              Date de soumission <span className="text-red-400">*</span>
            </label>
            <input
              type="date"
              value={dateOfSubmission}
              onChange={(e) => setDateOfSubmission(e.target.value)}
              max={new Date().toISOString().split('T')[0]}
              className={`w-full sm:w-64 px-4 py-2.5 rounded-xl border text-sm text-slate-800 outline-none transition-all focus:ring-3 focus:ring-brand-500/10 ${
                errors.date_of_submission ? 'border-red-300 focus:border-red-500 bg-red-50/30' : 'border-slate-200 bg-slate-50 focus:border-brand-500 focus:bg-white'
              }`}
            />
            {errors.date_of_submission && <p className="text-[11px] text-red-500 mt-1">{errors.date_of_submission}</p>}
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              Titre <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Titre de la demande"
              className={`w-full px-4 py-2.5 rounded-xl border text-sm text-slate-800 outline-none transition-all focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300 ${
                errors.title ? 'border-red-300 focus:border-red-500 bg-red-50/30' : 'border-slate-200 bg-slate-50 focus:border-brand-500 focus:bg-white'
              }`}
            />
            {errors.title && <p className="text-[11px] text-red-500 mt-1">{errors.title}</p>}
          </div>

          {/* Activities */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              Activités
            </label>
            <textarea
              value={activities}
              onChange={(e) => setActivities(e.target.value)}
              placeholder="Description des activités..."
              rows={3}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-800 outline-none transition-all focus:border-brand-500 focus:bg-white focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300 resize-none"
            />
          </div>

          {/* Budget */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              Budget demandé (USD)
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
              <input
                type="text"
                inputMode="decimal"
                value={budgetDemanded}
                onChange={(e) => setBudgetDemanded(e.target.value)}
                placeholder="0.00"
                className={`w-full sm:w-64 pl-8 pr-4 py-2.5 rounded-xl border text-sm text-slate-800 font-mono outline-none transition-all focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300 ${
                  errors.budget_demanded ? 'border-red-300 focus:border-red-500 bg-red-50/30' : 'border-slate-200 bg-slate-50 focus:border-brand-500 focus:bg-white'
                }`}
              />
            </div>
            {errors.budget_demanded && <p className="text-[11px] text-red-500 mt-1">{errors.budget_demanded}</p>}
          </div>

          {/* Documents */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              Documents
            </label>

            {/* Existing documents (edit mode) */}
            {existingDocuments.length > 0 && (
              <div className="mb-3">
                <p className="text-[11px] text-slate-400 mb-1.5">Documents existants :</p>
                {docError && (
                  <p className="text-[11px] text-red-500 mb-1.5">{docError}</p>
                )}
                <div className="space-y-1.5">
                  {existingDocuments.map((doc, idx) => {
                    const filename = doc.split('/').pop() ?? doc;
                    const displayName = filename.replace(/^\d+-/, '');
                    const isDeleting = deletingDoc === doc;
                    return (
                      <div key={idx} className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-lg border border-slate-100">
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                        </svg>
                        <span className="text-xs text-slate-600 truncate flex-1" title={displayName}>{displayName}</span>
                        {/* Download (auth'd endpoint — cookie sent automatically) */}
                        <a
                          href={isEditMode ? noRequestService.getDocumentDownloadURL(parseInt(id!, 10), doc) : '#'}
                          className="text-[10px] text-brand-600 hover:text-brand-700 shrink-0"
                          aria-label={`Télécharger ${displayName}`}
                        >
                          Télécharger
                        </a>
                        {/* Delete (only in editable states) */}
                        <button
                          type="button"
                          onClick={() => handleDeleteDocument(doc)}
                          disabled={isDeleting}
                          className="text-[10px] text-red-500 hover:text-red-700 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                          aria-label={`Supprimer ${displayName}`}
                          title="Supprimer ce document"
                        >
                          {isDeleting ? '...' : 'Supprimer'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* New files to upload */}
            {files.length > 0 && (
              <div className="mb-3 space-y-1.5">
                {files.map((file, idx) => (
                  <div key={`${file.name}-${idx}`} className="flex items-center gap-2 px-3 py-2 bg-brand-50 rounded-lg border border-brand-100">
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-brand-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                    </svg>
                    <span className="text-xs text-brand-700 truncate flex-1">{file.name}</span>
                    <span className="text-[10px] text-brand-500 shrink-0">{formatFileSize(file.size)}</span>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="text-brand-400 hover:text-red-500 transition-colors shrink-0"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Upload button */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFileChange}
              accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.gif,.webp,.zip,.rar"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 border border-dashed border-slate-300 rounded-xl hover:border-brand-400 hover:text-brand-600 hover:bg-brand-50/50 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" />
              </svg>
              Ajouter des fichiers
            </button>
            <p className="text-[10px] text-slate-400 mt-1.5">
              PDF, Word, Excel, CSV, images, ZIP — max 10 Mo par fichier, 10 fichiers max
            </p>
          </div>

          {/* Comments */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              Commentaires
            </label>
            <textarea
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Commentaires ou notes supplémentaires..."
              rows={3}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-800 outline-none transition-all focus:border-brand-500 focus:bg-white focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300 resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => navigate('/submitter/nos')}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white text-sm font-medium rounded-xl transition-colors disabled:cursor-not-allowed shadow-sm"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Enregistrement...
                </>
              ) : isEditMode ? (
                'Mettre à jour'
              ) : (
                'Soumettre la demande'
              )}
            </button>
          </div>
        </form>
      </div>
    </SubmitterLayout>
  );
};

export default NORequestFormPage;