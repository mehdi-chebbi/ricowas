import { type FC } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/auth.store';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import SubmitterNOsPage from './pages/SubmitterNOsPage';
import NORequestFormPage from './pages/NORequestFormPage';
import UserManagementPage from './pages/admin/UserManagementPage';
import ViewerDashboardPage from './pages/viewer/ViewerDashboardPage';
import ViewerNOsPage from './pages/viewer/ViewerNOsPage';
import ViewerExportPage from './pages/viewer/ViewerExportPage';
import ViewerStatisticsPage from './pages/viewer/ViewerStatisticsPage';

const App: FC = () => {
  const { user, isInitialized } = useAuthStore();

  if (!isInitialized) return null;

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
        {/* Public */}
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />

        {/* Protected — role-based redirect */}
        <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />

        {/* Submitter */}
        <Route path="/submitter/nos" element={<ProtectedRoute requireRole="submitter"><SubmitterNOsPage /></ProtectedRoute>} />
        <Route path="/submitter/nos/new" element={<ProtectedRoute requireRole="submitter"><NORequestFormPage /></ProtectedRoute>} />
        <Route path="/submitter/nos/:id/edit" element={<ProtectedRoute requireRole="submitter"><NORequestFormPage /></ProtectedRoute>} />

        {/* Admin */}
        <Route path="/admin" element={<ProtectedRoute requireRole="admin"><UserManagementPage /></ProtectedRoute>} />

        {/* Viewer */}
        <Route path="/viewer" element={<ProtectedRoute requireRole="viewer"><ViewerDashboardPage /></ProtectedRoute>} />
        <Route path="/viewer/nos" element={<ProtectedRoute requireRole="viewer"><ViewerNOsPage /></ProtectedRoute>} />
        <Route path="/viewer/statistics" element={<ProtectedRoute requireRole="viewer"><ViewerStatisticsPage /></ProtectedRoute>} />
        <Route path="/viewer/export" element={<ProtectedRoute requireRole="viewer"><ViewerExportPage /></ProtectedRoute>} />

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
};

export default App;