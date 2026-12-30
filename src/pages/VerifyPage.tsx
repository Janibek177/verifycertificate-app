import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileUp, Loader2, QrCode, Search } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { QrCameraScanner } from '../components/QrCameraScanner';
import { VerificationReportView } from '../components/VerificationReportView';
import { useAuth } from '../context/AuthContext';
import {
  analyzeUploadedDocument,
  decodeQrFromImageFile,
  extractCertificateId,
  fileToDataUrl,
  getFriendlyErrorMessage,
  prepareImageForVerification,
  verifyCertificateSignature,
} from '../lib/api';
import { getCertificateById, logVerificationRequest } from '../lib/firestoreService';
import {
  getEffectiveCertificateStatus,
  type CertificateRecord,
  type CheckMatchState,
  type OcrExtractionResult,
  type VerificationFieldCheck,
  type VerificationMethod,
  type VerificationReport,
} from '../types/verifyme';

function normalizeText(s: string): string {
  return s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');
}

function compareTextField(extracted: string, record: string): CheckMatchState {
  if (!record) return 'Not Verified';
  if (!extracted) return 'Not Verified';
  const a = normalizeText(extracted);
  const b = normalizeText(record);
  if (!a || !b) return 'Not Verified';
  return a === b || a.includes(b) || b.includes(a) ? 'Matched' : 'Not Matched';
}

function buildChecks(
  cert: CertificateRecord | null,
  extracted: OcrExtractionResult | null,
  integrityConfirmed: boolean | null
): VerificationFieldCheck[] {
  const issuerRecord = cert
    ? cert.issuerType === 'organization' && cert.organizationName
      ? cert.organizationName
      : cert.issuerName
    : '';

  if (!cert) {
    return [
      { label: 'Recipient name', extractedValue: extracted?.recipientName || '', recordValue: 'No record', state: 'Not Verified' },
      { label: 'Certificate title', extractedValue: extracted?.certificateTitle || '', recordValue: 'No record', state: 'Not Verified' },
      { label: 'Issuer', extractedValue: extracted?.issuerName || '', recordValue: 'No record', state: 'Not Verified' },
      { label: 'Issue date', extractedValue: extracted?.issueDate || '', recordValue: 'No record', state: 'Not Verified' },
      { label: 'Certificate ID', extractedValue: extracted?.certificateId || '', recordValue: 'Not found', state: 'Not Verified' },
      { label: 'Digital signature', extractedValue: extracted?.hasVisibleSignature ? 'Graphic visible' : '', recordValue: 'Not authenticated', state: 'Not Verified' },
    ];
  }

  return [
    {
      label: 'Recipient name',
      extractedValue: extracted ? extracted.recipientName : cert.recipientFullName,
      recordValue: cert.recipientFullName,
      state: extracted ? compareTextField(extracted.recipientName, cert.recipientFullName) : 'Matched',
    },
    {
      label: 'Certificate title',
      extractedValue: extracted ? extracted.certificateTitle : cert.title,
      recordValue: cert.title,
      state: extracted ? compareTextField(extracted.certificateTitle, cert.title) : 'Matched',
    },
    {
      label: 'Issuer',
      extractedValue: extracted ? extracted.issuerName : issuerRecord,
      recordValue: issuerRecord,
      state: extracted ? compareTextField(extracted.issuerName, issuerRecord) : 'Matched',
    },
    {
      label: 'Issue date',
      extractedValue: extracted ? extracted.issueDate : cert.issueDate,
      recordValue: cert.issueDate,
      state: extracted
        ? extracted.issueDate && extracted.issueDate.includes(cert.issueDate)
          ? 'Matched'
          : extracted.issueDate
          ? 'Not Matched'
          : 'Not Verified'
        : 'Matched',
    },
    {
      label: 'Certificate ID',
      extractedValue: extracted?.certificateId || cert.certId,
      recordValue: cert.certId,
      state: extracted?.certificateId
        ? normalizeText(extracted.certificateId) === normalizeText(cert.certId)
          ? 'Matched'
          : 'Not Matched'
        : 'Matched',
    },
    {
      label: 'Digital signature',
      extractedValue: integrityConfirmed === true ? 'Payload digest matched' : integrityConfirmed === false ? 'Digest mismatch' : 'Pending check',
      recordValue: cert.payloadDigest ? `${cert.payloadDigest.slice(0, 12)}…` : 'None',
      state:
        integrityConfirmed === true
          ? 'Matched'
          : integrityConfirmed === false
          ? 'Not Matched'
          : 'Not Verified',
    },
  ];
}

export function VerifyPage({ embedded = false }: { embedded?: boolean }) {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'upload' ? 'upload' : 'id';
  const [activeMethod, setActiveMethod] = useState<'id' | 'upload'>(initialMode);
  const [manualId, setManualId] = useState('');
  const [loading, setLoading] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [report, setReport] = useState<VerificationReport | null>(null);
  const [pendingOcrAsset, setPendingOcrAsset] = useState<{
    mimeType: string;
    dataUrl: string;
    fileName: string;
    qrValue: string;
  } | null>(null);

  useEffect(() => {
    if (!loading) {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [loading]);

  async function lookupCertificateWithTimeout(certId: string): Promise<CertificateRecord | null> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        getCertificateById(certId),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            reject(new Error('Database lookup timed out. Check your internet connection and Firebase setup.'));
          }, 8_000);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function evaluateCertificateId(
    rawInput: string,
    method: VerificationMethod,
    extracted: OcrExtractionResult | null = null,
    qrDetectedValue = ''
  ): Promise<CertificateRecord | null> {
    const cleanId = extractCertificateId(rawInput);
    setError('');
    setReport(null);

    if (!cleanId && !extracted) {
      setError('Please enter a valid Certificate ID or upload a certificate document.');
      return null;
    }

    let cert: CertificateRecord | null = null;
    if (cleanId) {
      cert = await lookupCertificateWithTimeout(cleanId);
    }

    let integrityConfirmed: boolean | null = null;
    let keyRotatedNotice = false;

    if (cert) {
      try {
        const sigCheck = await verifyCertificateSignature({
          certId: cert.certId,
          issuerUid: cert.issuerUid,
          issuerName: cert.issuerName,
          issuerType: cert.issuerType,
          organizationId: cert.organizationId,
          organizationName: cert.organizationName,
          recipientFullName: cert.recipientFullName,
          title: cert.title,
          subject: cert.subject,
          issueDate: cert.issueDate,
          expirationDate: cert.expirationDate,
          payloadDigest: cert.payloadDigest,
          signatureHash: cert.signatureHash,
        });
        integrityConfirmed = sigCheck.integrityConfirmed;
        keyRotatedNotice = sigCheck.keyRotatedNotice;
      } catch {
        integrityConfirmed = null;
      }
    }

    const checks = buildChecks(cert, extracted, integrityConfirmed);
    const hasMismatch = checks.some((c) => c.state === 'Not Matched');

    let finalStatus: VerificationReport['status'] = 'NOT_FOUND';
    let summary = '';
    let notice =
      'VerifyMe only grants VERIFIED status when a certificate matches an authentic issuance record in our trusted database. Visual or OCR appearance is never treated as proof of authenticity.';

    if (!cert) {
      finalStatus = extracted ? 'UNVERIFIED' : 'NOT_FOUND';
      const forensics = extracted?.forensics;
      if (extracted && forensics) {
        if (forensics.verdict === 'LIKELY_AUTHENTIC') {
          summary = forensics.summary ||
            'External certificate analyzed: no clear signs of visual tampering or inconsistency were found.';
        } else if (forensics.verdict === 'SUSPICIOUS') {
          summary = forensics.summary ||
            'External certificate flagged: one or more visual or textual anomalies were detected. Confirm carefully with the issuer.';
        } else if (forensics.verdict === 'NOT_A_CERTIFICATE') {
          summary = forensics.summary ||
            'The uploaded file does not appear to be a valid certificate document.';
        } else {
          summary = forensics.summary ||
            'External certificate analyzed: some details could not be confirmed visually. Double-check with the issuing organization.';
        }
        notice =
          'This certificate was not issued inside VerifyMe, so it was checked using automated document integrity & tampering inspection. For 100% legal confirmation, verify the ID with the issuing organization directly.';
      } else {
        summary = extracted
          ? 'No matching issuance record was found on VerifyMe for the extracted certificate details. This does not automatically mean the document is fake—it simply cannot be authenticated through VerifyMe records.'
          : `No certificate with ID "${cleanId}" was found in VerifyMe records. Check the ID for typos or upload the certificate photo/PDF in the Upload tab for full authenticity inspection.`;
      }
    } else {
      const effective = getEffectiveCertificateStatus(cert);
      if (effective === 'REVOKED') {
        finalStatus = 'REVOKED';
        summary = `This certificate was officially revoked by its issuer${cert.revocationReason ? `: ${cert.revocationReason}` : '.'}`;
      } else if (effective === 'EXPIRED') {
        finalStatus = 'EXPIRED';
        summary = `This record matches an authentic issuance, but it passed its expiration date (${cert.expirationDate}).`;
      } else if (integrityConfirmed === false) {
        finalStatus = 'UNVERIFIED';
        summary =
          'A database record was located, but the cryptographic payload digest did not match. Treat this document as unverified until confirmed directly with the issuer.';
      } else if (extracted && hasMismatch) {
        finalStatus = 'UNVERIFIED';
        summary =
          'A record with this Certificate ID exists, but one or more fields extracted from the uploaded file did not match the trusted record. Review the comparison table below.';
      } else {
        finalStatus = 'VERIFIED';
        summary =
          cert.issuerType === 'organization' && cert.organizationVerified
            ? 'This certificate matches an active, authenticated record issued by a Verified Organization on VerifyMe.'
            : 'This certificate matches an active, authenticated issuance record on VerifyMe. Note: verify the issuer identity matches who you expect.';
      }
      if (keyRotatedNotice) {
        notice +=
          ' Payload SHA-256 digest matches the issued record; the runtime HMAC key rotated since issuance.';
      }
    }

    const builtReport: VerificationReport = {
      status: finalStatus,
      certId: cert?.certId || cleanId,
      method,
      verifiedAt: new Date().toISOString(),
      certificate: cert,
      extracted,
      qrDetectedValue,
      integrityConfirmed,
      keyRotatedNotice,
      checks,
      summary,
      notice,
    };

    setReport(builtReport);

    if (user?.uid) {
      const forensicsNote =
        !cert && extracted?.forensics
          ? `External AI check: ${extracted.forensics.verdict} (${extracted.forensics.authenticityScore}/100)`
          : extracted
          ? 'Verified via uploaded document OCR'
          : `Verified via ${method}`;
      void logVerificationRequest({
        userId: user.uid,
        certId: cert?.certId || cleanId,
        method,
        resultStatus: finalStatus,
        certificateTitle: cert?.title || extracted?.certificateTitle || '',
        recipientName: cert?.recipientFullName || extracted?.recipientName || '',
        issuerName: cert?.organizationName || cert?.issuerName || extracted?.issuerName || '',
        notes: forensicsNote,
      }).catch(() => undefined);
    }

    return cert;
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPendingOcrAsset(null);
    setLoading(true);
    setStatusMessage('Looking up trusted issuance record...');
    try {
      await evaluateCertificateId(manualId, 'id');
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Verification check failed.'));
    } finally {
      setLoading(false);
      setStatusMessage('');
    }
  }

  async function handleQrDetected(rawValue: string, method: VerificationMethod = 'qr-scan') {
    setPendingOcrAsset(null);
    setManualId(extractCertificateId(rawValue));
    setLoading(true);
    setStatusMessage('QR code decoded. Checking trusted record...');
    try {
      await evaluateCertificateId(rawValue, method, null, rawValue);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not verify scanned QR code.'));
    } finally {
      setLoading(false);
      setStatusMessage('');
    }
  }

  async function handleQrImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setError('');
    setPendingOcrAsset(null);
    setLoading(true);
    setStatusMessage('Scanning image for QR code...');
    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        setError('No readable QR code was detected in that image. Try uploading it in the Document OCR tab instead.');
        return;
      }
      await handleQrDetected(decoded, 'qr-upload');
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not read QR code from that image.'));
    } finally {
      setLoading(false);
      setStatusMessage('');
    }
  }

  async function handleDocumentUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setError('Unsupported format. Please upload a JPG, JPEG, PNG, WebP, or PDF file.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('File exceeds the 6 MB upload limit.');
      return;
    }

    setError('');
    setReport(null);
    setPendingOcrAsset(null);
    setLoading(true);
    try {
      let qrValue = '';
      let uploadMime = file.type;
      let uploadDataUrl = '';

      if (file.type.startsWith('image/')) {
        setStatusMessage('Preparing image & scanning QR code...');
        const prepared = await prepareImageForVerification(file, 1280);
        qrValue = prepared.qrValue || '';
        uploadMime = prepared.compressedMimeType;
        uploadDataUrl = prepared.compressedDataUrl;

        // Fast path: if a QR code is present and matches a trusted DB record, return immediately (<1s).
        const qrCertId = extractCertificateId(qrValue);
        if (qrCertId) {
          setStatusMessage('QR detected — checking trusted record...');
          const matchedCert = await evaluateCertificateId(qrCertId, 'qr-upload', null, qrValue);
          if (matchedCert) {
            setPendingOcrAsset({
              mimeType: uploadMime,
              dataUrl: uploadDataUrl,
              fileName: file.name,
              qrValue,
            });
            return;
          }
        }
      } else {
        uploadDataUrl = await fileToDataUrl(file);
      }

      setStatusMessage('Analyzing authenticity, fields & signs of editing...');
      const { extracted } = await analyzeUploadedDocument(uploadMime, uploadDataUrl, file.name);

      setStatusMessage('Checking registry records & finalizing report...');
      const candidateId = extractCertificateId(qrValue || extracted.certificateId);
      await evaluateCertificateId(candidateId, 'document-ocr', extracted, qrValue);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Document verification failed.'));
    } finally {
      setLoading(false);
      setStatusMessage('');
    }
  }

  async function handleRunOptionalOcr() {
    if (!pendingOcrAsset) return;
    setError('');
    setLoading(true);
    setStatusMessage('Running OCR text comparison...');
    try {
      const { extracted } = await analyzeUploadedDocument(
        pendingOcrAsset.mimeType,
        pendingOcrAsset.dataUrl,
        pendingOcrAsset.fileName
      );
      const candidateId = extractCertificateId(pendingOcrAsset.qrValue || extracted.certificateId);
      await evaluateCertificateId(candidateId, 'document-ocr', extracted, pendingOcrAsset.qrValue);
      setPendingOcrAsset(null);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'OCR text comparison failed.'));
    } finally {
      setLoading(false);
      setStatusMessage('');
    }
  }

  const content = (
    <div className="space-y-8">
      {/* Method Tabs */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-6">
        <div className="flex items-center gap-1 p-1 bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg w-fit">
          <button
            type="button"
            onClick={() => {
              setActiveMethod('id');
              setError('');
            }}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeMethod === 'id'
                ? 'bg-white text-[#172033] shadow-xs'
                : 'text-[#64748B] hover:text-[#172033]'
            }`}
          >
            QR Code / Certificate ID
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveMethod('upload');
              setError('');
            }}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeMethod === 'upload'
                ? 'bg-white text-[#172033] shadow-xs'
                : 'text-[#64748B] hover:text-[#172033]'
            }`}
          >
            Upload Certificate (OCR)
          </button>
        </div>

        {activeMethod === 'id' ? (
          <div className="space-y-6">
            <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-3 max-w-2xl">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={manualId}
                  onChange={(e) => setManualId(e.target.value)}
                  placeholder="Enter Certificate ID (e.g. VM-2026-XXXXXX) or verification URL"
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                {loading ? 'Checking...' : 'Verify ID'}
              </button>
            </form>

            <div className="pt-5 border-t border-[#E5E7EB] flex flex-wrap items-start gap-4">
              <QrCameraScanner onDetected={(val) => void handleQrDetected(val, 'qr-scan')} />
              <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-[#F7F8FA] border border-[#E5E7EB] text-[#172033] text-sm font-medium rounded-lg cursor-pointer transition-colors">
                <QrCode className="w-4 h-4 text-[#2563EB]" />
                Upload QR Image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/jpg"
                  onChange={(e) => void handleQrImageUpload(e)}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#CBD5E1] hover:border-[#2563EB] rounded-xl p-10 text-center bg-[#F7F8FA]/60 hover:bg-[#2563EB]/[0.02] cursor-pointer transition-colors">
              <div className="w-12 h-12 rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center mb-3">
                <FileUp className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-[#172033]">
                Upload any certificate image or PDF to check authenticity
              </p>
              <p className="text-xs text-[#64748B] mt-1 max-w-md">
                Works with VerifyMe and external certificates from any university, course, or organization (JPG, PNG, WebP, PDF, max 6 MB).
              </p>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => void handleDocumentUpload(e)}
                className="hidden"
              />
            </label>
            <p className="text-xs text-[#64748B] leading-relaxed">
              VerifyMe checks official registry records first, and for any external certificate automatically inspects typography, layout, dates, seals, signatures, and signs of digital editing.
            </p>
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2.5 text-sm text-[#2563EB] pt-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>
              {statusMessage || 'Verifying...'}
              {elapsedSeconds > 0 ? ` (${elapsedSeconds}s)` : ''}
            </span>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-lg bg-[#DC2626]/8 border border-[#DC2626]/20 text-sm text-[#DC2626]">
            {error}
          </div>
        )}
      </div>

      {report && (
        <div className="space-y-4">
          {pendingOcrAsset && !report.extracted && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-4 py-3 text-sm text-[#1E3A8A]">
              <span>Verified instantly from the embedded QR code and trusted database record.</span>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleRunOptionalOcr()}
                className="px-3.5 py-1.5 bg-white hover:bg-[#F8FAFC] border border-[#93C5FD] text-[#1D4ED8] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                Compare printed text (OCR)
              </button>
            </div>
          )}
          <VerificationReportView report={report} />
        </div>
      )}
    </div>
  );

  return (
    <AppShell
      title={embedded ? 'Verify Certificate' : 'Scan & Verify'}
      subtitle="Verify by Certificate ID, live camera QR scan, QR image upload, or PDF/image OCR inspection."
      showBack={!embedded}
      backTo="/"
    >
      {content}
    </AppShell>
  );
}
