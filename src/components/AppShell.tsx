import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  Building2,
  ChevronLeft,
  FilePlus2,
  History,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  QrCode,
  Search,
  Send,
  Settings,
  Shield,
  User,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { OfflineIndicator } from './OfflineIndicator';
import { useAuth } from '../context/AuthContext';
import { extractCertificateId } from '../lib/api';

export function AppShell({
  title,
  subtitle,
  action,
  showBack = false,
  backTo,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  showBack?: boolean;
  backTo?: string;
  children: React.ReactNode;
}) {
  const { user, profile, isAdmin, emailVerified, sendVerification, refreshAuthState, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [quickVerify, setQuickVerify] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');

  const isHome = location.pathname === '/';

  const sidebarItems = [
    { label: 'Home', to: '/', icon: Home, exact: true },
    { label: 'Scan / Verify', to: '/verify', icon: QrCode },
    { label: 'My Certificates', to: '/dashboard/certificates', icon: Award },
    { label: 'Create Certificate', to: '/dashboard/create', icon: FilePlus2 },
    { label: 'Issued', to: '/dashboard/issued', icon: Send },
    { label: 'History', to: '/dashboard/history', icon: History },
    { label: 'Organization', to: '/dashboard/organization', icon: Building2 },
    ...(isAdmin ? [{ label: 'Admin Panel', to: '/dashboard/admin', icon: Shield }] : []),
    { label: 'More & Account', to: '/more', icon: LayoutGrid },
  ];

  const displayName = profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Account';
  const initials =
    displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'V';

  function handleQuickSearch(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = extractCertificateId(quickVerify);
    if (!cleaned) return;
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
    setQuickVerify('');
  }

  async function handleResendVerification() {
    try {
      await sendVerification();
      setVerifyMsg('Verification email sent. Check your inbox and tap the link.');
    } catch (err) {
      setVerifyMsg(err instanceof Error ? err.message : 'Unable to send email right now.');
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#172033] flex">
      <OfflineIndicator />

      {/* Desktop App Rail Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 sticky top-0 h-screen bg-white border-r border-[#E5E7EB] no-print">
        <div className="h-16 px-5 flex items-center border-b border-[#E5E7EB] shrink-0">
          <Link to="/">
            <BrandLogo size="md" />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="App Navigation">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to) ||
                (item.to === '/verify' && location.pathname.startsWith('/dashboard/verify'));
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#2563EB]/10 text-[#2563EB] font-semibold'
                    : 'text-[#64748B] hover:bg-[#F7F8FA] hover:text-[#172033]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E5E7EB] space-y-2 shrink-0">
          {user ? (
            <>
              <Link
                to="/dashboard/profile"
                className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-[#F7F8FA] transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-[#2563EB]/12 text-[#2563EB] flex items-center justify-center text-xs font-bold shrink-0">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#172033] truncate">{displayName}</p>
                  <p className="text-xs text-[#64748B] truncate">
                    {isAdmin ? 'Admin' : user.email}
                  </p>
                </div>
                <Settings className="w-4 h-4 text-[#94A3B8] shrink-0" />
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#64748B] hover:bg-[#F7F8FA] hover:text-[#DC2626] transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Log Out
              </button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Link
                to="/login"
                className="text-center py-2 px-3 rounded-xl border border-[#E5E7EB] text-xs font-semibold text-[#172033] hover:bg-[#F7F8FA]"
              >
                Log In
              </Link>
              <Link
                to="/register"
                className="text-center py-2 px-3 rounded-xl bg-[#2563EB] text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main App Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Native-Style Top App Bar */}
        <header className="sticky top-0 z-30 h-14 bg-[#F7F8FA]/90 backdrop-blur-md border-b border-[#E5E7EB]/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            {showBack ? (
              <button
                type="button"
                onClick={() => (backTo ? navigate(backTo) : navigate(-1))}
                className="min-h-[40px] min-w-[40px] -ml-2 inline-flex items-center justify-center rounded-xl text-[#172033] hover:bg-[#E5E7EB]/60 active:scale-95 transition"
                aria-label="Go back"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            ) : (
              <Link to="/" className="lg:hidden shrink-0">
                <BrandLogo size="sm" />
              </Link>
            )}
            <h1 className="text-base sm:text-lg font-bold text-[#172033] truncate">
              {!showBack && isHome ? (
                <span className="lg:inline hidden">{title}</span>
              ) : (
                title
              )}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <form onSubmit={handleQuickSearch} className="hidden md:block relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={quickVerify}
                onChange={(e) => setQuickVerify(e.target.value)}
                placeholder="Check ID..."
                className="w-44 pl-8 pr-3 py-1.5 bg-white border border-[#E5E7EB] rounded-xl text-xs font-mono placeholder:font-sans placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </form>

            {action}

            {!action && (
              <Link
                to={user ? '/dashboard/profile' : '/login'}
                className="lg:hidden min-h-[40px] min-w-[40px] rounded-full bg-white border border-[#E5E7EB] flex items-center justify-center text-xs font-bold text-[#172033] active:scale-95 transition"
                aria-label={user ? 'Open profile' : 'Sign in'}
              >
                {user ? initials : <LogIn className="w-4 h-4 text-[#2563EB]" />}
              </Link>
            )}
          </div>
        </header>

        {/* Scrollable Screen Body (bottom safe padding for mobile tab bar) */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          {user && !emailVerified && (
            <div className="mb-5 bg-white border border-[#D97706]/35 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm">
                <p className="font-semibold text-[#172033]">Verify your email address</p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {verifyMsg || `Confirm ${user.email} to enable full verification features.`}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleResendVerification()}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-medium bg-white border border-[#E5E7EB] hover:bg-[#F7F8FA] text-[#172033] rounded-xl"
                >
                  Resend
                </button>
                <button
                  type="button"
                  onClick={() => void refreshAuthState()}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl"
                >
                  Refresh
                </button>
              </div>
            </div>
          )}

          {subtitle && (
            <p className="text-sm text-[#64748B] mb-5 max-w-3xl leading-relaxed">{subtitle}</p>
          )}

          {children}
        </main>
      </div>

      {/* Mobile Native Bottom Tab Bar (Thumb-Zone First) */}
      <nav
        aria-label="Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E7EB] pb-safe no-print"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1">
          <BottomTab
            to="/"
            label="Home"
            active={location.pathname === '/'}
            icon={<Home className="w-5 h-5" />}
          />
          <BottomTab
            to="/dashboard/certificates"
            label="Certs"
            active={
              location.pathname.startsWith('/dashboard/certificates') ||
              location.pathname.startsWith('/dashboard/issued')
            }
            icon={<Award className="w-5 h-5" />}
          />
          <div className="flex justify-center">
            <Link
              to="/verify"
              aria-label="Scan or verify certificate"
              className={`-mt-4 w-12 h-12 rounded-2xl flex items-center justify-center shadow-md active:scale-95 transition ${
                location.pathname.startsWith('/verify') || location.pathname.startsWith('/dashboard/verify')
                  ? 'bg-[#1D4ED8] text-white ring-4 ring-[#2563EB]/20'
                  : 'bg-[#2563EB] text-white'
              }`}
            >
              <QrCode className="w-6 h-6" />
            </Link>
          </div>
          <BottomTab
            to="/dashboard/create"
            label="Create"
            active={location.pathname.startsWith('/dashboard/create')}
            icon={<FilePlus2 className="w-5 h-5" />}
          />
          <BottomTab
            to="/more"
            label="More"
            active={
              location.pathname.startsWith('/more') ||
              location.pathname.startsWith('/dashboard/profile') ||
              location.pathname.startsWith('/dashboard/settings') ||
              location.pathname.startsWith('/dashboard/organization') ||
              location.pathname.startsWith('/dashboard/admin') ||
              location.pathname.startsWith('/dashboard/history') ||
              location.pathname.startsWith('/about')
            }
            icon={user ? <User className="w-5 h-5" /> : <LayoutGrid className="w-5 h-5" />}
          />
        </div>
      </nav>
    </div>
  );
}

function BottomTab({
  to,
  label,
  active,
  icon,
}: {
  to: string;
  label: string;
  active: boolean;
  icon: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors active:scale-95 ${
        active ? 'text-[#2563EB]' : 'text-[#64748B] hover:text-[#172033]'
      }`}
    >
      {icon}
      <span className={`text-[10px] leading-none tracking-tight ${active ? 'font-bold' : 'font-medium'}`}>
        {label}
      </span>
    </Link>
  );
}
