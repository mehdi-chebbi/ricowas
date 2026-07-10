import { type FC, type ReactNode, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/auth.store';
import ChangePasswordModal from './ChangePasswordModal';
import type { UserRole } from '../types/auth';

interface ProtectedRouteProps {
  children: ReactNode;
  requireRole?: UserRole;
}

const ProtectedRoute: FC<ProtectedRouteProps> = ({ children, requireRole }) => {
  const { user, isLoading, isInitialized } = useAuthStore();
  const location = useLocation();
  const [showChangePassword, setShowChangePassword] = useState(false);

  // When must_change_password flips to false, ensure the voluntary modal is closed
  useEffect(() => {
    if (!user?.must_change_password) {
      setShowChangePassword(false);
    }
  }, [user?.must_change_password]);

  // Still loading
  if (isLoading || !isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="flex flex-col items-center gap-3">
          <svg className="animate-spin h-8 w-8 text-brand-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-sm text-slate-400">Chargement...</span>
        </div>
      </div>
    );
  }

  // Not authenticated
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Role check
  if (requireRole && user.role !== requireRole) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="text-center">
          <p className="text-lg font-semibold text-slate-700">Accès refusé</p>
          <p className="text-sm text-slate-500 mt-1">Cette section est réservée aux {requireRole === 'admin' ? 'administrateurs' : requireRole === 'viewer' ? 'lecteurs' : 'soumetteurs'}.</p>
        </div>
      </div>
    );
  }

  // Must change password — block content, force modal
  if (user.must_change_password) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-amber-100 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
            </svg>
          </div>
          <p className="text-base font-semibold text-slate-700">Changement de mot de passe requis</p>
          <p className="text-sm text-slate-500 mt-1">Vous devez définir un nouveau mot de passe avant de continuer.</p>
        </div>
        <ChangePasswordModal
          open={true}
          onClose={() => {
            // Intentionally a no-op — user MUST change password
          }}
        />
      </div>
    );
  }

  return (
    <>
      {children}
      <ChangePasswordModal open={showChangePassword} onClose={() => setShowChangePassword(false)} />
    </>
  );
};

export default ProtectedRoute;