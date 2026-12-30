import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, Flag, Loader2, ShieldCheck } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { CertificatePreview } from '../components/CertificatePreview';
import { QrCodeDisplay } from '../components/QrCodeDisplay';
import { StatusLabel } from '../components/StatusLabel';
import { useAuth } from '../context/AuthContext';
import { getFriendlyErrorMessage, verifyCertificateSignature } from '../lib/api';
import { downloadCertificatePdf } from '../lib/certificateRenderer';
import {
  getCertificateById,
  listCertificateHistory,
  submitAbuseReport,
  toggleCertificatePublicDetails,
} from '../lib/firestoreService';
import {
  formatDisplayDate,
  getEffectiveCertificateStatus,
  type CertificateHistoryRecord,
  type CertificateRecord,
} from '../types/verifyme';

export function PublicCertificatePage() {
  const { certId = '' } = useParams();
  const { user } = useAuth();

  const [cert, setCert] = useState<CertificateRecord | null>(null);
  const [history, setHistory] = useState<CertificateHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [integrityConfirmed, setIntegrityConfirmed] = useState<boolean | null>(null);
  const [verifiedTimestamp, setVerifiedTimestamp] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Suspicious issuer information');
  const [reportDetails, setReportDetails] = useState('');
  const [reportMessage, setReportMessage] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!certId.trim()) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setLoading(true);
      setNotFound(false);
      setActionError('');
      try {
        const record = await getCertificateById(certId);
        if (!active) return;
        if (!record) {
          setNotFound(true);
          setCert(null);
          return;
        }
        setCert(record);
        setVerifiedTimestamp(new Date().toISOString());

        const [hist, sigCheck] = await Promise.all([
          listCertificateHistory(record.certId),
          verifyCertificateSignature({
            certId: record.certId,
            issuerUid: record.issuerUid,
            issuerName: record.issuerName,
            issuerType: record.issuerType,
            organizationId: record.organizationId,
            organizationName: record.organizationName,
            recipientFullName: record.recipientFullName,
            title: record.title,
            subject: record.subject,
            issueDate: record.issueDate,
            expirationDate: record.expirationDate,
            payloadDigest: record.payloadDigest,
            signatureHash: record.signatureHash,
          }).catch(() => null),
        ]);
        if (!active) return;
        setHistory(hist);
        setIntegrityConfirmed(sigCheck ? sigCheck.integrityConfirmed : null);
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [certId]);

  async function handleDownloadPdf() {
    if (!cert) return;
    setActionError('');
    try {
      await downloadCertificatePdf(cert);
    } catch (err) {
      setActionError(getFriendlyErrorMessage(err, 'Unable to generate PDF.'));
    }
  }

  async function handleToggleVisibility() {
    if (!cert) return;
    setActionError('');
    try {
      const nextVal = !cert.showPublicDetails;
      await toggleCertificatePublicDetails(cert.certId, nextVal);
      setCert({ ...cert, showPublicDetails: nextVal });
    } catch (err) {
      setActionError(getFriendlyErrorMessage(err, 'Could not update visibility setting.'));
    }
  }

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !cert) return;
    setActionError('');
    setReportMessage('');
    try {
      await submitAbuseReport({
        reporterUid: user.uid,
        certId: cert.certId,
        reason: reportReason,
        details: reportDetails,
      });
      setReportMessage('Report submitted for administrator review. Thank you.');
      setReportDetails('');
      window.setTimeout(() => {
        setReportOpen(false);
        setReportMessage('');
      }, 1500);
    } catch (err) {
      setActionError(getFriendlyErrorMessage(err, 'Unable to submit report.'));
    }
  }

  if (loading) {
    return (
      <AppShell title="Certificate" showBack backTo="/verify">
        <div className="flex items-center justify-center p-12">
          <div className="flex items-center gap-2.5 text-sm text-[#64748B]">
            <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
            Checking trusted issuance record...
          </div>
        </div>
      </AppShell>
    );
  }

  if (notFound || !cert) {
    return (
      <AppShell title="Not Found" showBack backTo="/verify">
        <div className="max-w-xl mx-auto py-16 text-center space-y-4 bg-white border border-[#E5E7EB] rounded-3xl p-8">
          <StatusLabel status="NOT_FOUND" size="lg" />
          <h2 className="text-2xl font-bold text-[#172033]">Certificate record not found</h2>
          <p className="text-sm text-[#64748B] leading-relaxed">
            No certificate with ID <span className="font-mono text-[#172033]">{certId}</span> exists in VerifyMe records. This does not automatically mean an external document is fake—it simply cannot be verified on VerifyMe.
          </p>
          <div className="pt-2">
            <Link
              to="/verify"
              className="inline-flex items-center min-h-[44px] px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-xl"
            >
              Try Another Verification
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const effectiveStatus = getEffectiveCertificateStatus(cert);
  const canManagePrivacy =
    Boolean(user) && (user?.uid === cert.issuerUid || user?.uid === cert.recipientUid);

  return (
    <AppShell
      title={cert.certId}
      showBack
      backTo="/verify"
      action={
        <button
          type="button"
          onClick={() => void handleDownloadPdf()}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-xl whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Download</span> PDF
        </button>
      }
    >
      <div className="space-y-6">
        {actionError && (
          <div className="p-3.5 rounded-xl bg-[#DC2626]/8 border border-[#DC2626]/20 text-sm text-[#DC2626]">
            {actionError}
          </div>
        )}
        {/* Status Summary Bar */}
        <div
          className={`rounded-2xl border p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            effectiveStatus === 'VERIFIED'
              ? 'bg-white border-[#16A34A]/35'
              : effectiveStatus === 'REVOKED'
              ? 'bg-white border-[#DC2626]/35'
              : 'bg-white border-[#D97706]/35'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <StatusLabel status={effectiveStatus} size="lg" />
              <span className="font-mono text-xs text-[#64748B] tabular-nums">{cert.certId}</span>
              {cert.isDemo && (
                <span className="text-xs font-medium text-[#D97706]">· Demo Record</span>
              )}
            </div>
            <h1 className="text-2xl font-bold text-[#172033]">{cert.title}</h1>
            <p className="text-sm text-[#64748B]">
              Awarded to <span className="font-semibold text-[#172033]">{cert.recipientFullName}</span> · Issued by{' '}
              <span className="font-semibold text-[#172033]">
                {cert.issuerType === 'organization' && cert.organizationName
                  ? cert.organizationName
                  : cert.issuerName}
              </span>
              {cert.issuerType === 'organization' && cert.organizationVerified && (
                <span className="inline-flex items-center gap-1 ml-1.5 text-xs font-semibold text-[#2563EB]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified Organization
                </span>
              )}
            </p>
            {effectiveStatus === 'REVOKED' && cert.revocationReason && (
              <p className="text-xs text-[#DC2626] pt-1">
                Revocation reason: {cert.revocationReason}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              Download PDF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Certificate Preview */}
          <div className="lg:col-span-8 space-y-6">
            <CertificatePreview certificate={cert} />

            {/* Revision / Issuance History */}
            <section className="bg-white border border-[#E5E7EB] rounded-2xl p-6">
              <h2 className="text-sm font-bold text-[#172033] mb-4">Issuance &amp; Revision History</h2>
              {history.length === 0 ? (
                <p className="text-xs text-[#64748B]">Issued on {formatDisplayDate(cert.issueDate)}.</p>
              ) : (
                <ol className="divide-y divide-[#E5E7EB]">
                  {history.map((item) => (
                    <li key={`${item.version}-${item.action}`} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4 text-xs">
                      <div>
                        <p className="font-semibold text-[#172033] capitalize">
                          Revision {item.version} · {item.action}
                        </p>
                        <p className="text-[#64748B] mt-0.5">{item.note}</p>
                      </div>
                      <span className="text-[#64748B] whitespace-nowrap tabular-nums">
                        {formatDisplayDate(item.createdAt)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          {/* Right Metadata & QR */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 flex flex-col items-center">
              <p className="text-xs font-semibold text-[#172033] mb-3">Scan to Verify</p>
              <QrCodeDisplay certId={cert.certId} size={170} />
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-3 text-sm">
              <h2 className="text-sm font-bold text-[#172033]">Credential Record</h2>
              <dl className="divide-y divide-[#E5E7EB] text-xs">
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-[#64748B]">Issue Date</dt>
                  <dd className="font-medium text-[#172033] tabular-nums">{formatDisplayDate(cert.issueDate)}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-[#64748B]">Expiration</dt>
                  <dd className="font-medium text-[#172033] tabular-nums">
                    {cert.expirationDate ? formatDisplayDate(cert.expirationDate) : 'No expiration'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-[#64748B]">Issuer Type</dt>
                  <dd className="font-medium text-[#172033] capitalize">
                    {cert.issuerType === 'organization'
                      ? cert.organizationVerified
                        ? 'Verified Organization'
                        : 'Unverified Organization'
                      : 'Individual Issuer'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-[#64748B]">Payload Integrity</dt>
                  <dd className={`font-semibold ${integrityConfirmed === true ? 'text-[#16A34A]' : integrityConfirmed === false ? 'text-[#DC2626]' : 'text-[#64748B]'}`}>
                    {integrityConfirmed === true
                      ? 'Matched'
                      : integrityConfirmed === false
                      ? 'Mismatch'
                      : 'Not Checked'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-[#64748B]">Verified At</dt>
                  <dd className="text-[#172033] tabular-nums">{formatDisplayDate(verifiedTimestamp)}</dd>
                </div>
              </dl>

              {cert.showPublicDetails && (
                <div className="pt-3 border-t border-[#E5E7EB] space-y-1">
                  <p className="text-xs font-semibold text-[#172033]">Description</p>
                  <p className="text-xs text-[#64748B] leading-relaxed">{cert.description}</p>
                </div>
              )}

              {canManagePrivacy && (
                <label className="pt-3 border-t border-[#E5E7EB] flex items-center gap-2 text-xs text-[#172033] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cert.showPublicDetails}
                    onChange={() => void handleToggleVisibility()}
                  />
                  <span>Show description publicly</span>
                </label>
              )}
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3">
              <p className="text-xs text-[#64748B] leading-relaxed">
                This page never exposes private emails, passwords, or internal account data. VerifyMe does not imply government accreditation.
              </p>
              {user && !reportOpen && (
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#DC2626]"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Report a concern
                </button>
              )}
              {reportOpen && (
                <form onSubmit={handleReportSubmit} className="space-y-2.5 pt-2 border-t border-[#E5E7EB]">
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-xs"
                  >
                    <option>Suspicious issuer information</option>
                    <option>Incorrect recipient name</option>
                    <option>Potential misuse or impersonation</option>
                  </select>
                  <textarea
                    rows={2}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Optional details for reviewers..."
                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setReportOpen(false)}
                      className="px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 text-xs bg-[#DC2626] text-white font-medium rounded-lg"
                    >
                      Submit Report
                    </button>
                  </div>
                  {reportMessage && <p className="text-xs text-[#16A34A]">{reportMessage}</p>}
                </form>
              )}
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
