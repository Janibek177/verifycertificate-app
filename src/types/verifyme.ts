export type UserRole = 'user' | 'admin';
export type SubscriptionPlan = 'free' | 'pro' | 'business' | 'enterprise';
export type OrgVerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';
export type OrgMemberRole = 'owner' | 'admin' | 'issuer';
export type IssuerType = 'individual' | 'organization';
export type CertificateTemplateId =
  | 'classic-gold'
  | 'modern-minimal'
  | 'professional-blue'
  | 'elegant-dark'
  | 'academic-style';
export type CertificateFontFamily = 'serif' | 'sans' | 'editorial';
export type CertificateRecordStatus = 'active' | 'revoked';
export type VerificationResultStatus =
  | 'VERIFIED'
  | 'REVOKED'
  | 'EXPIRED'
  | 'UNVERIFIED'
  | 'NOT_FOUND';
export type VerificationMethod = 'id' | 'qr-scan' | 'qr-upload' | 'document-ocr';
export type CheckMatchState = 'Matched' | 'Not Matched' | 'Not Verified';

export interface UserProfile {
  uid: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: UserRole;
  plan: SubscriptionPlan;
  bio: string;
  jobTitle: string;
  publicProfile: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrganizationRecord {
  orgId: string;
  name: string;
  ownerId: string;
  description: string;
  website: string;
  logoDataUrl: string;
  verificationStatus: OrgVerificationStatus;
  applicationNote: string;
  memberCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrganizationMemberRecord {
  userId: string;
  displayName: string;
  email: string;
  role: OrgMemberRole;
  joinedAt?: unknown;
}

export interface CertificateRecord {
  certId: string;
  issuerUid: string;
  issuerName: string;
  issuerType: IssuerType;
  organizationId: string;
  organizationName: string;
  organizationVerified: boolean;
  recipientFirstName: string;
  recipientLastName: string;
  recipientFullName: string;
  recipientUid: string;
  title: string;
  subject: string;
  description: string;
  achievementDetails: string;
  issueDate: string;
  expirationDate: string;
  templateId: CertificateTemplateId;
  primaryColor: string;
  fontFamily: CertificateFontFamily;
  logoDataUrl: string;
  signatureName: string;
  signatureDataUrl: string;
  status: CertificateRecordStatus;
  revocationReason: string;
  revokedAt: string;
  signatureHash: string;
  payloadDigest: string;
  revisionCount: number;
  showPublicDetails: boolean;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CertificateHistoryRecord {
  id?: string;
  version: number;
  action: 'issued' | 'updated' | 'revoked' | 'reinstated';
  actorUid: string;
  actorName: string;
  note: string;
  createdAt?: unknown;
}

export interface VerificationLogRecord {
  logId: string;
  userId: string;
  certId: string;
  method: VerificationMethod;
  resultStatus: VerificationResultStatus;
  certificateTitle: string;
  recipientName: string;
  issuerName: string;
  notes: string;
  createdAt?: unknown;
}

export interface AbuseReportRecord {
  reportId: string;
  reporterUid: string;
  certId: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogRecord {
  logId: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export type ExternalForensicsVerdict =
  | 'LIKELY_AUTHENTIC'
  | 'NEEDS_REVIEW'
  | 'SUSPICIOUS'
  | 'NOT_A_CERTIFICATE';

export interface ExternalForensicsSignal {
  label: string;
  status: 'pass' | 'warning' | 'fail';
  detail: string;
}

export interface ExternalForensicsReport {
  verdict: ExternalForensicsVerdict;
  authenticityScore: number;
  summary: string;
  officialVerifyHint: string;
  signals: ExternalForensicsSignal[];
}

export interface OcrExtractionResult {
  extractedText: string;
  recipientName: string;
  certificateTitle: string;
  issuerName: string;
  certificateId: string;
  issueDate: string;
  expirationDate: string;
  hasVisibleQrCode: boolean;
  hasVisibleSignature: boolean;
  hasVisibleSeal: boolean;
  externalVerifyUrl?: string;
  documentObservations: string;
  forensics?: ExternalForensicsReport;
}

export interface VerificationFieldCheck {
  label: string;
  extractedValue: string;
  recordValue: string;
  state: CheckMatchState;
}

export interface VerificationReport {
  status: VerificationResultStatus;
  certId: string;
  method: VerificationMethod;
  verifiedAt: string;
  certificate: CertificateRecord | null;
  extracted: OcrExtractionResult | null;
  qrDetectedValue: string;
  integrityConfirmed: boolean | null;
  keyRotatedNotice: boolean;
  checks: VerificationFieldCheck[];
  summary: string;
  notice: string;
}

export interface CertificateDraft {
  recipientFirstName: string;
  recipientLastName: string;
  recipientEmail: string;
  title: string;
  subject: string;
  description: string;
  achievementDetails: string;
  issueDate: string;
  expirationDate: string;
  issuerName: string;
  issuerType: IssuerType;
  organizationId: string;
  organizationName: string;
  organizationVerified: boolean;
  logoDataUrl: string;
  signatureName: string;
  signatureDataUrl: string;
  templateId: CertificateTemplateId;
  primaryColor: string;
  fontFamily: CertificateFontFamily;
  showPublicDetails: boolean;
}

export function getEffectiveCertificateStatus(
  cert: Pick<CertificateRecord, 'status' | 'expirationDate'>
): 'VERIFIED' | 'REVOKED' | 'EXPIRED' {
  if (cert.status === 'revoked') return 'REVOKED';
  if (cert.expirationDate && /^\d{4}-\d{2}-\d{2}$/.test(cert.expirationDate)) {
    const today = new Date().toISOString().slice(0, 10);
    if (cert.expirationDate < today) {
      return 'EXPIRED';
    }
  }
  return 'VERIFIED';
}

export function formatDisplayDate(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'string') {
    const parsed = new Date(value.includes('T') ? value : `${value}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return value;
    return parsed.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  return '—';
}

export function generateCertificateId(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `VM-${year}-${suffix}`;
}

export function generateId(prefix = 'id'): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}-${hex}`;
}

export function buildVerificationUrl(certId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/verify/${encodeURIComponent(certId)}`;
}
