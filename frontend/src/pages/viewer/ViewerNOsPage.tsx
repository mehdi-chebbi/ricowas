import { type FC, type FormEvent, useEffect, useState, useCallback } from 'react';
import ViewerLayout from '../../components/ViewerLayout';
import { useViewerNOStore } from '../../store/viewer-no.store';
import { STATUS_LABELS, STATUS_COLORS, type NOStatus } from '../../types/no-request';
import type { ApiError } from '../../types/auth';
import AIChatModal from '../../components/AIChatModal';

const ALL_STATUSES: { value: string; label: string }[] = [
  { value: '', label: 'Tous' },
  { value: 'pending', label: 'En attente' },
  { value: 'under_review', label: "En cours d'examen" },
  { value: 'approved', label: 'Approuvé' },
  { value: 'rejected', label: 'Rejeté' },
  { value: 'resubmission_required', label: 'À resoumettre' },
];

const STATUS_TRANSITIONS: Record<string, string[]> = {
  pending: ['under_review', 'rejected'],
  under_review: ['approved', 'rejected', 'resubmission_required'],
  resubmission_required: ['under_review', 'rejected'],
};



const ViewerNOsPage: FC = () => {
  const {
    items, total, page, totalPages, isLoading,
    filters, filterOptions,
    fetchList, fetchFilterOptions,
    setFilters, setPage, resetFilters, updateStatus,
  } = useViewerNOStore();

  // Status change modal
  const [statusTarget, setStatusTarget] = useState<number | null>(null);
  const [newStatus, setNewStatus] = useState<NOStatus | ''>('');
  const [approbationDate, setApprobationDate] = useState('');
  const [statusComment, setStatusComment] = useState('');
  const [statusError, setStatusError] = useState('');
  const [statusLoading, setStatusLoading] = useState(false);

  const load = useCallback(() => {
    fetchList({ page });
  }, [fetchList, page]);

  useEffect(() => {
    fetchFilterOptions();
  }, [fetchFilterOptions]);

  useEffect(() => {
    load();
  }, [load]);

  // Debounced search
  const [searchInput, setSearchInput] = useState(filters.search || '');
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== (filters.search || '')) {
        setFilters({ search: searchInput || undefined });
      }
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const handleSort = (col: string) => {
    const dir = filters.sort === col && filters.sort_dir === 'desc' ? 'asc' : 'desc';
    setFilters({ sort: col, sort_dir: dir });
  };

  const handleStatusSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!statusTarget || !newStatus) return;
    if (newStatus === 'approved' && !/^\d{4}-\d{2}-\d{2}$/.test(approbationDate)) {
      setStatusError("La date d'approbation est requise (format YYYY-MM-DD)");
      return;
    }

    setStatusLoading(true);
    setStatusError('');
    try {
      await updateStatus(statusTarget, newStatus, approbationDate || undefined, statusComment || undefined);
      setStatusTarget(null);
      setNewStatus('');
      setApprobationDate('');
      setStatusComment('');
    } catch (err) {
      const apiErr = (err as { response?: { data?: ApiError } })?.response?.data;
      setStatusError(apiErr?.error || 'Erreur lors du changement de statut');
    } finally {
      setStatusLoading(false);
    }
  };

  const openStatusModal = (id: number) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    setStatusTarget(id);
    setNewStatus('');
    setApprobationDate('');
    setStatusComment('');
    setStatusError('');
  };

  const formatDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const formatBudget = (v: number | null) => v != null ? new Intl.NumberFormat('fr-FR').format(v) : '—';

  const sortIcon = (col: string) => {
    if (filters.sort !== col) return <span className="text-slate-300 ml-1">↕</span>;
    return <span className="text-brand-600 ml-1">{filters.sort_dir === 'desc' ? '↓' : '↑'}</span>;
  };

  // AI Chat modal
  const [aiNO, setAiNO] = useState<{ id: number; referenceNo: string } | null>(null);

  const currentTarget = items.find((i) => i.id === statusTarget);
  const availableTransitions = currentTarget ? (STATUS_TRANSITIONS[currentTarget.status] || []) : [];



  return (
    <>
    <ViewerLayout>
      <div className="max-w-[1400px] mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-xl font-bold text-slate-800">Demandes NO</h1>
          <p className="text-sm text-slate-500 mt-0.5">{total} demande{total !== 1 ? 's' : ''}</p>
        </div>

        {/* Filters bar */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 mb-4">
          <div className="flex flex-wrap gap-3 items-end">
            {/* Search */}
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Rechercher</label>
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Référence, titre, soumetteur..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 focus:bg-white transition-all"
              />
            </div>

            {/* Status */}
            <div className="w-40">
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Statut</label>
              <select
                value={filters.status || ''}
                onChange={(e) => setFilters({ status: (e.target.value || undefined) as NOStatus | undefined })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all"
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>

            {/* Entity */}
            <div className="w-40">
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Entité</label>
              <select
                value={filters.entity_code || ''}
                onChange={(e) => setFilters({ entity_code: e.target.value || undefined })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all"
              >
                <option value="">Toutes</option>
                {filterOptions.entityCodes.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Country */}
            <div className="w-36">
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Pays</label>
              <select
                value={filters.country || ''}
                onChange={(e) => setFilters({ country: e.target.value || undefined })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all"
              >
                <option value="">Tous</option>
                {filterOptions.countries.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Date from */}
            <div className="w-36">
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Du</label>
              <input
                type="date"
                value={filters.date_from || ''}
                onChange={(e) => setFilters({ date_from: e.target.value || undefined })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all"
              />
            </div>

            {/* Date to */}
            <div className="w-36">
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Au</label>
              <input
                type="date"
                value={filters.date_to || ''}
                onChange={(e) => setFilters({ date_to: e.target.value || undefined })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all"
              />
            </div>

            {/* Reset */}
            <button
              onClick={() => { resetFilters(); setSearchInput(''); }}
              className="px-3 py-2 text-xs text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-slate-200"
            >
              Réinitialiser
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {isLoading ? (
            <div className="p-12 text-center">
              <svg className="animate-spin h-8 w-8 text-brand-500 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th onClick={() => handleSort('reference_no')} className="text-left px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-700 select-none">Réf. NO {sortIcon('reference_no')}</th>
                    <th onClick={() => handleSort('submitter_name')} className="text-left px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-700 select-none hidden md:table-cell">Soumetteur {sortIcon('submitter_name')}</th>
                    <th className="text-left px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider hidden lg:table-cell">Entité</th>
                    <th onClick={() => handleSort('title')} className="text-left px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-700 select-none">Titre {sortIcon('title')}</th>
                    <th onClick={() => handleSort('budget_demanded')} className="text-right px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-700 select-none">Budget {sortIcon('budget_demanded')}</th>
                    <th onClick={() => handleSort('status')} className="text-left px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-700 select-none">Statut {sortIcon('status')}</th>
                    <th onClick={() => handleSort('date_of_submission')} className="text-left px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-700 select-none hidden xl:table-cell">Soumis {sortIcon('date_of_submission')}</th>
                    <th className="text-right px-3 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-400">Aucune demande trouvée</td>
                    </tr>
                  ) : (
                    items.map((nr) => (
                      <tr key={nr.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-3 py-3">
                          <span className="text-sm font-medium text-brand-700">{nr.reference_no}</span>
                        </td>
                        <td className="px-3 py-3 text-sm text-slate-600 hidden md:table-cell max-w-[180px] truncate">{nr.submitter_name}</td>
                        <td className="px-3 py-3 text-xs text-slate-500 hidden lg:table-cell">—</td>
                        <td className="px-3 py-3 text-sm text-slate-700 max-w-[250px] truncate" title={nr.title}>{nr.title}</td>
                        <td className="px-3 py-3 text-sm text-slate-700 text-right font-medium">{formatBudget(nr.budget_demanded)}</td>
                        <td className="px-3 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_COLORS[nr.status as NOStatus]}`}>
                            {STATUS_LABELS[nr.status as NOStatus]}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-500 hidden xl:table-cell">{formatDate(nr.date_of_submission)}</td>
                        <td className="px-3 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => setAiNO({ id: nr.id, referenceNo: nr.reference_no })}
                              className="p-1.5 text-slate-400 hover:text-violet-600 hover:bg-violet-50 rounded-lg transition-colors"
                              title="Poser une question IA"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
                              </svg>
                            </button>
                            {availableTransitions.length > 0 && (
                              <button
                                onClick={() => openStatusModal(nr.id)}
                                className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                                title="Changer le statut"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182" />
                                </svg>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
              <p className="text-xs text-slate-500">
                {(page - 1) * 20 + 1}–{Math.min(page * 20, total)} sur {total}
              </p>
              <div className="flex gap-1">
                <button
                  onClick={() => setPage(page - 1)}
                  disabled={page <= 1}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Préc.
                </button>
                <span className="px-3 py-1.5 text-xs bg-brand-50 text-brand-700 rounded-lg font-medium">
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => setPage(page + 1)}
                  disabled={page >= totalPages}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Suiv.
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ─── Status Change Modal ──────────────────────────────────── */}
      {statusTarget !== null && currentTarget && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm p-5">
          <form onSubmit={handleStatusSubmit} className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50 rounded-t-2xl">
              <h2 className="text-base font-bold text-slate-800">Changer le statut</h2>
              <button type="button" onClick={() => setStatusTarget(null)} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600">
                <span className="font-medium">{currentTarget.reference_no}</span> — {currentTarget.title}
              </p>
              <p className="text-xs text-slate-500">
                Statut actuel : <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_COLORS[currentTarget.status as NOStatus]}`}>
                  {STATUS_LABELS[currentTarget.status as NOStatus]}
                </span>
              </p>

              {statusError && (
                <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2 text-sm text-red-600">{statusError}</div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Nouveau statut</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as NOStatus)}
                  required
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all"
                >
                  <option value="">Sélectionner...</option>
                  {availableTransitions.map((s) => (
                    <option key={s} value={s}>{STATUS_LABELS[s as NOStatus]}</option>
                  ))}
                </select>
              </div>

              {newStatus === 'approved' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Date d'approbation <span className="text-red-400">*</span></label>
                  <input
                    type="date"
                    value={approbationDate}
                    onChange={(e) => setApprobationDate(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all"
                  />
                </div>
              )}

              {(newStatus === 'rejected' || newStatus === 'resubmission_required') && (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Commentaire</label>
                  <textarea
                    value={statusComment}
                    onChange={(e) => setStatusComment(e.target.value)}
                    rows={3}
                    placeholder="Raison du rejet ou de la demande de resoumission..."
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all resize-none"
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl">
              <button type="button" onClick={() => setStatusTarget(null)} className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50">
                Annuler
              </button>
              <button type="submit" disabled={statusLoading || !newStatus} className="px-5 py-2 text-sm font-semibold text-white bg-brand-500 hover:bg-brand-600 rounded-lg disabled:opacity-50">
                {statusLoading ? 'Mise à jour...' : 'Confirmer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </ViewerLayout>

    {/* ─── AI Chat Modal ──────────────────────────────────── */}
    {aiNO && (
      <AIChatModal
        noId={aiNO.id}
        referenceNo={aiNO.referenceNo}
        onClose={() => setAiNO(null)}
      />
    )}
    </>
  );
};

export default ViewerNOsPage;