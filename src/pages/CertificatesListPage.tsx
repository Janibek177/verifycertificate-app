import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  QrCode,
  Search,
  Share2,
  ShieldOff,
  X,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { StatusLabel } from '../components/StatusLabel';
import { QrCodeDisplay } from '../components/QrCodeDisplay';
import { useAuth } from '../context/AuthContext';
import {
  claimCertificateForUser,
  getCertificateById,
  listIssuedCertificates,
  listReceivedCertificates,
  revokeCertificate,
} from '../lib/firestoreService';
import { extractCertificateId, getFriendlyErrorMessage } from '../lib/api';
import { downloadCertificatePdf } from '../lib/certificateRenderer';
import {
  buildVerificationUrl,
  formatDisplayDate,
  getEffectiveCertificateStatus,
  type CertificateRecord,
} from '../types/verifyme';

export function CertificatesListPage({ mode }: { mode: 'all' | 'issued' }) {
  const { user, profile } = useAuth();
  const [items, setItems] = useState<CertificateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'VERIFIED' | 'EXPIRED' | 'REVOKED'>('ALL');
  const [copiedId, setCopiedId] = useState('');
  const [qrModalCert, setQrModalCert] = useState<CertificateRecord | null>(null);
  const [revokeModalCert, setRevokeModalCert] = useState<CertificateRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revoking, setRevoking] = useState(false);

  const [claimId, setClaimId] = useState('');
  const [claimMsg, setClaimMsg] = useState('');
  const [claiming, setClaiming] = useState(false);

  async function load(uid: string) {
    setLoading(true);
    setError('');
    try {
      if (mode === 'issued') {
        setItems(await listIssuedCertificates(uid));
      } else {
        const [iss, rec] = await Promise.all([
          listIssuedCertificates(uid),
          listReceivedCertificates(uid),
        ]);
        const map = new Map<string, CertificateRecord>();
        for (const c of [...iss, ...rec]) map.set(c.certId, c);
        setItems(
          Array.from(map.values()).sort((a, b) =>
            (b.issueDate || '').localeCompare(a.issueDate || '')
          )
        );
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load certificates.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.uid) void load(user.uid);
  }, [user?.uid, mode]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((cert) => {
      const effective = getEffectiveCertificateStatus(cert);
      if (statusFilter !== 'ALL' && effective !== statusFilter) return false;
      if (!q) return true;
      return (
        cert.title.toLowerCase().includes(q) ||
        cert.recipientFullName.toLowerCase().includes(q) ||
        cert.issuerName.toLowerCase().includes(q) ||
        cert.certId.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  async function handleCopyLink(certId: string) {
    try {
      await navigator.clipboard.writeText(buildVerificationUrl(certId));
      setCopiedId(certId);
      setTimeout(() => setCopiedId(''), 1800);
    } catch {
      // ignore
    }
  }

  async function handleShare(cert: CertificateRecord) {
    const url = buildVerificationUrl(cert.certId);
    if (navigator.share) {
      try {
        await navigator.share({
          title: cert.title,
          text: `Verify ${cert.recipientFullName}'s certificate on VerifyMe`,
          url,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await handleCopyLink(cert.certId);
  }

  async function handleDownloadPdf(cert: CertificateRecord) {
    setError('');
    try {
      await downloadCertificatePdf(cert);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to download PDF.'));
    }
  }

  async function handleConfirmRevoke() {
    if (!user || !revokeModalCert) return;
    setRevoking(true);
    setError('');
    try {
      await revokeCertificate(
        revokeModalCert,
        user.uid,
        profile?.displayName || user.displayName || 'Issuer',
        revokeReason
      );
      setRevokeModalCert(null);
      setRevokeReason('');
      await load(user.uid);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to revoke certificate.'));
    } finally {
      setRevoking(false);
    }
  }

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const clean = extractCertificateId(claimId);
    if (!clean) return;
    setClaiming(true);
    setClaimMsg('');
    try {
      const cert = await getCertificateById(clean);
      if (!cert) {
        setClaimMsg('Certificate ID not found. Double-check the ID and try again.');
        return;
      }
      if (cert.recipientUid && cert.recipientUid !== user.uid) {
        setClaimMsg('This certificate is already linked to another recipient account.');
        return;
      }
      if (cert.recipientUid === user.uid) {
        setClaimMsg('This certificate is already in your account.');
        return;
      }
      await claimCertificateForUser(cert.certId, user.uid);
      setClaimId('');
      setClaimMsg(`Linked "${cert.title}" to your account.`);
      await load(user.uid);
    } catch (err) {
      setClaimMsg(getFriendlyErrorMessage(err, 'Could not link certificate.'));
    } finally {
      setClaiming(false);
    }
  }

  return (
    <DashboardLayout
      title={mode === 'issued' ? 'Issued Certificates' : 'My Certificates'}
      subtitle={
        mode === 'issued'
          ? 'Track certificates you have issued, download PDFs, share QR codes, or record revocations.'
          : 'View all issued and received certificates linked to your account.'
      }
      action={
        <Link
          to="/dashboard/create"
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium rounded-lg whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          Create Certificate
        </Link>
      }
    >
      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-[#DC2626]/8 border border-[#DC2626]/20 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E5E7EB] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, recipient, issuer, or ID..."
              className="w-full pl-9 pr-3 py-2 bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F7F8FA] rounded-lg border border-[#E5E7EB] overflow-x-auto">
            {(['ALL', 'VERIFIED', 'EXPIRED', 'REVOKED'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-[#172033] shadow-xs'
                    : 'text-[#64748B] hover:text-[#172033]'
                }`}
              >
                {status === 'ALL' ? 'All' : status[0] + status.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-14 bg-[#F7F8FA] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-[#172033] mb-1">No matching certificates</p>
            <p className="text-xs text-[#64748B] mb-5">
              {items.length === 0
                ? 'Issue a new certificate or link a received certificate using its ID below.'
                : 'Try adjusting your search query or status filter.'}
            </p>
            {items.length === 0 && (
              <Link
                to="/dashboard/create"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium rounded-lg"
              >
                Create Certificate
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB]">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[#64748B]">Certificate</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Recipient</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Issued</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Status</th>
                  <th className="text-right px-5 py-3 text-xs font-semibold text-[#64748B]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filtered.map((cert) => {
                  const effective = getEffectiveCertificateStatus(cert);
                  const isIssuer = cert.issuerUid === user?.uid;
                  return (
                    <tr key={cert.certId} className="hover:bg-[#F7F8FA]/60 transition-colors">
                      <td className="px-5 py-4">
                        <Link
                          to={`/verify/${cert.certId}`}
                          className="font-semibold text-[#172033] hover:text-[#2563EB]"
                        >
                          {cert.title}
                        </Link>
                        <div className="text-xs text-[#64748B] mt-0.5 font-mono tabular-nums">
                          {cert.certId} · {cert.issuerType === 'organization' && cert.organizationName ? cert.organizationName : cert.issuerName}
                          {cert.isDemo ? ' · Demo' : ''}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-[#172033] whitespace-nowrap">
                        {cert.recipientFullName}
                      </td>
                      <td className="px-4 py-4 text-xs text-[#64748B] whitespace-nowrap tabular-nums">
                        {formatDisplayDate(cert.issueDate)}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <StatusLabel status={effective} />
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDownloadPdf(cert)}
                            className="p-2 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-[#F1F5F9]"
                            title="Download PDF"
                            aria-label="Download PDF"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setQrModalCert(cert)}
                            className="p-2 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-[#F1F5F9]"
                            title="View QR Code"
                            aria-label="View QR Code"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopyLink(cert.certId)}
                            className="p-2 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-[#F1F5F9]"
                            title="Copy Verification Link"
                            aria-label="Copy Verification Link"
                          >
                            {copiedId === cert.certId ? (
                              <Check className="w-4 h-4 text-[#16A34A]" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleShare(cert)}
                            className="p-2 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-[#F1F5F9]"
                            title="Share"
                            aria-label="Share"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                          <Link
                            to={`/verify/${cert.certId}`}
                            className="p-2 rounded-lg text-[#64748B] hover:text-[#2563EB] hover:bg-[#F1F5F9]"
                            title="Open Public Page"
                            aria-label="Open Public Page"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                          {isIssuer && cert.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => setRevokeModalCert(cert)}
                              className="p-2 rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#DC2626]/10"
                              title="Revoke Certificate"
                              aria-label="Revoke Certificate"
                            >
                              <ShieldOff className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Claim Received Certificate */}
      {mode === 'all' && (
        <div className="mt-6 bg-white border border-[#E5E7EB] rounded-2xl p-6">
          <h2 className="text-sm font-bold text-[#172033] mb-1">Link a Received Certificate</h2>
          <p className="text-xs text-[#64748B] mb-4">
            Received a certificate issued to you on VerifyMe? Enter its Certificate ID to add it to your account.
          </p>
          <form onSubmit={handleClaim} className="flex flex-col sm:flex-row gap-2.5 max-w-lg">
            <input
              type="text"
              value={claimId}
              onChange={(e) => setClaimId(e.target.value)}
              placeholder="VM-2026-XXXXXX"
              className="flex-1 px-3.5 py-2 bg-white border border-[#E5E7EB] rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
            />
            <button
              type="submit"
              disabled={claiming}
              className="px-4 py-2 bg-[#172033] hover:bg-[#1E293B] text-white text-sm font-medium rounded-lg whitespace-nowrap"
            >
              {claiming ? 'Linking...' : 'Link Certificate'}
            </button>
          </form>
          {claimMsg && <p className="text-xs text-[#2563EB] mt-2">{claimMsg}</p>}
        </div>
      )}

      {/* QR Code Modal */}
      {qrModalCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172033]/40 backdrop-blur-xs">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 max-w-sm w-full">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#172033]">{qrModalCert.title}</h3>
                <p className="text-xs font-mono text-[#64748B] mt-0.5">{qrModalCert.certId}</p>
              </div>
              <button
                type="button"
                onClick={() => setQrModalCert(null)}
                className="p-1 text-[#64748B] hover:text-[#172033]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <QrCodeDisplay certId={qrModalCert.certId} size={200} />
          </div>
        </div>
      )}

      {/* Revoke Confirmation Modal */}
      {revokeModalCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172033]/40 backdrop-blur-xs">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-[#172033]">Revoke Certificate</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {revokeModalCert.title} · <span className="font-mono">{revokeModalCert.certId}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRevokeModalCert(null);
                  setRevokeReason('');
                }}
                className="p-1 text-[#64748B] hover:text-[#172033]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Revocation is permanently logged in this certificate’s revision history. Anyone scanning its QR code will see REVOKED status and the reason below.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Reason for revocation</label>
              <textarea
                rows={3}
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="Issued in error / credential withdrawn..."
                className="w-full px-3.5 py-2 border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#DC2626]/25"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRevokeModalCert(null);
                  setRevokeReason('');
                }}
                className="px-4 py-2 text-sm font-medium text-[#172033] bg-white border border-[#E5E7EB] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRevoke()}
                disabled={revoking}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg disabled:opacity-60"
              >
                {revoking ? 'Revoking...' : 'Confirm Revocation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
