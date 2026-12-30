import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import type { CertificateDraft, CertificateRecord, CertificateTemplateId } from '../types/verifyme';
import { buildVerificationUrl, formatDisplayDate } from '../types/verifyme';

export interface TemplateMeta {
  id: CertificateTemplateId;
  name: string;
  description: string;
  defaultColor: string;
  previewBg: string;
  previewAccent: string;
}

export const CERTIFICATE_TEMPLATES: TemplateMeta[] = [
  {
    id: 'classic-gold',
    name: 'Classic Gold',
    description: 'Archival ivory border with warm gilt detailing and serif authority.',
    defaultColor: '#9A7228',
    previewBg: '#FCFBF7',
    previewAccent: '#9A7228',
  },
  {
    id: 'modern-minimal',
    name: 'Modern Minimal',
    description: 'Swiss editorial white canvas with sharp alignment and calm typography.',
    defaultColor: '#2563EB',
    previewBg: '#FFFFFF',
    previewAccent: '#2563EB',
  },
  {
    id: 'professional-blue',
    name: 'Professional Blue',
    description: 'Executive cobalt header band tailored for corporate credentials.',
    defaultColor: '#1E40AF',
    previewBg: '#FFFFFF',
    previewAccent: '#1E40AF',
  },
  {
    id: 'elegant-dark',
    name: 'Elegant Dark',
    description: 'Deep slate surface with crisp light typography and subtle metallic framing.',
    defaultColor: '#D4AF37',
    previewBg: '#0F172A',
    previewAccent: '#D4AF37',
  },
  {
    id: 'academic-style',
    name: 'Academic Style',
    description: 'Formal double-ruled university frame with classical registrar seal.',
    defaultColor: '#172033',
    previewBg: '#FAF9F6',
    previewAccent: '#172033',
  },
];

export type RenderableCertificate = Pick<
  CertificateRecord,
  | 'title'
  | 'subject'
  | 'description'
  | 'achievementDetails'
  | 'recipientFullName'
  | 'issuerName'
  | 'issuerType'
  | 'organizationName'
  | 'organizationVerified'
  | 'issueDate'
  | 'expirationDate'
  | 'templateId'
  | 'primaryColor'
  | 'fontFamily'
  | 'logoDataUrl'
  | 'signatureName'
  | 'signatureDataUrl'
> & {
  certId: string;
  status?: 'active' | 'revoked';
};

export function draftToRenderable(draft: CertificateDraft, certId = 'VM-PREVIEW'): RenderableCertificate {
  const fullName = `${draft.recipientFirstName} ${draft.recipientLastName}`.trim() || 'Recipient Name';
  return {
    certId,
    title: draft.title || 'Certificate Title',
    subject: draft.subject || 'Subject / Category',
    description:
      draft.description || 'Successfully completed the program and met all issuer requirements.',
    achievementDetails: draft.achievementDetails,
    recipientFullName: fullName,
    issuerName: draft.issuerName || 'Issuer Name',
    issuerType: draft.issuerType,
    organizationName: draft.organizationName,
    organizationVerified: draft.organizationVerified,
    issueDate: draft.issueDate || new Date().toISOString().slice(0, 10),
    expirationDate: draft.expirationDate,
    templateId: draft.templateId,
    primaryColor: draft.primaryColor,
    fontFamily: draft.fontFamily,
    logoDataUrl: draft.logoDataUrl,
    signatureName: draft.signatureName || draft.issuerName || 'Authorized Signatory',
    signatureDataUrl: draft.signatureDataUrl,
    status: 'active',
  };
}

export async function generateQrDataUrl(certId: string, size = 360): Promise<string> {
  const url = buildVerificationUrl(certId);
  return QRCode.toDataURL(url, {
    width: size,
    margin: 1,
    color: {
      dark: '#172033',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function resolveDisplayFont(fontFamily: CertificateRecord['fontFamily']): string {
  if (fontFamily === 'serif' || fontFamily === 'editorial') {
    return '"Playfair Display", Georgia, Cambria, serif';
  }
  return '"Plus Jakarta Sans", "DM Sans", ui-sans-serif, system-ui, sans-serif';
}

/**
 * Renders a crisp high-resolution A4-landscape certificate (2000 x 1414) onto an HTML Canvas.
 */
export async function renderCertificateCanvas(
  cert: RenderableCertificate
): Promise<HTMLCanvasElement> {
  const W = 2000;
  const H = 1414;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas renderer.');
  }

  const qrUrl = await generateQrDataUrl(cert.certId, 320);
  const [qrImg, logoImg, sigImg] = await Promise.all([
    loadImage(qrUrl),
    loadImage(cert.logoDataUrl),
    loadImage(cert.signatureDataUrl),
  ]);

  const isDark = cert.templateId === 'elegant-dark';
  const accent = cert.primaryColor || '#2563EB';
  const ink = isDark ? '#F8FAFC' : '#172033';
  const muted = isDark ? '#94A3B8' : '#64748B';
  const bgMap: Record<CertificateTemplateId, string> = {
    'classic-gold': '#FCFBF7',
    'modern-minimal': '#FFFFFF',
    'professional-blue': '#FFFFFF',
    'elegant-dark': '#0F172A',
    'academic-style': '#FAF9F6',
  };

  ctx.fillStyle = bgMap[cert.templateId];
  ctx.fillRect(0, 0, W, H);

  const displayFont = resolveDisplayFont(cert.fontFamily);
  const bodyFont = '"DM Sans", ui-sans-serif, system-ui, sans-serif';
  const monoFont = '"JetBrains Mono", ui-monospace, monospace';

  // Template-specific framing geometry
  if (cert.templateId === 'classic-gold') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(56, 56, W - 112, H - 112);
    ctx.lineWidth = 2;
    ctx.strokeRect(76, 76, W - 152, H - 152);
    // Corner accents
    const corners = [
      [56, 56],
      [W - 56, 56],
      [56, H - 56],
      [W - 56, H - 56],
    ];
    ctx.fillStyle = accent;
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cert.templateId === 'modern-minimal') {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, W, 14);
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 56, W - 96, H - 104);
  } else if (cert.templateId === 'professional-blue') {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, W, 220);
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 2;
    ctx.strokeRect(44, 250, W - 88, H - 294);
  } else if (cert.templateId === 'elegant-dark') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(56, 56, W - 112, H - 112);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(80, 80, W - 160, H - 160);
  } else if (cert.templateId === 'academic-style') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(54, 54, W - 108, H - 108);
    ctx.lineWidth = 2;
    ctx.strokeRect(82, 82, W - 164, H - 164);
    // Corner squares
    const sq = 22;
    ctx.fillStyle = accent;
    ctx.fillRect(71, 71, sq, sq);
    ctx.fillRect(W - 93, 71, sq, sq);
    ctx.fillRect(71, H - 93, sq, sq);
    ctx.fillRect(W - 93, H - 93, sq, sq);
  }

  // Header brand + logo area
  const isProfBlue = cert.templateId === 'professional-blue';
  const isMinimal = cert.templateId === 'modern-minimal';

  if (isMinimal) {
    ctx.textAlign = 'left';
    if (logoImg) {
      const maxH = 72;
      const ratio = logoImg.width / logoImg.height;
      const drawW = Math.min(200, maxH * ratio);
      const drawH = drawW / ratio;
      ctx.drawImage(logoImg, 130, 130, drawW, drawH);
      ctx.fillStyle = ink;
      ctx.font = `700 28px ${displayFont}`;
      ctx.fillText('VerifyMe', 130 + drawW + 24, 174);
    } else {
      ctx.fillStyle = accent;
      ctx.fillRect(130, 136, 40, 40);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 22px ${bodyFont}`;
      ctx.textAlign = 'center';
      ctx.fillText('V', 150, 164);
      ctx.textAlign = 'left';
      ctx.fillStyle = ink;
      ctx.font = `700 30px ${displayFont}`;
      ctx.fillText('VerifyMe', 188, 167);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = muted;
    ctx.font = `500 20px ${monoFont}`;
    ctx.fillText(cert.certId, W - 130, 166);

    // Thin divider
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(130, 230);
    ctx.lineTo(W - 130, 230);
    ctx.stroke();

    // Left-aligned Swiss body
    ctx.textAlign = 'left';
    ctx.fillStyle = accent;
    ctx.font = `600 22px ${bodyFont}`;
    ctx.fillText(cert.subject, 130, 340);

    ctx.fillStyle = ink;
    ctx.font = `700 72px ${displayFont}`;
    const titleLines = wrapText(ctx, cert.title, W - 260).slice(0, 2);
    let y = 430;
    for (const line of titleLines) {
      ctx.fillText(line, 130, y);
      y += 84;
    }

    ctx.fillStyle = muted;
    ctx.font = `400 26px ${bodyFont}`;
    ctx.fillText('Awarded to', 130, y + 36);

    ctx.fillStyle = ink;
    ctx.font = `700 66px ${displayFont}`;
    ctx.fillText(cert.recipientFullName, 130, y + 114, W - 260);

    ctx.fillStyle = muted;
    ctx.font = `400 28px ${bodyFont}`;
    const descLines = wrapText(ctx, cert.description, 1280).slice(0, 3);
    let dy = y + 190;
    for (const line of descLines) {
      ctx.fillText(line, 130, dy);
      dy += 42;
    }

    if (cert.achievementDetails) {
      ctx.fillStyle = '#475569';
      ctx.font = `500 22px ${bodyFont}`;
      const achLines = wrapText(ctx, cert.achievementDetails, 1280).slice(0, 2);
      dy += 18;
      for (const line of achLines) {
        ctx.fillText(line, 130, dy);
        dy += 34;
      }
    }
  } else {
    // Centered classical/executive/academic/dark templates
    ctx.textAlign = 'center';

    const headerY = isProfBlue ? 115 : 175;
    if (logoImg) {
      const maxH = 84;
      const ratio = logoImg.width / logoImg.height;
      const drawW = Math.min(260, maxH * ratio);
      const drawH = drawW / ratio;
      ctx.drawImage(logoImg, W / 2 - drawW / 2, headerY - drawH / 2, drawW, drawH);
    } else {
      ctx.fillStyle = isProfBlue ? '#FFFFFF' : accent;
      ctx.font = `700 28px ${displayFont}`;
      ctx.fillText('VerifyMe', W / 2, headerY + 6);
    }

    ctx.fillStyle = isProfBlue ? 'rgba(255,255,255,0.82)' : muted;
    ctx.font = `500 20px ${bodyFont}`;
    const issuerLine =
      cert.issuerType === 'organization' && cert.organizationName
        ? `${cert.organizationName}${cert.organizationVerified ? ' · Verified Organization' : ''}`
        : cert.issuerName;
    ctx.fillText(issuerLine, W / 2, isProfBlue ? 168 : 230);

    // Subject label
    ctx.fillStyle = isDark ? accent : accent;
    ctx.font = `600 22px ${bodyFont}`;
    ctx.fillText(cert.subject, W / 2, isProfBlue ? 360 : 335);

    // Certificate Title
    ctx.fillStyle = ink;
    ctx.font = `700 68px ${displayFont}`;
    const titleLines = wrapText(ctx, cert.title, 1520).slice(0, 2);
    let y = isProfBlue ? 450 : 426;
    for (const line of titleLines) {
      ctx.fillText(line, W / 2, y);
      y += 80;
    }

    // Small rule
    ctx.strokeStyle = isDark ? 'rgba(212,175,55,0.45)' : accent;
    ctx.globalAlpha = isDark ? 1 : 0.45;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 90, y - 24);
    ctx.lineTo(W / 2 + 90, y - 24);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = muted;
    ctx.font = `400 26px ${bodyFont}`;
    ctx.fillText('This certifies that', W / 2, y + 36);

    // Recipient Full Name
    ctx.fillStyle = ink;
    ctx.font = `700 78px ${displayFont}`;
    ctx.fillText(cert.recipientFullName, W / 2, y + 132, 1600);

    // Description
    ctx.fillStyle = isDark ? '#CBD5E1' : '#334155';
    ctx.font = `400 28px ${bodyFont}`;
    const descLines = wrapText(ctx, cert.description, 1380).slice(0, 3);
    let dy = y + 214;
    for (const line of descLines) {
      ctx.fillText(line, W / 2, dy);
      dy += 44;
    }

    if (cert.achievementDetails) {
      ctx.fillStyle = muted;
      ctx.font = `400 22px ${bodyFont}`;
      const achLines = wrapText(ctx, cert.achievementDetails, 1300).slice(0, 2);
      dy += 14;
      for (const line of achLines) {
        ctx.fillText(line, W / 2, dy);
        dy += 34;
      }
    }
  }

  // Footer band: Signature | Date & ID | QR Code
  const footerLineY = H - 290;
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(130, footerLineY);
  ctx.lineTo(W - 130, footerLineY);
  ctx.stroke();

  // Left: Signature
  ctx.textAlign = 'left';
  if (sigImg) {
    const maxH = 74;
    const ratio = sigImg.width / sigImg.height;
    const drawW = Math.min(260, maxH * ratio);
    const drawH = drawW / ratio;
    ctx.drawImage(sigImg, 130, footerLineY + 26, drawW, drawH);
  } else {
    ctx.fillStyle = isDark ? '#E2E8F0' : '#172033';
    ctx.font = `italic 500 40px "Playfair Display", Georgia, serif`;
    ctx.fillText(cert.signatureName || cert.issuerName, 130, footerLineY + 86, 390);
  }

  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.28)' : '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(130, footerLineY + 112);
  ctx.lineTo(520, footerLineY + 112);
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.font = `600 22px ${bodyFont}`;
  ctx.fillText(cert.issuerName, 130, footerLineY + 148, 390);
  ctx.fillStyle = muted;
  ctx.font = `400 18px ${bodyFont}`;
  const issuerRoleLabel =
    cert.issuerType === 'organization'
      ? cert.organizationVerified
        ? 'Verified Organization'
        : 'Organization Issuer'
      : 'Individual Issuer';
  ctx.fillText(issuerRoleLabel, 130, footerLineY + 178);

  // Center: Issue Date, Expiration, Certificate ID
  const midX = isMinimal ? 740 : W / 2 - 40;
  ctx.textAlign = isMinimal ? 'left' : 'center';
  ctx.fillStyle = muted;
  ctx.font = `500 18px ${bodyFont}`;
  ctx.fillText('Issued on', midX, footerLineY + 62);
  ctx.fillStyle = ink;
  ctx.font = `600 24px ${bodyFont}`;
  ctx.fillText(formatDisplayDate(cert.issueDate), midX, footerLineY + 96);

  ctx.fillStyle = muted;
  ctx.font = `500 18px ${bodyFont}`;
  ctx.fillText(
    cert.expirationDate ? `Valid until ${formatDisplayDate(cert.expirationDate)}` : 'Certificate ID',
    midX,
    footerLineY + 146
  );
  ctx.fillStyle = ink;
  ctx.font = `600 22px ${monoFont}`;
  ctx.fillText(cert.certId, midX, footerLineY + 178);

  // Right: Scannable QR code
  const qrSize = 164;
  const qrX = W - 130 - qrSize;
  const qrY = footerLineY + 26;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = muted;
  ctx.font = `500 16px ${bodyFont}`;
  ctx.fillText('Scan to verify', qrX + qrSize / 2, qrY + qrSize + 34);

  // Subtle revoked diagonal watermark only if revoked
  if (cert.status === 'revoked') {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.3);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.14)';
    ctx.font = `800 180px ${displayFont}`;
    ctx.textAlign = 'center';
    ctx.fillText('REVOKED', 0, 50);
    ctx.restore();
  }

  return canvas;
}

export async function downloadCertificatePdf(cert: RenderableCertificate): Promise<void> {
  const canvas = await renderCertificateCanvas(cert);
  const imgData = canvas.toDataURL('image/jpeg', 0.94);
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210);
  pdf.save(`${cert.certId}.pdf`);
}

export async function downloadCertificatePng(cert: RenderableCertificate): Promise<void> {
  const canvas = await renderCertificateCanvas(cert);
  const link = document.createElement('a');
  link.download = `${cert.certId}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
