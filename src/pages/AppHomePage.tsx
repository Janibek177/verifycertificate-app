import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  ChevronRight,
  FilePlus2,
  FileUp,
  LogIn,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { StatusLabel } from '../components/StatusLabel';
import { useAuth } from '../context/AuthContext';
import { extractCertificateId, getFriendlyErrorMessage } from '../lib/api';
import { CERTIFICATE_TEMPLATES } from '../lib/certificateRenderer';
import {
  issueCertificate,
  listIssuedCertificates,
  listReceivedCertificates,
  listVerificationLogs,
} from '../lib/firestoreService';
import {
  formatDisplayDate,
  getEffectiveCertificateStatus,
  type CertificateRecord,
  type VerificationLogRecord,
} from '../types/verifyme';

export function AppHomePage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [quickId, setQuickId] = useState('');
  const [issued, setIssued] = useState<CertificateRecord[]>([]);
  const [received, setReceived] = useState<CertificateRecord[]>([]);
  const [logs, setLogs] = useState<VerificationLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [creatingDemo, setCreatingDemo] = useState(false);
  const [demoError, setDemoError] = useState('');

  useEffect(() => {
    if (!user?.uid) {
      setIssued([]);
      setReceived([]);
      setLogs([]);
      return;
    }
    setLoading(true);
    Promise.all([
      listIssuedCertificates(user.uid),
      listReceivedCertificates(user.uid),
      listVerificationLogs(user.uid),
    ])
      .then(([iss, rec, vlogs]) => {
        setIssued(iss);
        setReceived(rec);
        setLogs(vlogs);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [user?.uid]);

  const totalUnique = useMemo(() => {
    const map = new Map<string, CertificateRecord>();
    for (const c of [...issued, ...received]) map.set(c.certId, c);
    return Array.from(map.values()).sort((a, b) =>
      (b.issueDate || '').localeCompare(a.issueDate || '')
    );
  }, [issued, received]);

  function handleQuickVerify(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = extractCertificateId(quickId);
    if (!cleaned) {
      navigate('/verify');
      return;
    }
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
  }

  async function handleDemoIssue() {
    if (!user) {
      navigate('/login');
      return;
    }
    setCreatingDemo(true);
    setDemoError('');
    try {
      const cert = await issueCertificate(
        user.uid,
        {
          recipientFirstName: profile?.firstName || 'Elena',
          recipientLastName: profile?.lastName || 'Rostova',
          recipientEmail: user.email || '',
          title: 'IT Course Completion',
          subject: 'Information Technology',
          description:
            'Successfully completed an IT course and demonstrated knowledge of HTML, CSS, and JavaScript.',
          achievementDetails: 'Sample demo record for testing QR scan, PDF export, and verification.',
          issueDate: new Date().toISOString().slice(0, 10),
          expirationDate: '',
          issuerName: profile?.displayName || 'VerifyMe Demo Issuer',
          issuerType: 'individual',
          organizationId: '',
          organizationName: '',
          organizationVerified: false,
          logoDataUrl: '',
          signatureName: profile?.displayName || 'VerifyMe Demo Issuer',
          signatureDataUrl: '',
          templateId: 'professional-blue',
          primaryColor: '#2563EB',
          fontFamily: 'sans',
          showPublicDetails: true,
        },
        true
      );
      navigate(`/verify/${cert.certId}`);
    } catch (err) {
      setDemoError(getFriendlyErrorMessage(err, 'Unable to create sample certificate.'));
    } finally {
      setCreatingDemo(false);
    }
  }

  const firstName = profile?.firstName || user?.displayName?.split(' ')[0] || '';

  return (
    <AppShell
      title={user ? `Hi, ${firstName || 'there'}` : 'VerifyMe'}
      action={
        user ? (
          <Link
            to="/dashboard/create"
            className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            New Certificate
          </Link>
        ) : undefined
      }
    >
      <div className="space-y-6">
        {/* Top Summary Card */}
        <section className="bg-[#172033] text-white rounded-3xl p-5 sm:p-7 shadow-sm relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center gap-2 text-xs font-medium text-[#93C5FD]">
                <ShieldCheck className="w-4 h-4" />
                <span>Create. Verify. Trust.</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {user ? 'Your Certificates' : 'Digital Certificates'}
              </h2>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                {user
                  ? 'Issue signed certificates with unique QR codes, export PDFs, and verify authenticity in seconds.'
                  : 'Scan QR codes, verify uploaded PDFs or images, and issue your own digital certificates in one app.'}
              </p>
            </div>

            {user ? (
              <div className="grid grid-cols-4 gap-2.5 sm:gap-3 lg:min-w-[360px]">
                {[
                  { label: 'Total', val: totalUnique.length },
                  { label: 'Issued', val: issued.length },
                  { label: 'Received', val: received.length },
                  { label: 'Checks', val: logs.length },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-white/10 rounded-2xl p-3 text-center border border-white/10"
                  >
                    <p className="text-xl sm:text-2xl font-bold tabular-nums">
                      {loading ? '—' : stat.val}
                    </p>
                    <p className="text-[11px] text-[#CBD5E1] mt-0.5">{stat.label}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link
                  to="/register"
                  className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-xl transition active:scale-[0.98]"
                >
                  Create Account
                </Link>
                <Link
                  to="/login"
                  className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold rounded-xl border border-white/15 transition active:scale-[0.98]"
                >
                  Sign In
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Instant ID Search Bar (Thumb-Friendly) */}
        <form onSubmit={handleQuickVerify} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={quickId}
              onChange={(e) => setQuickId(e.target.value)}
              placeholder="Enter Certificate ID (VM-2026-...)"
              className="w-full min-h-[48px] pl-11 pr-4 bg-white border border-[#E5E7EB] rounded-2xl text-sm font-mono placeholder:font-sans placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            />
          </div>
          <button
            type="submit"
            className="min-h-[48px] px-5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-2xl transition active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            Check
          </button>
        </form>

        {/* 2x2 / 4-col App Action Tiles */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <ActionTile
            to="/verify"
            icon={<QrCode className="w-5 h-5" />}
            title="Scan QR"
            subtitle="Camera or QR image"
            tint="bg-[#2563EB]/10 text-[#2563EB]"
          />
          <ActionTile
            to="/verify?mode=upload"
            icon={<FileUp className="w-5 h-5" />}
            title="Upload & OCR"
            subtitle="PDF, JPG or PNG"
            tint="bg-[#16A34A]/10 text-[#16A34A]"
          />
          <ActionTile
            to="/dashboard/create"
            icon={<FilePlus2 className="w-5 h-5" />}
            title="Create"
            subtitle="Issue certificate"
            tint="bg-[#D97706]/10 text-[#D97706]"
          />
          <ActionTile
            to={user ? '/dashboard/certificates' : '/login'}
            icon={user ? <Award className="w-5 h-5" /> : <LogIn className="w-5 h-5" />}
            title={user ? 'Certificates' : 'Sign In'}
            subtitle={user ? `${totalUnique.length} saved` : 'Sync across devices'}
            tint="bg-[#172033]/8 text-[#172033]"
          />
        </section>

        {/* Demo error notice if any */}
        {demoError && (
          <div className="p-3.5 rounded-2xl bg-[#DC2626]/8 border border-[#DC2626]/20 text-xs text-[#DC2626]">
            {demoError}
          </div>
        )}

        {/* Main 2-Column Content Grid (Desktop Expands Cleanly) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Certificates Feed / Tap List */}
          <section
            className={`${user ? 'lg:col-span-7' : 'lg:col-span-12'} bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden`}
          >
            <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-[#172033]">
                {user ? 'Recent Certificates' : 'Quick Try'}
              </h3>
              {user && (
                <Link
                  to="/dashboard/certificates"
                  className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                >
                  See All
                </Link>
              )}
            </div>

            {!user ? (
              <div className="p-5 space-y-3">
                <p className="text-sm text-[#64748B] leading-relaxed">
                  Sign in with Google or email to create your own digital certificates, generate scannable QR codes, download print-ready PDFs, and save verification history in your account.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <Link
                    to="/register"
                    className="min-h-[44px] inline-flex items-center px-5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-xl"
                  >
                    Get Started Free
                  </Link>
                  <Link
                    to="/verify"
                    className="min-h-[44px] inline-flex items-center px-5 bg-[#F7F8FA] hover:bg-[#E5E7EB]/70 text-[#172033] text-sm font-semibold rounded-xl border border-[#E5E7EB]"
                  >
                    Verify Without Account
                  </Link>
                </div>
              </div>
            ) : loading ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-14 rounded-2xl bg-[#F7F8FA] animate-pulse" />
                ))}
              </div>
            ) : totalUnique.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <Award className="w-8 h-8 text-[#94A3B8] mx-auto" />
                <div>
                  <p className="text-sm font-semibold text-[#172033]">No certificates yet</p>
                  <p className="text-xs text-[#64748B] mt-1 max-w-xs mx-auto">
                    Create your first certificate or generate a sample demo record to test QR verification.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <Link
                    to="/dashboard/create"
                    className="min-h-[42px] inline-flex items-center px-4 bg-[#2563EB] text-white text-xs font-semibold rounded-xl"
                  >
                    Create Certificate
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleDemoIssue()}
                    disabled={creatingDemo}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-4 bg-[#F7F8FA] border border-[#E5E7EB] text-[#172033] text-xs font-semibold rounded-xl"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
                    {creatingDemo ? 'Creating...' : 'Create Demo Cert'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E7EB]">
                {totalUnique.slice(0, 6).map((cert) => (
                  <Link
                    key={cert.certId}
                    to={`/verify/${cert.certId}`}
                    className="min-h-[68px] px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F7F8FA] active:bg-[#F1F5F9] transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
                        <Award className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#172033] truncate">{cert.title}</p>
                        <p className="text-xs text-[#64748B] truncate font-mono tabular-nums">
                          {cert.recipientFullName} · {cert.certId}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusLabel status={getEffectiveCertificateStatus(cert)} />
                      <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Right Column: Recent Verification Checks */}
          {user && (
            <div className="lg:col-span-5 space-y-5">
              <section className="bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#172033]">Recent Checks</h3>
                  <Link
                    to="/dashboard/history"
                    className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                  >
                    History
                  </Link>
                </div>
                {logs.length === 0 ? (
                  <p className="p-5 text-xs text-[#64748B]">
                    No verification scans yet. Scan a QR code or upload a document to log checks here.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E5E7EB]">
                    {logs.slice(0, 4).map((log) => (
                      <Link
                        key={log.logId}
                        to={log.certId ? `/verify/${log.certId}` : '/verify'}
                        className="min-h-[58px] px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F7F8FA]"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#172033] truncate">
                            {log.certificateTitle || log.certId || 'Document check'}
                          </p>
                          <p className="text-xs text-[#64748B] font-mono tabular-nums">
                            {log.method} · {formatDisplayDate(log.createdAt)}
                          </p>
                        </div>
                        <StatusLabel status={log.resultStatus} />
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>

        {/* Horizontal Swipeable Template Deck */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-base font-bold text-[#172033]">Templates</h3>
            <Link
              to="/dashboard/create"
              className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              Open Builder
            </Link>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
            {CERTIFICATE_TEMPLATES.map((tpl) => {
              const dark = tpl.id === 'elegant-dark';
              return (
                <Link
                  key={tpl.id}
                  to={`/dashboard/create?template=${tpl.id}`}
                  className="shrink-0 w-56 sm:w-60 rounded-2xl border border-[#E5E7EB] p-4 flex flex-col justify-between h-36 active:scale-[0.98] transition"
                  style={{
                    backgroundColor: tpl.previewBg,
                    color: dark ? '#F8FAFC' : '#172033',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: tpl.previewAccent }}
                    >
                      VerifyMe
                    </span>
                    <span
                      className="w-3 h-3 rounded-full border border-black/10"
                      style={{ backgroundColor: tpl.previewAccent }}
                    />
                  </div>
                  <div>
                    <p className={`text-sm font-bold ${tpl.id === 'classic-gold' || tpl.id === 'academic-style' ? 'font-serif' : 'font-display'}`}>
                      {tpl.name}
                    </p>
                    <p className="text-[11px] opacity-70 mt-0.5 line-clamp-2">{tpl.description}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
}

function ActionTile({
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
      className="min-h-[104px] bg-white border border-[#E5E7EB] rounded-2xl p-4 flex flex-col justify-between hover:border-[#2563EB]/40 active:scale-[0.98] transition"
    >
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${tint}`}>
        {icon}
      </span>
      <div className="mt-3">
        <p className="text-sm font-bold text-[#172033]">{title}</p>
        <p className="text-xs text-[#64748B] truncate">{subtitle}</p>
      </div>
    </Link>
  );
}
