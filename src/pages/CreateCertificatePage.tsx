import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  ImagePlus,
  Upload,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { CertificatePreview } from '../components/CertificatePreview';
import { QrCodeDisplay } from '../components/QrCodeDisplay';
import { useAuth } from '../context/AuthContext';
import {
  CERTIFICATE_TEMPLATES,
  downloadCertificatePdf,
  downloadCertificatePng,
  draftToRenderable,
} from '../lib/certificateRenderer';
import { compressImageToDataUrl, getFriendlyErrorMessage } from '../lib/api';
import { issueCertificate, listUserOrganizations } from '../lib/firestoreService';
import {
  buildVerificationUrl,
  type CertificateDraft,
  type CertificateFontFamily,
  type CertificateRecord,
  type OrganizationRecord,
} from '../types/verifyme';

const STEPS = [
  { id: 1, label: 'Recipient' },
  { id: 2, label: 'Certificate' },
  { id: 3, label: 'Issuer' },
  { id: 4, label: 'Design' },
  { id: 5, label: 'Generate' },
];

const ACCENT_PRESETS = ['#2563EB', '#1E40AF', '#9A7228', '#172033', '#0F766E', '#7C2D12'];

export function CreateCertificatePage() {
  const { user, profile } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedTemplate = searchParams.get('template');
  const initialTemplateMeta =
    CERTIFICATE_TEMPLATES.find((t) => t.id === requestedTemplate) ||
    CERTIFICATE_TEMPLATES.find((t) => t.id === 'professional-blue')!;
  const [step, setStep] = useState(1);
  const [orgs, setOrgs] = useState<OrganizationRecord[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [generated, setGenerated] = useState<CertificateRecord | null>(null);
  const [downloading, setDownloading] = useState(false);

  const [draft, setDraft] = useState<CertificateDraft>({
    recipientFirstName: '',
    recipientLastName: '',
    recipientEmail: '',
    title: '',
    subject: '',
    description: '',
    achievementDetails: '',
    issueDate: new Date().toISOString().slice(0, 10),
    expirationDate: '',
    issuerName: profile?.displayName || user?.displayName || '',
    issuerType: 'individual',
    organizationId: '',
    organizationName: '',
    organizationVerified: false,
    logoDataUrl: '',
    signatureName: profile?.displayName || user?.displayName || '',
    signatureDataUrl: '',
    templateId: initialTemplateMeta.id,
    primaryColor: initialTemplateMeta.defaultColor,
    fontFamily:
      initialTemplateMeta.id === 'classic-gold' || initialTemplateMeta.id === 'academic-style'
        ? 'serif'
        : 'sans',
    showPublicDetails: true,
  });

  useEffect(() => {
    if (profile?.displayName) {
      setDraft((d) =>
        d.issuerName
          ? d
          : {
              ...d,
              issuerName: profile.displayName,
              signatureName: d.signatureName || profile.displayName,
            }
      );
    }
  }, [profile?.displayName]);

  useEffect(() => {
    if (user?.uid) {
      listUserOrganizations(user.uid)
        .then(setOrgs)
        .catch(() => setOrgs([]));
    }
  }, [user?.uid]);

  const previewRenderable = useMemo(
    () => draftToRenderable(draft, generated?.certId || 'VM-2026-PREVIEW'),
    [draft, generated?.certId]
  );

  function updateField<K extends keyof CertificateDraft>(key: K, value: CertificateDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setError('');
  }

  function validateStep(targetStep: number): boolean {
    if (targetStep === 1) {
      if (!draft.recipientFirstName.trim()) {
        setError('Please enter the recipient’s first name.');
        return false;
      }
      if (draft.recipientEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.recipientEmail.trim())) {
        setError('Please enter a valid recipient email address or leave it blank.');
        return false;
      }
    }
    if (targetStep === 2) {
      if (draft.title.trim().length < 2) {
        setError('Please enter a certificate title.');
        return false;
      }
      if (!draft.subject.trim()) {
        setError('Please enter a subject or category.');
        return false;
      }
      if (draft.description.trim().length < 5) {
        setError('Please enter a short description of the achievement.');
        return false;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.issueDate)) {
        setError('Please choose a valid issue date.');
        return false;
      }
      if (draft.expirationDate && draft.expirationDate < draft.issueDate) {
        setError('Expiration date cannot be earlier than the issue date.');
        return false;
      }
    }
    if (targetStep === 3) {
      if (!draft.issuerName.trim()) {
        setError('Please enter the issuer name.');
        return false;
      }
      if (draft.issuerType === 'organization' && !draft.organizationName.trim()) {
        setError('Please provide an organization name or switch issuer type to Individual.');
        return false;
      }
    }
    setError('');
    return true;
  }

  function handleNext() {
    if (validateStep(step)) {
      setStep((s) => Math.min(5, s + 1));
    }
  }

  async function handleImageUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoDataUrl' | 'signatureDataUrl'
  ) {
    const input = e.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      setError('Please upload a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Image must be smaller than 4 MB.');
      return;
    }
    try {
      const compressed = await compressImageToDataUrl(file, field === 'logoDataUrl' ? 320 : 380);
      updateField(field, compressed);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to process image.'));
    }
  }

  async function handleGenerate() {
    if (!user) return;
    if (!validateStep(1) || !validateStep(2) || !validateStep(3)) return;

    setSubmitting(true);
    setError('');
    try {
      const cert = await issueCertificate(user.uid, draft, false);
      setGenerated(cert);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Failed to generate certificate.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDownloadPdf(cert: CertificateRecord) {
    setDownloading(true);
    setError('');
    try {
      await downloadCertificatePdf(cert);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to prepare PDF.'));
    } finally {
      setDownloading(false);
    }
  }

  async function handleDownloadPng(cert: CertificateRecord) {
    setError('');
    try {
      await downloadCertificatePng(cert);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to prepare PNG image.'));
    }
  }

  function handleSelectOrg(orgId: string) {
    if (!orgId) {
      setDraft((d) => ({
        ...d,
        organizationId: '',
        organizationName: '',
        organizationVerified: false,
      }));
      return;
    }
    const found = orgs.find((o) => o.orgId === orgId);
    if (!found) return;
    setDraft((d) => ({
      ...d,
      issuerType: 'organization',
      organizationId: found.orgId,
      organizationName: found.name,
      organizationVerified: found.verificationStatus === 'verified',
      logoDataUrl: d.logoDataUrl || found.logoDataUrl || '',
    }));
  }

  if (generated) {
    const verifyUrl = buildVerificationUrl(generated.certId);
    return (
      <DashboardLayout
        title="Certificate Issued"
        subtitle="Your certificate has been saved, cryptographically signed, and assigned a unique QR verification link."
      >
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-6">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#172033]">{generated.title}</h2>
                <p className="text-sm text-[#64748B] mt-0.5">
                  Awarded to <span className="font-medium text-[#172033]">{generated.recipientFullName}</span> ·{' '}
                  <span className="font-mono text-xs tabular-nums">{generated.certId}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleDownloadPdf(generated)}
                disabled={downloading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium rounded-lg transition-colors"
              >
                <Download className="w-4 h-4" />
                {downloading ? 'Preparing PDF...' : 'Download PDF'}
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadPng(generated)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-[#F7F8FA] border border-[#E5E7EB] text-[#172033] text-sm font-medium rounded-lg"
              >
                PNG
              </button>
              <Link
                to={`/verify/${generated.certId}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-[#F7F8FA] border border-[#E5E7EB] text-[#172033] text-sm font-medium rounded-lg"
              >
                Verification Page
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8">
              <CertificatePreview certificate={generated} />
            </div>
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-5 flex flex-col items-center">
                <p className="text-xs font-semibold text-[#172033] mb-3">Unique QR Code</p>
                <QrCodeDisplay certId={generated.certId} size={170} />
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <span className="text-[#64748B] block mb-0.5">Public Verification URL</span>
                  <span className="font-mono text-[#172033] break-all">{verifyUrl}</span>
                </div>
                <div>
                  <span className="text-[#64748B] block mb-0.5">SHA-256 Payload Digest</span>
                  <span className="font-mono text-[#172033] break-all">{generated.payloadDigest.slice(0, 32)}…</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setGenerated(null);
                  setStep(1);
                  setDraft((d) => ({
                    ...d,
                    recipientFirstName: '',
                    recipientLastName: '',
                    recipientEmail: '',
                  }));
                }}
                className="w-full py-2.5 px-4 bg-white hover:bg-[#F7F8FA] border border-[#E5E7EB] text-[#172033] text-sm font-medium rounded-lg"
              >
                Issue Another Certificate
              </button>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Create Certificate"
      subtitle="Follow five steps to design, sign, and issue a verifiable digital certificate with a unique QR code and PDF."
    >
      {/* Stepper */}
      <div className="mb-6 bg-white border border-[#E5E7EB] rounded-xl p-2 flex items-center gap-1 overflow-x-auto">
        {STEPS.map((s) => {
          const active = s.id === step;
          const completed = s.id < step;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (s.id < step || validateStep(step)) setStep(s.id);
              }}
              className={`flex-1 min-w-[96px] py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#2563EB] text-white'
                  : completed
                  ? 'bg-[#2563EB]/10 text-[#2563EB]'
                  : 'text-[#64748B] hover:bg-[#F7F8FA]'
              }`}
            >
              {s.id}. {s.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form Panel */}
        <div className="xl:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-[#DC2626]/8 border border-[#DC2626]/20 text-xs text-[#DC2626]">
              {error}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#172033]">Recipient Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#172033] mb-1.5">First Name *</label>
                  <input
                    type="text"
                    value={draft.recipientFirstName}
                    onChange={(e) => updateField('recipientFirstName', e.target.value)}
                    placeholder="Elena"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172033] mb-1.5">Last Name</label>
                  <input
                    type="text"
                    value={draft.recipientLastName}
                    onChange={(e) => updateField('recipientLastName', e.target.value)}
                    placeholder="Rostova"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">
                  Recipient Email (optional, kept private)
                </label>
                <input
                  type="email"
                  value={draft.recipientEmail}
                  onChange={(e) => updateField('recipientEmail', e.target.value)}
                  placeholder="elena@example.com"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
                <p className="text-xs text-[#64748B] mt-1.5">
                  Stored securely in a private subcollection. Never displayed on the public verification page.
                </p>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#172033]">Certificate Information</h2>
              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">Certificate Title *</label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder="IT Course Completion"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">Subject / Category *</label>
                <input
                  type="text"
                  value={draft.subject}
                  onChange={(e) => updateField('subject', e.target.value)}
                  placeholder="Information Technology"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">Description *</label>
                <textarea
                  rows={3}
                  value={draft.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  placeholder="Successfully completed an IT course and demonstrated knowledge of HTML, CSS, and JavaScript."
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">
                  Achievement Details (optional)
                </label>
                <input
                  type="text"
                  value={draft.achievementDetails}
                  onChange={(e) => updateField('achievementDetails', e.target.value)}
                  placeholder="120 coursework hours · Distinction grade"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#172033] mb-1.5">Issue Date *</label>
                  <input
                    type="date"
                    value={draft.issueDate}
                    onChange={(e) => updateField('issueDate', e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172033] mb-1.5">
                    Expiration Date (optional)
                  </label>
                  <input
                    type="date"
                    value={draft.expirationDate}
                    onChange={(e) => updateField('expirationDate', e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#172033]">Issuer Information</h2>
              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">Issuer Type</label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#F7F8FA] rounded-lg border border-[#E5E7EB]">
                  {(['individual', 'organization'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        updateField('issuerType', t);
                        if (t === 'individual') {
                          setDraft((d) => ({
                            ...d,
                            organizationId: '',
                            organizationName: '',
                            organizationVerified: false,
                          }));
                        }
                      }}
                      className={`py-2 px-3 rounded-md text-xs font-semibold capitalize transition-colors ${
                        draft.issuerType === t
                          ? 'bg-white text-[#172033] shadow-xs'
                          : 'text-[#64748B] hover:text-[#172033]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {draft.issuerType === 'organization' && (
                <div className="space-y-3">
                  {orgs.length > 0 && (
                    <div>
                      <label className="block text-xs font-medium text-[#172033] mb-1.5">
                        Select Your Organization
                      </label>
                      <select
                        value={draft.organizationId}
                        onChange={(e) => handleSelectOrg(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
                      >
                        <option value="">Custom unverified organization</option>
                        {orgs.map((o) => (
                          <option key={o.orgId} value={o.orgId}>
                            {o.name} ({o.verificationStatus === 'verified' ? 'Verified' : o.verificationStatus})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-[#172033] mb-1.5">
                      Organization Name *
                    </label>
                    <input
                      type="text"
                      value={draft.organizationName}
                      onChange={(e) => updateField('organizationName', e.target.value)}
                      placeholder="Northstar Academy"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
                    />
                    <p className="text-xs text-[#64748B] mt-1">
                      {draft.organizationVerified
                        ? 'Approved Verified Organization badge will be displayed.'
                        : 'Displayed as an unverified organization until approved by an administrator.'}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">
                  Signatory / Issuer Name *
                </label>
                <input
                  type="text"
                  value={draft.issuerName}
                  onChange={(e) => updateField('issuerName', e.target.value)}
                  placeholder="Dr. Marcus Hale"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172033] mb-1.5">
                  Signature Label (if no image uploaded)
                </label>
                <input
                  type="text"
                  value={draft.signatureName}
                  onChange={(e) => updateField('signatureName', e.target.value)}
                  placeholder="Marcus Hale"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="flex items-center justify-center gap-2 px-3 py-2.5 bg-[#F7F8FA] hover:bg-[#EEF2F6] border border-dashed border-[#CBD5E1] rounded-lg text-xs font-medium text-[#172033] cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#2563EB]" />
                  <span>{draft.logoDataUrl ? 'Replace Logo' : 'Upload Logo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={(e) => void handleImageUpload(e, 'logoDataUrl')}
                    className="hidden"
                  />
                </label>

                <label className="flex items-center justify-center gap-2 px-3 py-2.5 bg-[#F7F8FA] hover:bg-[#EEF2F6] border border-dashed border-[#CBD5E1] rounded-lg text-xs font-medium text-[#172033] cursor-pointer">
                  <Upload className="w-4 h-4 text-[#2563EB]" />
                  <span>{draft.signatureDataUrl ? 'Replace Signature' : 'Upload Signature'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={(e) => void handleImageUpload(e, 'signatureDataUrl')}
                    className="hidden"
                  />
                </label>
              </div>
              {(draft.logoDataUrl || draft.signatureDataUrl) && (
                <div className="flex items-center gap-4 text-xs">
                  {draft.logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => updateField('logoDataUrl', '')}
                      className="text-[#DC2626] hover:underline"
                    >
                      Remove Logo
                    </button>
                  )}
                  {draft.signatureDataUrl && (
                    <button
                      type="button"
                      onClick={() => updateField('signatureDataUrl', '')}
                      className="text-[#DC2626] hover:underline"
                    >
                      Remove Signature
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-[#172033]">Design Selection</h2>
              <div className="space-y-2">
                {CERTIFICATE_TEMPLATES.map((tpl) => {
                  const selected = draft.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setDraft((d) => ({
                          ...d,
                          templateId: tpl.id,
                          primaryColor: tpl.defaultColor,
                          fontFamily:
                            tpl.id === 'classic-gold' || tpl.id === 'academic-style'
                              ? 'serif'
                              : 'sans',
                        }));
                      }}
                      className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                        selected
                          ? 'border-[#2563EB] bg-[#2563EB]/5'
                          : 'border-[#E5E7EB] hover:bg-[#F7F8FA]'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#172033]">{tpl.name}</p>
                        <p className="text-xs text-[#64748B]">{tpl.description}</p>
                      </div>
                      <span
                        className="w-6 h-6 rounded-md border border-black/10 shrink-0"
                        style={{ backgroundColor: tpl.previewAccent }}
                      />
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172033] mb-2">Accent Color</label>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateField('primaryColor', hex)}
                      className={`w-8 h-8 rounded-lg border-2 transition-transform ${
                        draft.primaryColor.toLowerCase() === hex.toLowerCase()
                          ? 'border-[#172033] scale-105'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Set color ${hex}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={draft.primaryColor}
                    onChange={(e) => updateField('primaryColor', e.target.value)}
                    className="w-8 h-8 rounded-lg cursor-pointer border border-[#E5E7EB]"
                    aria-label="Custom accent color"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172033] mb-2">Typography</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['sans', 'serif', 'editorial'] as CertificateFontFamily[]).map((font) => (
                    <button
                      key={font}
                      type="button"
                      onClick={() => updateField('fontFamily', font)}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold capitalize ${
                        draft.fontFamily === font
                          ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB]'
                          : 'border-[#E5E7EB] text-[#64748B] hover:bg-[#F7F8FA]'
                      }`}
                    >
                      {font}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#172033]">Review &amp; Generate</h2>
              <dl className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB] text-sm">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Recipient</dt>
                  <dd className="font-medium text-[#172033] text-right">
                    {`${draft.recipientFirstName} ${draft.recipientLastName}`.trim() || '—'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Title</dt>
                  <dd className="font-medium text-[#172033] text-right">{draft.title || '—'}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Issuer</dt>
                  <dd className="font-medium text-[#172033] text-right">
                    {draft.issuerType === 'organization' && draft.organizationName
                      ? `${draft.organizationName} (${draft.organizationVerified ? 'Verified Org' : 'Unverified Org'})`
                      : `${draft.issuerName} (Individual)`}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Issue Date</dt>
                  <dd className="font-medium text-[#172033] tabular-nums">{draft.issueDate}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Template</dt>
                  <dd className="font-medium text-[#172033] capitalize">
                    {draft.templateId.replace('-', ' ')}
                  </dd>
                </div>
              </dl>

              <label className="flex items-start gap-2.5 pt-1 text-xs text-[#64748B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showPublicDetails}
                  onChange={(e) => updateField('showPublicDetails', e.target.checked)}
                  className="mt-0.5 rounded border-[#CBD5E1] text-[#2563EB]"
                />
                <span>Show achievement description &amp; details on the public verification page.</span>
              </label>

              <p className="text-xs text-[#64748B] leading-relaxed">
                Generating creates a unique certificate ID, signs the payload cryptographically, records issuance in audit history, and prepares a scannable QR code and PDF.
              </p>
            </div>
          )}

          {/* Wizard Navigation */}
          <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#172033] bg-white hover:bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>

            {step < 5 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors disabled:opacity-60"
              >
                {submitting ? 'Generating...' : 'Generate Certificate'}
              </button>
            )}
          </div>
        </div>

        {/* Live Preview Panel */}
        <div className="xl:col-span-7 space-y-3 xl:sticky xl:top-24">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-semibold text-[#172033]">Live Preview</h3>
            <span className="text-xs text-[#64748B]">A4 Landscape · 2000 × 1414</span>
          </div>
          <CertificatePreview certificate={previewRenderable} />
          <p className="text-xs text-[#64748B] px-1">
            Final generated PDF includes the live QR verification code linked to this certificate’s unique ID.
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}
