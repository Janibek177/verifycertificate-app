import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppHomePage } from './pages/AppHomePage';
import { MoreMenuPage } from './pages/MoreMenuPage';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from './pages/AuthPages';
import { AboutPage } from './pages/AboutPage';
import { DashboardOverviewPage } from './pages/DashboardOverviewPage';
import { CreateCertificatePage } from './pages/CreateCertificatePage';
import { CertificatesListPage } from './pages/CertificatesListPage';
import { VerifyPage } from './pages/VerifyPage';
import { PublicCertificatePage } from './pages/PublicCertificatePage';
import { VerificationHistoryPage } from './pages/VerificationHistoryPage';
import { OrganizationPage } from './pages/OrganizationPage';
import { AdminPanelPage } from './pages/AdminPanelPage';
import { ProfilePage, SettingsPage } from './pages/ProfileSettingsPage';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();
  const location = useLocation();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Primary app home & navigation hub */}
            <Route path="/" element={<AppHomePage />} />
            <Route path="/more" element={<MoreMenuPage />} />
            <Route path="/verify" element={<VerifyPage />} />
            <Route path="/verify/:certId" element={<PublicCertificatePage />} />
            <Route path="/about" element={<AboutPage />} />

            {/* Auth screens */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Account & workspace screens */}
            <Route
              path="/dashboard"
              element={
                <RequireAuth>
                  <DashboardOverviewPage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/certificates"
              element={
                <RequireAuth>
                  <CertificatesListPage mode="all" />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/issued"
              element={
                <RequireAuth>
                  <CertificatesListPage mode="issued" />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/create"
              element={
                <RequireAuth>
                  <CreateCertificatePage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/verify"
              element={
                <RequireAuth>
                  <VerifyPage embedded />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/history"
              element={
                <RequireAuth>
                  <VerificationHistoryPage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/organization"
              element={
                <RequireAuth>
                  <OrganizationPage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/admin"
              element={
                <RequireAuth>
                  <AdminPanelPage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/profile"
              element={
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/settings"
              element={
                <RequireAuth>
                  <SettingsPage />
                </RequireAuth>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
