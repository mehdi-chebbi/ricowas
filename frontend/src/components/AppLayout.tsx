import { type FC, type ReactNode, useState, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/auth.store';
import ChangePasswordModal from './ChangePasswordModal';
import type { UserRole } from '../types/auth';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface NavItem {
  path: string;
  label: string;
  icon: ReactNode;
}

export interface RouteTitle {
  /** Path prefix or exact path. Longest match wins. */
  path: string;
  title: string;
}

interface AppLayoutProps {
  navItems: NavItem[];
  roleLabel: string;
  /** Route → title map for the top bar. Falls back to the matching nav item. */
  routeTitles?: RouteTitle[];
  children: ReactNode;
}

// ─── Icons ───────────────────────────────────────────────────────────────────

const MenuIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
  </svg>
);

const LogoutIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
  </svg>
);

const KeyIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.99-6.99c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
  </svg>
);

const CloseIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
  </svg>
);

// ─── Helpers ─────────────────────────────────────────────────────────────────

const ROLE_CHIP: Record<UserRole, string> = {
  admin: 'bg-purple-100 text-purple-700',
  viewer: 'bg-sky-100 text-sky-700',
  submitter: 'bg-emerald-100 text-emerald-700',
};

const ROLE_LABEL_FR: Record<UserRole, string> = {
  admin: 'Administrateur',
  viewer: 'Lecteur',
  submitter: 'Soumetteur',
};

/**
 * Resolve the page title for the top bar from the current path.
 * Longest matching prefix wins: routeTitles first, then navItems.
 */
function resolveTitle(pathname: string, routeTitles: RouteTitle[], navItems: NavItem[]): string {
  const candidates: RouteTitle[] = [
    ...routeTitles,
    ...navItems.map((n) => ({ path: n.path, title: n.label })),
  ];

  let best: RouteTitle | null = null;
  for (const c of candidates) {
    const isExact = pathname === c.path;
    const isPrefix = pathname.startsWith(c.path + '/') || pathname.startsWith(c.path);
    if (isExact || isPrefix) {
      if (!best || c.path.length > best.path.length) {
        best = c;
      }
    }
  }
  return best?.title ?? 'Tableau de bord';
}

// ─── Component ───────────────────────────────────────────────────────────────

const AppLayout: FC<AppLayoutProps> = ({ navItems, roleLabel, routeTitles = [], children }) => {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (path: string) => {
    // Exact match for the "home" of a section, prefix match for sub-routes.
    // Treat the first nav item's path as the section root (exact match only).
    const isRoot = path === navItems[0]?.path;
    if (isRoot) return location.pathname === path;
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  const title = useMemo(
    () => resolveTitle(location.pathname, routeTitles, navItems),
    [location.pathname, routeTitles, navItems],
  );

  const roleChipClass = user ? ROLE_CHIP[user.role] : '';
  const roleLabelFinal = user ? ROLE_LABEL_FR[user.role] : roleLabel;

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ─── Sidebar ─────────────────────────────────────────────────────── */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 lg:static lg:z-auto ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="h-14 flex items-center justify-between gap-3 px-5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-teal-500 flex items-center justify-center text-white text-sm font-bold shrink-0">
              R
            </div>
            <span className="font-serif text-lg text-slate-800 tracking-wider truncate">RICOWAS</span>
          </div>
          {/* Close (mobile only) */}
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Fermer le menu"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Navigation principale">
          {navItems.map((item) => {
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                onClick={() => {
                  navigate(item.path);
                  setSidebarOpen(false);
                }}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* User section */}
        <div className="p-3 border-t border-slate-100">
          <div className="px-3 py-2 mb-1 min-w-0">
            <p className="text-xs font-medium text-slate-700 truncate">{user?.name || user?.email}</p>
            <p className="text-[10px] text-slate-400 truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            <LogoutIcon />
            Se déconnecter
          </button>
        </div>
      </aside>

      {/* ─── Main column ─────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar (desktop + mobile) */}
        <header className="bg-white border-b border-slate-200 h-14 flex items-center justify-between px-4 sm:px-6 sticky top-0 z-30 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {/* Hamburger (mobile only) */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
              aria-label="Ouvrir le menu"
            >
              <MenuIcon />
            </button>
            {/* Page title / breadcrumb */}
            <h1 className="text-sm sm:text-base font-semibold text-slate-800 truncate">{title}</h1>
          </div>

          {/* Right: user badge + actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:flex items-center gap-2.5 pr-2 sm:pr-3 border-r border-slate-200 mr-1">
              <div className="text-right max-w-[180px]">
                <p className="text-xs font-medium text-slate-700 truncate">{user?.name || user?.email}</p>
                <span className={`inline-block mt-0.5 text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded ${roleChipClass}`}>
                  {roleLabelFinal}
                </span>
              </div>
            </div>

            <button
              onClick={() => setShowChangePassword(true)}
              className="p-2 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
              title="Changer le mot de passe"
              aria-label="Changer le mot de passe"
            >
              <KeyIcon />
            </button>

            <button
              onClick={handleLogout}
              className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Se déconnecter"
              aria-label="Se déconnecter"
            >
              <LogoutIcon />
            </button>
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 p-4 sm:p-6">{children}</main>

        {/* Footer (sticky to bottom) */}
        <footer className="bg-white border-t border-slate-200 py-3 mt-auto">
          <p className="text-center text-[10px] text-slate-400">RICOWAS NO Tracker v3.0 · Production Build</p>
        </footer>
      </div>

      {/* Voluntary change-password modal (forced one lives in ProtectedRoute) */}
      <ChangePasswordModal open={showChangePassword} onClose={() => setShowChangePassword(false)} />
    </div>
  );
};

export default AppLayout;
