import { type FC, useEffect, useState } from 'react';
import ViewerLayout from '../../components/ViewerLayout';
import { viewerNOService, type Statistics } from '../../services/viewer-no.service';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  ResponsiveContainer, Cell,
} from 'recharts';

const PROCESSING_COLOR = '#1a56db'; // brand-500
const RESUBMISSION_HIGH = '#ef4444'; // red-500
const RESUBMISSION_MID = '#f59e0b';  // amber-500
const RESUBMISSION_LOW = '#10b981';  // emerald-500
const ACTIVITY_COLOR = '#0891b2';    // teal-500

const formatDays = (v: number): string => `${v} j`;

const rateColor = (rate: number): string => {
  if (rate >= 50) return RESUBMISSION_HIGH;
  if (rate >= 25) return RESUBMISSION_MID;
  return RESUBMISSION_LOW;
};

const Spinner = () => (
  <div className="p-12 text-center">
    <svg className="animate-spin h-8 w-8 text-brand-500 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  </div>
);

const EmptyState = ({ label }: { label: string }) => (
  <div className="h-56 flex items-center justify-center text-sm text-slate-400">{label}</div>
);

const ViewerStatisticsPage: FC = () => {
  const [stats, setStats] = useState<Statistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const data = await viewerNOService.getStatistics();
        if (!cancelled) setStats(data);
      } catch (err) {
        if (!cancelled) {
          const apiErr = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
          setError(apiErr || 'Erreur lors du chargement des statistiques.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <ViewerLayout>
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-slate-800">Statistiques</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Métriques de processus et d'efficacité par entité
          </p>
        </div>

        {loading ? (
          <Spinner />
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-sm text-red-600">
            {error}
          </div>
        ) : !stats ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
            <p className="text-sm text-slate-500">Aucune donnée disponible</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* ─── 1. Processing time by entity ─────────────────────────────── */}
            <section className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-sm font-semibold text-slate-700">
                  Délai d'approbation par entité
                </h2>
                <span className="text-[11px] text-slate-400 uppercase tracking-wider">
                  Demandes approuvées uniquement
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Temps moyen entre la soumission et l'approbation (en jours)
              </p>

              {stats.processingTimeByEntity.length > 0 ? (
                <>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={stats.processingTimeByEntity}
                        layout="vertical"
                        margin={{ top: 4, right: 24, bottom: 4, left: 8 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                        <XAxis
                          type="number"
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          tickFormatter={formatDays}
                        />
                        <YAxis
                          type="category"
                          dataKey="entity_code"
                          tick={{ fontSize: 11, fill: '#475569' }}
                          width={110}
                        />
                        <Tooltip
                          formatter={(value: number) => [formatDays(value), 'Moyenne']}
                          contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                        />
                        <Bar dataKey="avg_days" fill={PROCESSING_COLOR} radius={[0, 4, 4, 0]} maxBarSize={28} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Detail table */}
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                          <th className="text-left font-semibold py-2 pr-4">Entité</th>
                          <th className="text-right font-semibold py-2 px-3">Moyenne</th>
                          <th className="text-right font-semibold py-2 px-3">Min</th>
                          <th className="text-right font-semibold py-2 px-3">Max</th>
                          <th className="text-right font-semibold py-2 pl-3">Demandes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.processingTimeByEntity.map((row) => (
                          <tr key={row.entity_code} className="border-b border-slate-100 last:border-0">
                            <td className="py-2 pr-4 font-medium text-slate-700">{row.entity_code}</td>
                            <td className="py-2 px-3 text-right text-slate-800">{row.avg_days} j</td>
                            <td className="py-2 px-3 text-right text-slate-500">{row.min_days} j</td>
                            <td className="py-2 px-3 text-right text-slate-500">{row.max_days} j</td>
                            <td className="py-2 pl-3 text-right text-slate-500">{row.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <EmptyState label="Aucune demande approuvée avec date d'approbation" />
              )}
            </section>

            {/* ─── 2. Resubmission rates ────────────────────────────────────── */}
            <section className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-sm font-semibold text-slate-700">
                  Taux de resoumission par entité
                </h2>
                <span className="text-[11px] text-slate-400 uppercase tracking-wider">
                  Historique des statuts
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Pourcentage de demandes ayant nécessité au moins une resoumission
              </p>

              {stats.resubmissionRates.length > 0 ? (
                <>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={stats.resubmissionRates}
                        layout="vertical"
                        margin={{ top: 4, right: 24, bottom: 4, left: 8 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                        <XAxis
                          type="number"
                          domain={[0, 100]}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          tickFormatter={(v: number) => `${v}%`}
                        />
                        <YAxis
                          type="category"
                          dataKey="entity_code"
                          tick={{ fontSize: 11, fill: '#475569' }}
                          width={110}
                        />
                        <Tooltip
                          formatter={(value: number, _name, props) => {
                            const r = props?.payload;
                            return [`${value}% (${r?.resubmitted ?? 0}/${r?.total ?? 0})`, 'Taux'];
                          }}
                          contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                        />
                        <Bar dataKey="rate" radius={[0, 4, 4, 0]} maxBarSize={28}>
                          {stats.resubmissionRates.map((entry) => (
                            <Cell key={entry.entity_code} fill={rateColor(entry.rate)} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Legend */}
                  <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: RESUBMISSION_LOW }} /> &lt; 25%
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: RESUBMISSION_MID }} /> 25–50%
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: RESUBMISSION_HIGH }} /> &ge; 50%
                    </span>
                  </div>
                </>
              ) : (
                <EmptyState label="Aucune donnée disponible" />
              )}
            </section>

            {/* ─── 3. Activity breakdown ────────────────────────────────────── */}
            <section className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-sm font-semibold text-slate-700">
                  Mots-clés des activités
                </h2>
                <span className="text-[11px] text-slate-400 uppercase tracking-wider">
                  Top 15
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Fréquence des mots extraits du champ activités (mots vides filtrés)
              </p>

              {stats.activityBreakdown.length > 0 ? (
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.activityBreakdown}
                      layout="vertical"
                      margin={{ top: 4, right: 24, bottom: 4, left: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                      <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="keyword"
                        tick={{ fontSize: 11, fill: '#475569' }}
                        width={130}
                      />
                      <Tooltip
                        formatter={(value: number) => [value, 'Occurrences']}
                        contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                      />
                      <Bar dataKey="count" fill={ACTIVITY_COLOR} radius={[0, 4, 4, 0]} maxBarSize={22} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState label="Aucune activité renseignée" />
              )}
            </section>
          </div>
        )}
      </div>
    </ViewerLayout>
  );
};

export default ViewerStatisticsPage;
