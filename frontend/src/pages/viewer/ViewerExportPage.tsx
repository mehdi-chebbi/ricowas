import { type FC, useEffect, useState } from 'react';
import ViewerLayout from '../../components/ViewerLayout';
import { useViewerNOStore } from '../../store/viewer-no.store';
import { viewerNOService, type ViewerFilters } from '../../services/viewer-no.service';
import { type NOStatus } from '../../types/no-request';

const ALL_STATUSES: { value: string; label: string }[] = [
  { value: '', label: 'Tous' },
  { value: 'pending', label: 'En attente' },
  { value: 'under_review', label: "En cours d'examen" },
  { value: 'approved', label: 'Approuvé' },
  { value: 'rejected', label: 'Rejeté' },
  { value: 'resubmission_required', label: 'À resoumettre' },
];

const ViewerExportPage: FC = () => {
  const { filterOptions, fetchFilterOptions } = useViewerNOStore();
  const [filters, setFilters] = useState<ViewerFilters>({});
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchFilterOptions();
  }, [fetchFilterOptions]);

  const handleExport = async (format: 'csv' | 'json') => {
    setExporting(true);
    try {
      const url = viewerNOService.getExportURL(format, filters);
      const link = document.createElement('a');
      link.href = url;
      link.download = format === 'csv' ? 'no-requests.csv' : 'no-requests.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // If download link approach fails, try fetch+blob
      const url = viewerNOService.getExportURL(format, filters);
      const res = await fetch(url, { credentials: 'include' });
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = format === 'csv' ? 'no-requests.csv' : 'no-requests.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } finally {
      setExporting(false);
    }
  };

  const hasFilters = filters.status || filters.entity_code || filters.country || filters.date_from || filters.date_to || filters.search;

  return (
    <ViewerLayout>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-slate-800">Export des demandes</h1>
          <p className="text-sm text-slate-500 mt-0.5">Télécharger les données en CSV ou JSON</p>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 mb-6">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Filtres d'export</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Statut</label>
              <select
                value={filters.status || ''}
                onChange={(e) => setFilters({ ...filters, status: (e.target.value || undefined) as NOStatus | undefined })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all"
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Entité</label>
              <select
                value={filters.entity_code || ''}
                onChange={(e) => setFilters({ ...filters, entity_code: e.target.value || undefined })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all"
              >
                <option value="">Toutes</option>
                {filterOptions.entityCodes.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Pays</label>
              <select
                value={filters.country || ''}
                onChange={(e) => setFilters({ ...filters, country: e.target.value || undefined })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all"
              >
                <option value="">Tous</option>
                {filterOptions.countries.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Rechercher</label>
              <input
                type="text"
                value={filters.search || ''}
                onChange={(e) => setFilters({ ...filters, search: e.target.value || undefined })}
                placeholder="Référence, titre, soumetteur..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all placeholder:text-slate-300"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Date début</label>
              <input
                type="date"
                value={filters.date_from || ''}
                onChange={(e) => setFilters({ ...filters, date_from: e.target.value || undefined })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Date fin</label>
              <input
                type="date"
                value={filters.date_to || ''}
                onChange={(e) => setFilters({ ...filters, date_to: e.target.value || undefined })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-500 transition-all"
              />
            </div>
          </div>

          {hasFilters && (
            <button
              onClick={() => setFilters({})}
              className="mt-4 text-xs text-red-500 hover:text-red-700 transition-colors"
            >
              Réinitialiser les filtres
            </button>
          )}
        </div>

        {/* Export buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            onClick={() => handleExport('csv')}
            disabled={exporting}
            className="flex items-center justify-center gap-3 bg-white rounded-xl border-2 border-dashed border-slate-300 hover:border-emerald-400 hover:bg-emerald-50/30 p-8 transition-all group disabled:opacity-50"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center group-hover:bg-emerald-200 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
              </svg>
            </div>
            <div className="text-left">
              <p className="text-sm font-semibold text-slate-800">CSV</p>
              <p className="text-xs text-slate-500">Tableur (Excel, Google Sheets)</p>
            </div>
          </button>

          <button
            onClick={() => handleExport('json')}
            disabled={exporting}
            className="flex items-center justify-center gap-3 bg-white rounded-xl border-2 border-dashed border-slate-300 hover:border-amber-400 hover:bg-amber-50/30 p-8 transition-all group disabled:opacity-50"
          >
            <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center group-hover:bg-amber-200 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
              </svg>
            </div>
            <div className="text-left">
              <p className="text-sm font-semibold text-slate-800">JSON</p>
              <p className="text-xs text-slate-500">Données structurées</p>
            </div>
          </button>
        </div>

        {exporting && (
          <div className="mt-4 text-center">
            <svg className="animate-spin h-5 w-5 text-brand-500 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <p className="text-xs text-slate-500 mt-2">Préparation du fichier...</p>
          </div>
        )}

        <div className="mt-8 bg-slate-50 rounded-xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-2">Colonnes incluses</h3>
          <div className="flex flex-wrap gap-2">
            {['ID', 'Référence NO', 'Soumetteur', 'Date de soumission', 'Statut', "Date d'approbation", 'Titre', 'Activités', 'Budget demandé', 'Commentaires'].map((col) => (
              <span key={col} className="px-2.5 py-1 bg-white rounded-lg border border-slate-200 text-[11px] text-slate-600">{col}</span>
            ))}
          </div>
        </div>
      </div>
    </ViewerLayout>
  );
};

export default ViewerExportPage;