import { type FC, useEffect } from 'react';
import ViewerLayout from '../../components/ViewerLayout';
import { useViewerNOStore } from '../../store/viewer-no.store';
import { STATUS_LABELS, type NOStatus } from '../../types/no-request';
import {
  PieChart, Pie, Cell, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip,
  AreaChart, Area,
} from 'recharts';

const CHART_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  under_review: '#3b82f6',
  approved: '#10b981',
  rejected: '#ef4444',
  resubmission_required: '#f97316',
};

const KPI_CARDS = [
  { key: 'pending', label: 'En attente', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { key: 'under_review', label: "En cours d'examen", color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { key: 'approved', label: 'Approuvé', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { key: 'rejected', label: 'Rejeté', color: 'bg-red-50 text-red-700 border-red-200' },
  { key: 'resubmission_required', label: 'À resoumettre', color: 'bg-orange-50 text-orange-700 border-orange-200' },
] as const;

const formatBudget = (val: number): string => {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return String(val);
};

const ViewerDashboardPage: FC = () => {
  const { stats, statsLoading, fetchStats } = useViewerNOStore();

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const pieData = stats
    ? Object.entries(stats.by_status).map(([status, count]) => ({
        name: STATUS_LABELS[status as NOStatus] || status,
        value: count,
        color: CHART_COLORS[status] || '#94a3b8',
      }))
    : [];

  const entityData = stats
    ? stats.by_entity.map((e) => ({
        name: e.entity_code,
        count: e.count,
        budget: e.total_budget,
      }))
    : [];

  const monthData = stats?.by_month.map((m) => ({
    name: m.month,
    count: m.count,
  })) ?? [];

  return (
    <ViewerLayout>
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-slate-800">Tableau de bord</h1>
          <p className="text-sm text-slate-500 mt-0.5">Vue d'ensemble des demandes NO</p>
        </div>

        {statsLoading ? (
          <div className="p-12 text-center">
            <svg className="animate-spin h-8 w-8 text-brand-500 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
          </div>
        ) : !stats ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
            <p className="text-sm text-slate-500">Aucune donnée disponible</p>
          </div>
        ) : (
          <>
            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Total</p>
                <p className="text-2xl font-bold text-slate-800">{stats.total}</p>
                <p className="text-[11px] text-slate-400 mt-1">{formatBudget(stats.total_budget)} budget</p>
              </div>
              {KPI_CARDS.map((kpi) => {
                const count = stats.by_status[kpi.key] || 0;
                return (
                  <div key={kpi.key} className={`rounded-xl border p-4 ${kpi.color}`}>
                    <p className="text-[11px] font-semibold uppercase tracking-wider opacity-70 mb-1">{kpi.label}</p>
                    <p className="text-2xl font-bold">{count}</p>
                  </div>
                );
              })}
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* By Status — Donut */}
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <h3 className="text-sm font-semibold text-slate-700 mb-4">Par statut</h3>
                {pieData.length > 0 ? (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3} dataKey="value" stroke="none">
                          {pieData.map((entry, i) => (
                            <Cell key={i} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: number, name: string) => [value, name]} contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-56 flex items-center justify-center text-sm text-slate-400">Aucune donnée</div>
                )}
                <div className="flex flex-wrap gap-3 mt-2 justify-center">
                  {pieData.map((d) => (
                    <div key={d.name} className="flex items-center gap-1.5 text-[11px]">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                      <span className="text-slate-600">{d.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* By Entity — Horizontal Bar */}
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <h3 className="text-sm font-semibold text-slate-700 mb-4">Par entité</h3>
                {entityData.length > 0 ? (
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={entityData} layout="vertical" margin={{ left: 10, right: 20 }}>
                        <XAxis type="number" tick={{ fontSize: 11 }} />
                        <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={80} />
                        <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} formatter={(value: number) => [value, 'Demandes']} />
                        <Bar dataKey="count" fill="#0d9488" radius={[0, 6, 6, 0]} barSize={18} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-72 flex items-center justify-center text-sm text-slate-400">Aucune donnée</div>
                )}
              </div>

              {/* Over Time — Area */}
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <h3 className="text-sm font-semibold text-slate-700 mb-4">Soumissions par mois</h3>
                {monthData.length > 0 ? (
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={monthData} margin={{ left: -10, right: 10 }}>
                        <defs>
                          <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0d9488" stopOpacity={0.15} />
                            <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} tickFormatter={(v: string) => v.slice(2)} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} formatter={(value: number) => [value, 'Demandes']} labelFormatter={(label: string) => `Mois: ${label}`} />
                        <Area type="monotone" dataKey="count" stroke="#0d9488" strokeWidth={2} fill="url(#colorCount)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-72 flex items-center justify-center text-sm text-slate-400">Aucune donnée</div>
                )}
              </div>
            </div>

            {/* Budget by Entity */}
            {entityData.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 mt-6">
                <h3 className="text-sm font-semibold text-slate-700 mb-4">Budget par entité</h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={entityData} margin={{ left: 10, right: 10 }}>
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => formatBudget(v)} />
                      <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} formatter={(value: number) => [formatBudget(value), 'Budget']} />
                      <Bar dataKey="budget" fill="#f59e0b" radius={[6, 6, 0, 0]} barSize={30} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </ViewerLayout>
  );
};

export default ViewerDashboardPage;