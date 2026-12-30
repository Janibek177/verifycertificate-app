import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  Building2,
  ChevronRight,
  History,
  Info,
  LogIn,
  LogOut,
  Send,
  Settings,
  Shield,
  User,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';

export function MoreMenuPage() {
  const { user, profile, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const displayName = profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Guest';
  const initials =
    displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'V';

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <AppShell title="More" subtitle="Account, organization tools, and app settings.">
      <div className="max-w-2xl space-y-5">
        {/* Account Header Card */}
        <section className="bg-white border border-[#E5E7EB] rounded-3xl p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center text-base font-bold shrink-0">
              {user ? initials : 'V'}
            </div>
            <div className="min-w-0">
              <p className="text-base font-bold text-[#172033] truncate">
                {user ? displayName : 'Sign in to VerifyMe'}
              </p>
              <p className="text-xs text-[#64748B] truncate">
                {user
                  ? `${user.email}${isAdmin ? ' · Admin' : ''}`
                  : 'Sync your certificates and verification history'}
              </p>
            </div>
          </div>
          {!user ? (
            <Link
              to="/login"
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 bg-[#2563EB] text-white text-xs font-semibold rounded-xl whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </Link>
          ) : (
            <Link
              to="/dashboard/profile"
              className="min-h-[40px] inline-flex items-center px-3.5 bg-[#F7F8FA] border border-[#E5E7EB] text-[#172033] text-xs font-semibold rounded-xl whitespace-nowrap shrink-0"
            >
              Edit
            </Link>
          )}
        </section>

        {/* Certificates Group */}
        <section className="bg-white border border-[#E5E7EB] rounded-3xl divide-y divide-[#E5E7EB] overflow-hidden">
          <MenuRow
            to="/dashboard/certificates"
            icon={<Award className="w-4 h-4" />}
            title="My Certificates"
            subtitle="All issued and received credentials"
            tint="bg-[#2563EB]/10 text-[#2563EB]"
          />
          <MenuRow
            to="/dashboard/issued"
            icon={<Send className="w-4 h-4" />}
            title="Issued Certificates"
            subtitle="Download PDFs, share QR, or revoke"
            tint="bg-[#16A34A]/10 text-[#16A34A]"
          />
          <MenuRow
            to="/dashboard/history"
            icon={<History className="w-4 h-4" />}
            title="Verification History"
            subtitle="Recent ID, QR, and OCR checks"
            tint="bg-[#D97706]/10 text-[#D97706]"
          />
        </section>

        {/* Organization & Admin Group */}
        <section className="bg-white border border-[#E5E7EB] rounded-3xl divide-y divide-[#E5E7EB] overflow-hidden">
          <MenuRow
            to="/dashboard/organization"
            icon={<Building2 className="w-4 h-4" />}
            title="Organization"
            subtitle="Manage profile, team & badge application"
            tint="bg-[#172033]/8 text-[#172033]"
          />
          {isAdmin && (
            <MenuRow
              to="/dashboard/admin"
              icon={<Shield className="w-4 h-4" />}
              title="Admin Panel"
              subtitle="Approve orgs, monitor reports & audit logs"
              tint="bg-[#DC2626]/10 text-[#DC2626]"
            />
          )}
        </section>

        {/* App & Settings Group */}
        <section className="bg-white border border-[#E5E7EB] rounded-3xl divide-y divide-[#E5E7EB] overflow-hidden">
          <MenuRow
            to="/dashboard/profile"
            icon={<User className="w-4 h-4" />}
            title="Profile"
            subtitle="Name, bio, and public visibility"
            tint="bg-[#64748B]/10 text-[#64748B]"
          />
          <MenuRow
            to="/dashboard/settings"
            icon={<Settings className="w-4 h-4" />}
            title="Security & Settings"
            subtitle="Email confirmation and password reset"
            tint="bg-[#64748B]/10 text-[#64748B]"
          />
          <MenuRow
            to="/about"
            icon={<Info className="w-4 h-4" />}
            title="About VerifyMe"
            subtitle="Verification standards & trust policy"
            tint="bg-[#64748B]/10 text-[#64748B]"
          />
        </section>

        {user && (
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full min-h-[52px] bg-white border border-[#E5E7EB] hover:bg-[#DC2626]/5 text-[#DC2626] font-semibold text-sm rounded-2xl flex items-center justify-center gap-2 transition"
          >
            <LogOut className="w-4 h-4" />
            Log Out
          </button>
        )}
      </div>
    </AppShell>
  );
}

function MenuRow({
  to,
  icon,
  title,
  subtitle,
  tint,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  tint: string;
}) {
  return (
    <Link
      to={to}
      className="min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F7F8FA] active:bg-[#F1F5F9] transition-colors"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tint}`}>
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#172033] truncate">{title}</p>
          <p className="text-xs text-[#64748B] truncate">{subtitle}</p>
        </div>
      </div>
      <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
    </Link>
  );
}
