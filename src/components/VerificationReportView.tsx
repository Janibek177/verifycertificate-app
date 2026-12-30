import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  XCircle,
} from 'lucide-react';
import { StatusLabel } from './StatusLabel';
import {
  formatDisplayDate,
  type CheckMatchState,
  type ExternalForensicsReport,
  type VerificationReport,
} from '../types/verifyme';

function getSafeExternalUrl(raw: string | undefined): string {
  if (!raw) return '';
  try {
    const url = new URL(raw.trim());
    if (url.protocol === 'https:' || url.protocol === 'http:') {
      return url.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function CheckStateBadge({ state }: { state: CheckMatchState }) {
  if (state === 'Matched') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Matched
      </span>
    );
  }
  if (state === 'Not Matched') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5" />
        Not Matched
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706] whitespace-nowrap">
      <HelpCircle className="w-3.5 h-3.5" />
      Not Verified
    </span>
  );
}

function getForensicsMeta(forensics: ExternalForensicsReport) {
  switch (forensics.verdict) {
    case 'LIKELY_AUTHENTIC':
      return {
        label: 'Looks Authentic (External Check)',
        banner: 'bg-[#2563EB]/8 border-[#2563EB]/25',
        badge: 'text-[#1D4ED8]',
        bar: 'bg-[#2563EB]',
        Icon: ShieldCheck,
        iconColor: 'text-[#2563EB]',
      };
    case 'SUSPICIOUS':
      return {
        label: 'Suspicious / Possible Editing',
        banner: 'bg-[#DC2626]/8 border-[#DC2626]/25',
        badge: 'text-[#DC2626]',
        bar: 'bg-[#DC2626]',
        Icon: ShieldAlert,
        iconColor: 'text-[#DC2626]',
      };
    case 'NOT_A_CERTIFICATE':
      return {
        label: 'Not Recognized as a Certificate',
        banner: 'bg-[#F1F5F9] border-[#E5E7EB]',
        badge: 'text-[#64748B]',
        bar: 'bg-[#94A3B8]',
        Icon: HelpCircle,
        iconColor: 'text-[#64748B]',
      };
    default:
      return {
        label: 'Needs Manual Review',
        banner: 'bg-[#D97706]/8 border-[#D97706]/25',
        badge: 'text-[#B45309]',
        bar: 'bg-[#D97706]',
        Icon: AlertTriangle,
        iconColor: 'text-[#D97706]',
      };
  }
}

export function VerificationReportView({ report }: { report: VerificationReport }) {
  const cert = report.certificate;
  const forensics = !cert ? report.extracted?.forensics : undefined;
  const forensicsMeta = forensics ? getForensicsMeta(forensics) : null;

  const qrExternalUrl =
    !cert && report.qrDetectedValue && !report.qrDetectedValue.includes(window.location.origin)
      ? getSafeExternalUrl(report.qrDetectedValue)
      : '';
  const docExternalUrl = !cert ? getSafeExternalUrl(report.extracted?.externalVerifyUrl) : '';
  const verifyLinkUrl = qrExternalUrl || docExternalUrl;

  const bannerStyle = forensicsMeta
    ? forensicsMeta.banner
    : report.status === 'VERIFIED'
    ? 'bg-[#16A34A]/8 border-[#16A34A]/25'
    : report.status === 'REVOKED'
    ? 'bg-[#DC2626]/8 border-[#DC2626]/25'
    : report.status === 'EXPIRED' || report.status === 'UNVERIFIED'
    ? 'bg-[#D97706]/8 border-[#D97706]/25'
    : 'bg-[#F1F5F9] border-[#E5E7EB]';

  const Icon = forensicsMeta
    ? forensicsMeta.Icon
    : report.status === 'VERIFIED'
    ? CheckCircle2
    : report.status === 'REVOKED'
    ? ShieldOff
    : report.status === 'EXPIRED'
    ? Clock
    : report.status === 'NOT_FOUND'
    ? HelpCircle
    : AlertCircle;

  const iconColor = forensicsMeta
    ? forensicsMeta.iconColor
    : report.status === 'VERIFIED'
    ? 'text-[#16A34A]'
    : report.status === 'REVOKED'
    ? 'text-[#DC2626]'
    : report.status === 'NOT_FOUND'
    ? 'text-[#64748B]'
    : 'text-[#D97706]';

  return (
    <div className="space-y-6">
      {/* Overall Status Header */}
      <div className={`border rounded-2xl p-6 ${bannerStyle}`}>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <Icon className={`w-6 h-6 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                {forensics && forensicsMeta ? (
                  <span className={`inline-flex items-center gap-1.5 text-base font-bold ${forensicsMeta.badge}`}>
                    {forensicsMeta.label}
                  </span>
                ) : (
                  <StatusLabel status={report.status} size="lg" />
                )}
                {report.certId && (
                  <span className="font-mono text-xs text-[#64748B] tabular-nums">
                    {report.certId}
                  </span>
                )}
              </div>

              {forensics && forensicsMeta && (
                <div className="mt-3 max-w-md space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#64748B]">Document Integrity Score</span>
                    <span className={`font-bold tabular-nums ${forensicsMeta.badge}`}>
                      {forensics.authenticityScore} / 100
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/80 border border-black/5 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${forensicsMeta.bar}`}
                      style={{ width: `${forensics.authenticityScore}%` }}
                    />
                  </div>
                </div>
              )}

              <p className="text-sm text-[#172033] mt-2.5 leading-relaxed max-w-2xl">
                {report.summary}
              </p>

              {forensics?.officialVerifyHint && (
                <p className="text-xs text-[#475569] mt-2 leading-relaxed max-w-2xl">
                  <span className="font-semibold text-[#172033]">Direct verification tip:</span>{' '}
                  {forensics.officialVerifyHint}
                </p>
              )}

              <p className="text-xs text-[#64748B] mt-2.5">
                Checked {formatDisplayDate(report.verifiedAt)} · Method:{' '}
                {report.method === 'document-ocr'
                  ? forensics
                    ? 'External Document Integrity Check'
                    : 'Document Upload & OCR'
                  : report.method === 'qr-scan'
                  ? 'Camera QR Scan'
                  : report.method === 'qr-upload'
                  ? 'QR Image Upload'
                  : 'Certificate ID Lookup'}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            {cert && (
              <Link
                to={`/verify/${cert.certId}`}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-white hover:bg-[#F7F8FA] border border-[#E5E7EB] text-[#172033] text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                Public Record
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
            {verifyLinkUrl && (
              <a
                href={verifyLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                Open Issuer Link
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Important AI/Trust disclaimer */}
      {report.notice && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 text-xs text-[#64748B] leading-relaxed">
          {report.notice}
        </div>
      )}

      {/* Key Record Details + Either Forensics Checklist (External) OR Registry Match Table (VerifyMe) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-6">
          <h3 className="text-sm font-bold text-[#172033] mb-4">Extracted Details</h3>
          <dl className="divide-y divide-[#E5E7EB] text-sm">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#64748B]">Certificate ID</dt>
              <dd className="font-mono text-xs text-[#172033] text-right tabular-nums">
                {cert?.certId || report.extracted?.certificateId || report.certId || 'Not detected'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#64748B]">Recipient</dt>
              <dd className="font-medium text-[#172033] text-right">
                {cert?.recipientFullName || report.extracted?.recipientName || '—'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#64748B]">Certificate Title</dt>
              <dd className="font-medium text-[#172033] text-right">
                {cert?.title || report.extracted?.certificateTitle || '—'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#64748B]">Issuer</dt>
              <dd className="font-medium text-[#172033] text-right">
                {cert
                  ? cert.issuerType === 'organization' && cert.organizationName
                    ? cert.organizationName
                    : cert.issuerName
                  : report.extracted?.issuerName || '—'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#64748B]">Issue Date</dt>
              <dd className="text-[#172033] text-right tabular-nums">
                {formatDisplayDate(cert?.issueDate || report.extracted?.issueDate || '')}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#64748B]">Expiration Date</dt>
              <dd className="text-[#172033] text-right tabular-nums">
                {cert?.expirationDate
                  ? formatDisplayDate(cert.expirationDate)
                  : report.extracted?.expirationDate
                  ? report.extracted.expirationDate
                  : 'No expiration'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#64748B]">Source Registry</dt>
              <dd className="text-right font-medium text-[#172033]">
                {cert
                  ? cert.issuerType === 'organization'
                    ? cert.organizationVerified
                      ? 'Verified Organization'
                      : 'VerifyMe Issuer'
                    : 'VerifyMe Individual'
                  : 'External Document'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#64748B]">QR Code Status</dt>
              <dd className="text-right text-[#172033]">
                {report.qrDetectedValue
                  ? cert
                    ? 'Decoded & Matched'
                    : 'Decoded (external)'
                  : report.extracted?.hasVisibleQrCode
                  ? 'Visible (not decoded)'
                  : report.method === 'qr-scan' || report.method === 'qr-upload'
                  ? 'Scanned'
                  : 'Not present'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
          {forensics ? (
            <>
              <div className="px-6 py-4 border-b border-[#E5E7EB]">
                <h3 className="text-sm font-bold text-[#172033]">
                  Authenticity &amp; Tampering Inspection
                </h3>
              </div>
              <div className="divide-y divide-[#E5E7EB]">
                {forensics.signals.map((sig) => {
                  const SigIcon =
                    sig.status === 'pass'
                      ? CheckCircle2
                      : sig.status === 'fail'
                      ? XCircle
                      : AlertTriangle;
                  const sigColor =
                    sig.status === 'pass'
                      ? 'text-[#16A34A]'
                      : sig.status === 'fail'
                      ? 'text-[#DC2626]'
                      : 'text-[#D97706]';
                  const sigLabel =
                    sig.status === 'pass'
                      ? 'Pass'
                      : sig.status === 'fail'
                      ? 'Issue'
                      : 'Check';
                  return (
                    <div key={sig.label} className="px-6 py-4 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#172033]">{sig.label}</p>
                        <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{sig.detail}</p>
                      </div>
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 mt-0.5 ${sigColor}`}>
                        <SigIcon className="w-3.5 h-3.5" />
                        {sigLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="px-6 py-4 border-b border-[#E5E7EB]">
                <h3 className="text-sm font-bold text-[#172033]">Individual Verification Checks</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB]">
                      <th className="text-left px-5 py-3 text-xs font-semibold text-[#64748B]">Field</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Submitted / Extracted</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Trusted Record</th>
                      <th className="text-right px-5 py-3 text-xs font-semibold text-[#64748B]">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {report.checks.map((check) => (
                      <tr key={check.label}>
                        <td className="px-5 py-3.5 font-medium text-[#172033] whitespace-nowrap">
                          {check.label}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#64748B] max-w-[160px] truncate">
                          {check.extractedValue || '—'}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#172033] max-w-[160px] truncate">
                          {check.recordValue || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <CheckStateBadge state={check.state} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {report.extracted && (
            <div className="p-5 border-t border-[#E5E7EB] bg-[#F7F8FA]/70 space-y-2">
              <p className="text-xs font-semibold text-[#172033]">OCR Extracted Text Snapshot</p>
              <p className="text-xs text-[#64748B] whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                {report.extracted.extractedText || 'No readable text extracted.'}
              </p>
              {report.extracted.documentObservations && (
                <p className="text-xs text-[#64748B] pt-2 border-t border-[#E5E7EB]">
                  Observations: {report.extracted.documentObservations}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
