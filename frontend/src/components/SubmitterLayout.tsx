import { type FC, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth.store';

interface SubmitterLayoutProps {
  children: ReactNode;
}

const SubmitterLayout: FC<SubmitterLayoutProps> = ({ children }) => {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="flex items-center justify-between px-4 sm:px-6 h-14">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-teal-500 flex items-center justify-center text-white text-sm font-bold">
              R
            </div>
            <span className="font-serif text-lg text-slate-800 tracking-wider hidden sm:inline">RICOWAS</span>
            <span className="text-xs text-slate-400 hidden sm:inline">NO Tracker</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-medium text-slate-700 truncate max-w-[200px]">{user?.email}</p>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">Soumetteur</p>
            </div>
            <button
              onClick={handleLogout}
              className="text-xs text-slate-500 hover:text-red-600 transition-colors px-2 py-1 rounded hover:bg-red-50"
              title="Se déconnecter"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6">{children}</main>

      <footer className="bg-white border-t border-slate-200 py-3 mt-auto">
        <p className="text-center text-[10px] text-slate-400">RICOWAS NO Tracker v3.0 · Production Build</p>
      </footer>
    </div>
  );
};

export default SubmitterLayout;