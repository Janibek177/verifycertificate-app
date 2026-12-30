import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { signCertificatePayload } from './api';
import {
  generateCertificateId,
  generateId,
  type AbuseReportRecord,
  type AuditLogRecord,
  type CertificateDraft,
  type CertificateHistoryRecord,
  type CertificateRecord,
  type OrganizationMemberRecord,
  type OrganizationRecord,
  type UserProfile,
  type VerificationLogRecord,
  type VerificationMethod,
  type VerificationResultStatus,
} from '../types/verifyme';

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function ensureUserProfile(
  uid: string,
  defaults: {
    firstName: string;
    lastName: string;
    email: string;
    photoURL?: string;
  }
): Promise<UserProfile> {
  const existing = await getUserProfile(uid);
  if (existing) return existing;

  const displayName = `${defaults.firstName} ${defaults.lastName}`.trim() || defaults.email.split('@')[0] || 'User';
  const payload = {
    uid,
    firstName: defaults.firstName.trim().slice(0, 80) || 'User',
    lastName: defaults.lastName.trim().slice(0, 80),
    displayName: displayName.slice(0, 160),
    email: defaults.email.trim().slice(0, 200),
    photoURL: (defaults.photoURL ?? '').slice(0, 500),
    role: 'user' as const,
    plan: 'free' as const,
    bio: '',
    jobTitle: '',
    publicProfile: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid), payload);
    const created = await getDoc(doc(db, 'users', uid));
    return created.data() as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Pick<UserProfile, 'firstName' | 'lastName' | 'displayName' | 'bio' | 'jobTitle' | 'publicProfile'>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      firstName: updates.firstName.trim().slice(0, 80),
      lastName: updates.lastName.trim().slice(0, 80),
      displayName: updates.displayName.trim().slice(0, 160),
      bio: updates.bio.trim().slice(0, 400),
      jobTitle: updates.jobTitle.trim().slice(0, 120),
      publicProfile: Boolean(updates.publicProfile),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function issueCertificate(
  issuerUid: string,
  draft: CertificateDraft,
  isDemo = false
): Promise<CertificateRecord> {
  const certId = generateCertificateId();
  const recipientFullName = `${draft.recipientFirstName.trim()} ${draft.recipientLastName.trim()}`.trim();

  const signed = await signCertificatePayload({
    certId,
    issuerUid,
    issuerName: draft.issuerName.trim(),
    issuerType: draft.issuerType,
    organizationId: draft.organizationId.trim(),
    organizationName: draft.organizationName.trim(),
    recipientFullName,
    title: draft.title.trim(),
    subject: draft.subject.trim(),
    issueDate: draft.issueDate,
    expirationDate: draft.expirationDate.trim(),
  });

  const certDoc: CertificateRecord = {
    certId,
    issuerUid,
    issuerName: draft.issuerName.trim().slice(0, 140),
    issuerType: draft.issuerType,
    organizationId: draft.organizationId.trim().slice(0, 128),
    organizationName: draft.organizationName.trim().slice(0, 140),
    organizationVerified: draft.issuerType === 'organization' ? Boolean(draft.organizationVerified) : false,
    recipientFirstName: draft.recipientFirstName.trim().slice(0, 80),
    recipientLastName: draft.recipientLastName.trim().slice(0, 80),
    recipientFullName: recipientFullName.slice(0, 160),
    recipientUid: '',
    title: draft.title.trim().slice(0, 160),
    subject: draft.subject.trim().slice(0, 100),
    description: draft.description.trim().slice(0, 800),
    achievementDetails: draft.achievementDetails.trim().slice(0, 600),
    issueDate: draft.issueDate,
    expirationDate: draft.expirationDate.trim().slice(0, 10),
    templateId: draft.templateId,
    primaryColor: /^#[0-9a-fA-F]{6}$/.test(draft.primaryColor) ? draft.primaryColor : '#2563EB',
    fontFamily: draft.fontFamily,
    logoDataUrl: draft.logoDataUrl.slice(0, 180000),
    signatureName: draft.signatureName.trim().slice(0, 120),
    signatureDataUrl: draft.signatureDataUrl.slice(0, 180000),
    status: 'active',
    revocationReason: '',
    revokedAt: '',
    signatureHash: signed.signatureHash,
    payloadDigest: signed.payloadDigest,
    revisionCount: 1,
    showPublicDetails: draft.showPublicDetails,
    isDemo,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    const certRef = doc(db, 'certificates', certId);
    batch.set(certRef, certDoc);

    if (draft.recipientEmail.trim()) {
      const privRef = doc(db, 'certificates', certId, 'private', 'recipient');
      batch.set(privRef, {
        issuerUid,
        recipientEmail: draft.recipientEmail.trim().slice(0, 200),
        createdAt: serverTimestamp(),
      });
    }

    const histRef = doc(db, 'certificates', certId, 'history', 'rev-1');
    batch.set(histRef, {
      version: 1,
      action: 'issued',
      actorUid: issuerUid,
      actorName: draft.issuerName.trim().slice(0, 160),
      note: isDemo
        ? 'Demo certificate issued for evaluation purposes.'
        : 'Initial certificate record issued and cryptographically signed.',
      createdAt: serverTimestamp(),
    });

    const auditId = generateId('aud');
    const auditRef = doc(db, 'auditLogs', auditId);
    batch.set(auditRef, {
      logId: auditId,
      actorUid: issuerUid,
      actorName: draft.issuerName.trim().slice(0, 160),
      action: 'CERTIFICATE_ISSUED',
      targetType: 'certificate',
      targetId: certId,
      summary: `Issued "${certDoc.title}" to ${certDoc.recipientFullName}.`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return certDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `certificates/${certId}`);
  }
}

export async function getCertificateById(certId: string): Promise<CertificateRecord | null> {
  const cleanId = certId.trim();
  if (!cleanId || !/^[a-zA-Z0-9_\-]+$/.test(cleanId)) return null;
  const path = `certificates/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'certificates', cleanId));
    return snap.exists() ? (snap.data() as CertificateRecord) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function listIssuedCertificates(uid: string): Promise<CertificateRecord[]> {
  try {
    const q = query(
      collection(db, 'certificates'),
      where('issuerUid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CertificateRecord)
      .sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'certificates');
  }
}

export async function listReceivedCertificates(uid: string): Promise<CertificateRecord[]> {
  try {
    const q = query(
      collection(db, 'certificates'),
      where('recipientUid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CertificateRecord)
      .sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'certificates');
  }
}

export async function listCertificateHistory(certId: string): Promise<CertificateHistoryRecord[]> {
  try {
    const q = query(
      collection(db, 'certificates', certId, 'history'),
      orderBy('version', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as CertificateHistoryRecord) }));
  } catch {
    return [];
  }
}

export async function claimCertificateForUser(certId: string, uid: string): Promise<void> {
  const path = `certificates/${certId}`;
  try {
    await updateDoc(doc(db, 'certificates', certId), {
      recipientUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleCertificatePublicDetails(
  certId: string,
  showPublicDetails: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'certificates', certId), {
      showPublicDetails,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `certificates/${certId}`);
  }
}

export async function revokeCertificate(
  cert: CertificateRecord,
  actorUid: string,
  actorName: string,
  reason: string
): Promise<void> {
  const nextRevision = (cert.revisionCount || 1) + 1;
  const revokedAt = new Date().toISOString();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'certificates', cert.certId), {
      status: 'revoked',
      revocationReason: reason.trim().slice(0, 300) || 'Revoked by issuer.',
      revokedAt,
      revisionCount: nextRevision,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'certificates', cert.certId, 'history', `rev-${nextRevision}`), {
      version: nextRevision,
      action: 'revoked',
      actorUid,
      actorName: actorName.slice(0, 160),
      note: reason.trim().slice(0, 400) || 'Certificate revoked.',
      createdAt: serverTimestamp(),
    });
    const auditId = generateId('aud');
    batch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid,
      actorName: actorName.slice(0, 160),
      action: 'CERTIFICATE_REVOKED',
      targetType: 'certificate',
      targetId: cert.certId,
      summary: `Revoked "${cert.title}" (${cert.certId}).`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `certificates/${cert.certId}`);
  }
}

export async function logVerificationRequest(input: {
  userId: string;
  certId: string;
  method: VerificationMethod;
  resultStatus: VerificationResultStatus;
  certificateTitle: string;
  recipientName: string;
  issuerName: string;
  notes: string;
}): Promise<void> {
  const logId = generateId('vlog');
  try {
    await setDoc(doc(db, 'verificationLogs', logId), {
      logId,
      userId: input.userId,
      certId: input.certId.slice(0, 64),
      method: input.method,
      resultStatus: input.resultStatus,
      certificateTitle: input.certificateTitle.slice(0, 160),
      recipientName: input.recipientName.slice(0, 160),
      issuerName: input.issuerName.slice(0, 140),
      notes: input.notes.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `verificationLogs/${logId}`);
  }
}

export async function listVerificationLogs(uid: string): Promise<VerificationLogRecord[]> {
  try {
    const q = query(
      collection(db, 'verificationLogs'),
      where('userId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as VerificationLogRecord).reverse();
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'verificationLogs');
  }
}

export async function createOrganization(
  owner: UserProfile,
  data: { name: string; description: string; website: string; logoDataUrl: string }
): Promise<OrganizationRecord> {
  const orgId = generateId('org');
  const org: OrganizationRecord = {
    orgId,
    name: data.name.trim().slice(0, 140),
    ownerId: owner.uid,
    description: data.description.trim().slice(0, 600),
    website: data.website.trim().slice(0, 300),
    logoDataUrl: data.logoDataUrl.slice(0, 180000),
    verificationStatus: 'unverified',
    applicationNote: '',
    memberCount: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'organizations', orgId), org);
    batch.set(doc(db, 'organizations', orgId, 'members', owner.uid), {
      userId: owner.uid,
      displayName: owner.displayName.slice(0, 160),
      email: owner.email.slice(0, 200),
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
    return org;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `organizations/${orgId}`);
  }
}

export async function listUserOrganizations(uid: string): Promise<OrganizationRecord[]> {
  try {
    const q = query(collection(db, 'organizations'), where('ownerId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrganizationRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'organizations');
  }
}

export async function applyForOrganizationVerification(
  orgId: string,
  applicationNote: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'organizations', orgId), {
      verificationStatus: 'pending',
      applicationNote: applicationNote.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `organizations/${orgId}`);
  }
}

export async function listOrgMembers(orgId: string): Promise<OrganizationMemberRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'organizations', orgId, 'members'), limit(50)));
    return snap.docs.map((d) => d.data() as OrganizationMemberRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `organizations/${orgId}/members`);
  }
}

export async function submitAbuseReport(input: {
  reporterUid: string;
  certId: string;
  reason: string;
  details: string;
}): Promise<void> {
  const reportId = generateId('rep');
  try {
    await setDoc(doc(db, 'abuseReports', reportId), {
      reportId,
      reporterUid: input.reporterUid,
      certId: input.certId.trim().slice(0, 64),
      reason: input.reason.trim().slice(0, 120),
      details: input.details.trim().slice(0, 600),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `abuseReports/${reportId}`);
  }
}

// -----------------------------------------------------------------
// Super Admin Queries & Actions (guarded by Firestore security rules)
// -----------------------------------------------------------------
export async function adminListAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function adminListAllOrganizations(): Promise<OrganizationRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'organizations'), limit(100)));
    return snap.docs.map((d) => d.data() as OrganizationRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'organizations');
  }
}

export async function adminSetOrganizationStatus(
  orgId: string,
  status: OrganizationRecord['verificationStatus'],
  actorUid: string,
  actorName: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'organizations', orgId), {
      verificationStatus: status,
      updatedAt: serverTimestamp(),
    });
    const auditId = generateId('aud');
    batch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid,
      actorName: actorName.slice(0, 160),
      action: `ORG_${status.toUpperCase()}`,
      targetType: 'organization',
      targetId: orgId,
      summary: `Set organization ${orgId} verification status to ${status}.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `organizations/${orgId}`);
  }
}

export async function adminListAllCertificates(): Promise<CertificateRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'certificates'), limit(100)));
    return snap.docs
      .map((d) => d.data() as CertificateRecord)
      .sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'certificates');
  }
}

export async function adminListAbuseReports(): Promise<AbuseReportRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'abuseReports'), limit(100)));
    return snap.docs.map((d) => d.data() as AbuseReportRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'abuseReports');
  }
}

export async function adminUpdateAbuseReportStatus(
  reportId: string,
  status: AbuseReportRecord['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'abuseReports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `abuseReports/${reportId}`);
  }
}

export async function adminListAuditLogs(): Promise<AuditLogRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'auditLogs'), limit(100)));
    return snap.docs.map((d) => d.data() as AuditLogRecord).reverse();
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }
}
