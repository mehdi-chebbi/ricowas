import { type FC, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNORequestStore } from '../store/no-request.store';
import { STATUS_LABELS, STATUS_COLORS, EDITABLE_STATUSES } from '../types/no-request';
import type { NORequest, NOStatus } from '../types/no-request';
import SubmitterLayout from '../components/SubmitterLayout';

const SubmitterNOsPage: FC = () => {
  const navigate = useNavigate();
  const {
    items,
    total,
    page,
    totalPages,
    statusFilter,
    statusCounts,
    isLoading,
    fetchList,
    fetchStatusCounts,
    setPage,
    setStatusFilter,
    deleteRequest,
  } = useNORequestStore();

  // Initial load
  useEffect(() => {
    fetchList();
    fetchStatusCounts();
  }, [fetchList, fetchStatusCounts]);

  // Re-fetch when page or status filter changes
  useEffect(() => {
    fetchList({ page, status: statusFilter });
  }, [page, statusFilter, fetchList]);

  const handleFilterChange = useCallback((status: string | undefined) => {
    setStatusFilter(status);
  }, [setStatusFilter]);

  const handleDelete = useCallback(async (id: number) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer cette demande ?')) return;
    try {
      await deleteRequest(id);
      fetchList({ page, status: statusFilter });
      fetchStatusCounts();
    } catch {
      // Error handled by interceptor
    }
  }, [deleteRequest, fetchList, fetchStatusCounts, page, statusFilter]);

  const canEdit = (status: NOStatus): boolean => EDITABLE_STATUSES.includes(status);

  const formatCurrency = (amount: number | null): string => {
    if (amount === null || amount === undefined) return '—';
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'USD' }).format(amount);
  };

  const formatDate = (dateStr: string): string => {
    return new Date(dateStr).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const allStatuses: NOStatus[] = ['pending', 'under_review', 'approved', 'rejected', 'resubmission_required'];

  return (
    <SubmitterLayout>
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Mes Demandes de Non-Objection</h1>
            <p className="text-sm text-slate-500 mt-0.5">{total} demande{total !== 1 ? 's' : ''} au total</p>
          </div>
          <button
            onClick={() => navigate('/submitter/nos/new')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-xl transition-colors shadow-sm"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Nouvelle demande
          </button>
        </div>

        {/* Status filter tabs */}
        <div className="bg-white rounded-xl border border-slate-200 p-1 mb-6 flex flex-wrap gap-1">
          <button
            onClick={() => handleFilterChange(undefined)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              !statusFilter
                ? 'bg-brand-100 text-brand-700'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            Tous ({total})
          </button>
          {allStatuses.map((status) => (
            <button
              key={status}
              onClick={() => handleFilterChange(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                statusFilter === status
                  ? 'bg-brand-100 text-brand-700'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              {STATUS_LABELS[status]} ({statusCounts[status] || 0})
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {isLoading ? (
            <div className="p-12 text-center">
              <svg className="animate-spin h-8 w-8 text-brand-500 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <p className="text-sm text-slate-400 mt-3">Chargement des demandes...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-slate-100 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
              </div>
              <h3 className="text-sm font-semibold text-slate-600">Aucune demande trouvée</h3>
              <p className="text-xs text-slate-400 mt-1">
                {statusFilter
                  ? `Aucune demande avec le statut "${STATUS_LABELS[statusFilter as NOStatus]}"`
                  : 'Commencez par soumettre une nouvelle demande'}
              </p>
              {!statusFilter && (
                <button
                  onClick={() => navigate('/submitter/nos/new')}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-medium rounded-lg transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                  Soumettre une demande
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Référence</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Titre</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Date</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Budget</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Statut</th>
                      <th className="text-right px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item: NORequest) => (
                      <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-4 py-3">
                          <span className="text-xs font-mono font-medium text-slate-700">{item.reference_no}</span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm text-slate-800 font-medium max-w-[250px] truncate">{item.title}</p>
                          <p className="text-[11px] text-slate-400">{item.submitter_name}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatDate(item.date_of_submission)}</td>
                        <td className="px-4 py-3 text-xs text-slate-600 font-medium">{formatCurrency(item.budget_demanded)}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_COLORS[item.status]}`}>
                            {STATUS_LABELS[item.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {canEdit(item.status) && (
                              <button
                                onClick={() => navigate(`/submitter/nos/${item.id}/edit`)}
                                className="p-1.5 text-slate-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                                title="Modifier"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                                </svg>
                              </button>
                            )}
                            {canEdit(item.status) && (
                              <button
                                onClick={() => handleDelete(item.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Supprimer"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                                </svg>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {items.map((item: NORequest) => (
                  <div key={item.id} className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800 truncate">{item.title}</p>
                        <p className="text-[11px] text-slate-400 font-mono">{item.reference_no}</p>
                      </div>
                      <span className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${STATUS_COLORS[item.status]}`}>
                        {STATUS_LABELS[item.status]}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{formatDate(item.date_of_submission)}</span>
                      <span className="font-medium">{formatCurrency(item.budget_demanded)}</span>
                    </div>
                    {canEdit(item.status) && (
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-50">
                        <button
                          onClick={() => navigate(`/submitter/nos/${item.id}/edit`)}
                          className="flex-1 text-center text-xs font-medium text-brand-600 hover:bg-brand-50 py-1.5 rounded-lg transition-colors"
                        >
                          Modifier
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="flex-1 text-center text-xs font-medium text-red-600 hover:bg-red-50 py-1.5 rounded-lg transition-colors"
                        >
                          Supprimer
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
                  <p className="text-xs text-slate-500">
                    Page {page} sur {totalPages}
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPage(page - 1)}
                      disabled={page <= 1}
                      className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                      </svg>
                    </button>
                    <span className="px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg">{page}</span>
                    <button
                      onClick={() => setPage(page + 1)}
                      disabled={page >= totalPages}
                      className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                      </svg>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </SubmitterLayout>
  );
};

export default SubmitterNOsPage;