import { type FC, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth.store';

/**
 * Dashboard page that redirects users based on their role.
 * - Submitter → /submitter/nos
 * - Admin → /admin
 * - Viewer → placeholder
 */
const DashboardPage: FC = () => {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;

    switch (user.role) {
      case 'submitter':
        navigate('/submitter/nos', { replace: true });
        break;
      case 'admin':
        navigate('/admin', { replace: true });
        break;
      case 'viewer':
        navigate('/viewer', { replace: true });
        break;
      default:
        break;
    }
  }, [user, navigate]);

  if (user?.role === 'submitter' || user?.role === 'admin' || user?.role === 'viewer') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <svg className="animate-spin h-8 w-8 text-brand-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      </div>
    );
  }

  // Viewer placeholder
  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="flex items-center justify-between px-6 h-14">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-teal-500 flex items-center justify-center text-white text-sm font-bold">R</div>
            <span className="font-serif text-lg text-slate-800 tracking-wider">RICOWAS</span>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-600">{user?.role}</span>
        </div>
      </header>
      <main className="p-6">
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-md mx-auto mt-20">
          <h2 className="text-lg font-bold text-slate-800 mb-1">Tableau de bord</h2>
          <p className="text-sm text-slate-500">Cette section sera construite dans la prochaine étape.</p>
        </div>
      </main>
    </div>
  );
};

export default DashboardPage;