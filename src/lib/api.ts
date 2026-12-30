import jsQR from 'jsqr';
import type { OcrExtractionResult } from '../types/verifyme';

export interface SignPayloadInput {
  certId: string;
  issuerUid: string;
  issuerName: string;
  issuerType: 'individual' | 'organization';
  organizationId: string;
  organizationName: string;
  recipientFullName: string;
  title: string;
  subject: string;
  issueDate: string;
  expirationDate: string;
}

export async function signCertificatePayload(
  payload: SignPayloadInput
): Promise<{ payloadDigest: string; signatureHash: string }> {
  const res = await fetch('/api/certificates/sign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Could not generate cryptographic signature.');
  }
  return data;
}

export async function verifyCertificateSignature(
  payload: SignPayloadInput & { payloadDigest: string; signatureHash: string }
): Promise<{
  digestMatches: boolean;
  signatureMatches: boolean;
  integrityConfirmed: boolean;
  keyRotatedNotice: boolean;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch('/api/certificates/verify-signature', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not verify cryptographic signature.');
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export async function analyzeUploadedDocument(
  mimeType: string,
  base64Data: string,
  fileName: string
): Promise<{ extracted: OcrExtractionResult; notice: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 28_000);
  try {
    const res = await fetch('/api/verify/analyze-document', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mimeType, base64Data, fileName }),
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Document OCR analysis failed.');
    }
    return data;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Verification took too long. Try a clearer photo or enter the Certificate ID directly.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses an uploaded image file to a safe data URL under maxLength chars for Firestore storage.
 */
export async function compressImageToDataUrl(file: File, maxDimension = 420): Promise<string> {
  const raw = await fileToDataUrl(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const result = canvas.toDataURL('image/png', 0.9);
      if (result.length > 170000) {
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      } else {
        resolve(result);
      }
    };
    img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
    img.src = raw;
  });
}

/**
 * Single-pass helper: loads an image once, resizes to max 1280px, scans for a QR code,
 * and returns a compact JPEG data URL (~100-250 KB) for fast OCR upload.
 */
export async function prepareImageForVerification(
  file: File,
  maxDimension = 1280
): Promise<{ qrValue: string | null; compressedDataUrl: string; compressedMimeType: string }> {
  const raw = await fileToDataUrl(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ qrValue: null, compressedDataUrl: raw, compressedMimeType: file.type });
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      let qrValue: string | null = null;
      try {
        const imageData = ctx.getImageData(0, 0, width, height);
        const fastCode = jsQR(imageData.data, width, height, { inversionAttempts: 'dontInvert' });
        qrValue =
          fastCode?.data ??
          jsQR(imageData.data, width, height, { inversionAttempts: 'onlyInvert' })?.data ??
          null;
      } catch {
        qrValue = null;
      }

      const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
      resolve({
        qrValue,
        compressedDataUrl,
        compressedMimeType: 'image/jpeg',
      });
    };
    img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
    img.src = raw;
  });
}

/**
 * Attempts to decode a QR code from an image File using jsQR.
 */
export async function decodeQrFromImageFile(file: File): Promise<string | null> {
  if (!file.type.startsWith('image/')) return null;
  try {
    const { qrValue } = await prepareImageForVerification(file, 1280);
    return qrValue;
  } catch {
    return null;
  }
}

/**
 * Extracts a certificate ID from a raw ID string or full verification URL.
 */
export function extractCertificateId(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const segments = url.pathname.split('/').filter(Boolean);
      const verifyIdx = segments.indexOf('verify');
      if (verifyIdx >= 0 && segments[verifyIdx + 1]) {
        return decodeURIComponent(segments[verifyIdx + 1]).trim().toUpperCase();
      }
      return decodeURIComponent(segments[segments.length - 1] ?? '').trim().toUpperCase();
    }
  } catch {
    // Fall back to regex parsing
  }
  const vmMatch = trimmed.match(/VM-\d{4}-[A-Z0-9]{4,}/i);
  if (vmMatch) return vmMatch[0].toUpperCase();
  return trimmed.replace(/[^a-zA-Z0-9_\-]/g, '');
}

/**
 * Converts structured Firestore JSON errors or generic thrown values into readable UI messages.
 */
export function getFriendlyErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (!raw) return fallback;
  if (raw.startsWith('{') && raw.includes('operationType')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string };
      const inner = (parsed.error || '').toLowerCase();
      if (inner.includes('permission')) {
        return 'Permission denied by Firestore security rules. Please make sure rules are configured for your Firebase project.';
      }
      if (inner.includes('offline') || inner.includes('unavailable')) {
        return 'Database is currently unreachable. Please check your internet connection.';
      }
      if (parsed.error) return parsed.error;
    } catch {
      return fallback;
    }
  }
  return raw;
}
