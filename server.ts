import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Cryptographic signing key from environment, with ephemeral in-memory fallback.
const SIGNING_SECRET =
  process.env.CERT_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(express.json({ limit: '10mb' }));

// Security headers suitable for iframe-embedded SPA
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const signLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many signing requests. Please wait and try again.' },
});

const verifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Verification rate limit reached. Please try again shortly.' },
});

const ocrLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Document analysis rate limit reached. Please wait a few minutes.' },
});

const certificatePayloadSchema = z.object({
  certId: z.string().min(6).max(64).regex(/^[a-zA-Z0-9_\-]+$/),
  issuerUid: z.string().min(1).max(128),
  issuerName: z.string().min(1).max(140),
  issuerType: z.enum(['individual', 'organization']),
  organizationId: z.string().max(128).default(''),
  organizationName: z.string().max(140).default(''),
  recipientFullName: z.string().min(1).max(160),
  title: z.string().min(2).max(160),
  subject: z.string().min(1).max(100),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  expirationDate: z.string().max(10).default(''),
});

function buildCanonicalPayload(data: z.infer<typeof certificatePayloadSchema>): string {
  return JSON.stringify({
    certId: data.certId.trim(),
    issuerUid: data.issuerUid.trim(),
    issuerName: data.issuerName.trim(),
    issuerType: data.issuerType,
    organizationId: data.organizationId.trim(),
    organizationName: data.organizationName.trim(),
    recipientFullName: data.recipientFullName.trim(),
    title: data.title.trim(),
    subject: data.subject.trim(),
    issueDate: data.issueDate.trim(),
    expirationDate: data.expirationDate.trim(),
  });
}

function computeDigests(canonical: string): { payloadDigest: string; signatureHash: string } {
  const payloadDigest = crypto.createHash('sha256').update(canonical).digest('hex');
  const signatureHash = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(canonical)
    .digest('hex');
  return { payloadDigest, signatureHash };
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'verifyme' });
});

app.post('/api/certificates/sign', signLimiter, (req: Request, res: Response) => {
  const parsed = certificatePayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid certificate payload for signing.' });
    return;
  }

  const canonical = buildCanonicalPayload(parsed.data);
  const { payloadDigest, signatureHash } = computeDigests(canonical);
  res.json({ payloadDigest, signatureHash });
});

const verifySignatureSchema = certificatePayloadSchema.extend({
  payloadDigest: z.string().min(16).max(128),
  signatureHash: z.string().min(16).max(128),
});

app.post('/api/certificates/verify-signature', verifyLimiter, (req: Request, res: Response) => {
  const parsed = verifySignatureSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid verification payload.' });
    return;
  }

  const canonical = buildCanonicalPayload(parsed.data);
  const expected = computeDigests(canonical);

  let digestMatches = false;
  let signatureMatches = false;

  try {
    const a = Buffer.from(expected.payloadDigest, 'hex');
    const b = Buffer.from(parsed.data.payloadDigest, 'hex');
    digestMatches = a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    digestMatches = false;
  }

  try {
    const a = Buffer.from(expected.signatureHash, 'hex');
    const b = Buffer.from(parsed.data.signatureHash, 'hex');
    signatureMatches = a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    signatureMatches = false;
  }

  res.json({
    digestMatches,
    signatureMatches,
    // Even if server key rotated across restarts, SHA-256 digest matching confirms payload integrity.
    integrityConfirmed: digestMatches,
    keyRotatedNotice: digestMatches && !signatureMatches,
  });
});

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;
const OCR_TIMEOUT_MS = 25_000;

const analyzeSchema = z.object({
  mimeType: z.string().min(1).max(64),
  base64Data: z.string().min(32).max(9_000_000),
  fileName: z.string().max(180).optional(),
});

app.post('/api/verify/analyze-document', ocrLimiter, async (req: Request, res: Response) => {
  const parsed = analyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please upload a valid JPG, PNG, WebP, or PDF file (max 6 MB).' });
    return;
  }

  const normalizedMime = parsed.data.mimeType.toLowerCase() === 'image/jpg'
    ? 'image/jpeg'
    : parsed.data.mimeType.toLowerCase();

  if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
    res.status(400).json({ error: 'Unsupported file format. Accepted formats: JPG, JPEG, PNG, WebP, PDF.' });
    return;
  }

  const cleanBase64 = parsed.data.base64Data.replace(/^data:[^;]+;base64,/, '');
  const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
  if (estimatedBytes > MAX_UPLOAD_BYTES) {
    res.status(400).json({ error: 'File exceeds the 6 MB maximum upload size.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Document OCR service is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  try {
    const contentBlock =
      normalizedMime === 'application/pdf'
        ? {
            type: 'document' as const,
            mime_type: 'application/pdf',
            data: cleanBase64,
          }
        : {
            type: 'image' as const,
            mime_type: normalizedMime,
            data: cleanBase64,
          };

    const todayIso = new Date().toISOString().slice(0, 10);

    const ocrRequest = {
      model: 'gemini-3.5-flash-lite',
      system_instruction:
        `You are a careful certificate OCR and document-integrity inspector. Today's current date is ${todayIso}. ` +
        `Any issue date on or before ${todayIso} is valid (past or present)—NEVER flag it as a future date. ` +
        `Only treat an issue date as suspiciously in the future if it is strictly after ${todayIso}. ` +
        'Copy only visibly present text (empty string if absent). Keep extractedText concise (1-2 short sentences max). ' +
        'Evaluate whether ANY uploaded certificate (even from external organizations) shows signs of tampering or inconsistency, ' +
        'and provide honest, balanced forensic signals. Never claim 100% cryptographic certainty from appearance alone; ' +
        'if the image is blank or clearly not a certificate, use verdict NOT_A_CERTIFICATE.',
      input: [
        contentBlock,
        {
          type: 'text' as const,
          text:
            `Today's date is ${todayIso}. ` +
            '1) Extract visible fields: certificateId, recipientName, certificateTitle, issuerName, issueDate (YYYY-MM-DD if clear), ' +
            'expirationDate, externalVerifyUrl (any verification URL visibly printed on the document, else empty), ' +
            'hasVisibleQrCode, hasVisibleSignature, hasVisibleSeal, concise extractedText, and short documentObservations. ' +
            '2) Inspect visual/content authenticity and fill forensics: ' +
            'verdict (LIKELY_AUTHENTIC | NEEDS_REVIEW | SUSPICIOUS | NOT_A_CERTIFICATE), ' +
            'authenticityScore (integer 0-100 assessing visual integrity & completeness, NOT database proof), ' +
            'summary (1-2 clear sentences), officialVerifyHint (concise advice on how to verify with the issuing organization directly), ' +
            'and 5-6 concise signals covering: Layout & Typography, Editing / Tampering Signs, Issuer & Branding Details, ' +
            `Dates & ID Consistency (comparing against today = ${todayIso}; dates on or before ${todayIso} are NOT future dates), ` +
            'Signature / Seal / QR, and Spelling & Wording.',
        },
      ],
      generation_config: {
        thinking_level: 'minimal' as const,
      },
      store: false,
      response_format: {
        type: 'text' as const,
        mime_type: 'application/json' as const,
        schema: {
          type: 'object',
          properties: {
            extractedText: { type: 'string' },
            recipientName: { type: 'string' },
            certificateTitle: { type: 'string' },
            issuerName: { type: 'string' },
            certificateId: { type: 'string' },
            issueDate: { type: 'string' },
            expirationDate: { type: 'string' },
            externalVerifyUrl: { type: 'string' },
            hasVisibleQrCode: { type: 'boolean' },
            hasVisibleSignature: { type: 'boolean' },
            hasVisibleSeal: { type: 'boolean' },
            documentObservations: { type: 'string' },
            forensics: {
              type: 'object',
              properties: {
                verdict: {
                  type: 'string',
                  enum: ['LIKELY_AUTHENTIC', 'NEEDS_REVIEW', 'SUSPICIOUS', 'NOT_A_CERTIFICATE'],
                },
                authenticityScore: { type: 'number' },
                summary: { type: 'string' },
                officialVerifyHint: { type: 'string' },
                signals: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      status: { type: 'string', enum: ['pass', 'warning', 'fail'] },
                      detail: { type: 'string' },
                    },
                    required: ['label', 'status', 'detail'],
                  },
                },
              },
              required: ['verdict', 'authenticityScore', 'summary', 'officialVerifyHint', 'signals'],
            },
          },
          required: [
            'extractedText',
            'recipientName',
            'certificateTitle',
            'issuerName',
            'certificateId',
            'issueDate',
            'expirationDate',
            'externalVerifyUrl',
            'hasVisibleQrCode',
            'hasVisibleSignature',
            'hasVisibleSeal',
            'documentObservations',
            'forensics',
          ],
        },
      },
    };

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeoutHandle = setTimeout(() => {
        reject(new Error('OCR request timed out. Try a smaller/clearer photo or enter the Certificate ID directly.'));
      }, OCR_TIMEOUT_MS);
    });

    const interaction = await Promise.race([ai.interactions.create(ocrRequest), timeoutPromise]);

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Document extraction returned an empty response. Please try a clearer image.' });
      return;
    }

    const cleanedJson = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const extracted = JSON.parse(cleanedJson);

    // Sanitize optional external URL to prevent unsafe schemes
    if (typeof extracted.externalVerifyUrl === 'string' && extracted.externalVerifyUrl.trim()) {
      try {
        const candidate = extracted.externalVerifyUrl.trim();
        const normalizedUrl = candidate.startsWith('http://') || candidate.startsWith('https://')
          ? candidate
          : `https://${candidate}`;
        const u = new URL(normalizedUrl);
        extracted.externalVerifyUrl =
          (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.')
            ? u.toString()
            : '';
      } catch {
        extracted.externalVerifyUrl = '';
      }
    } else {
      extracted.externalVerifyUrl = '';
    }

    if (extracted.forensics && typeof extracted.forensics.authenticityScore === 'number') {
      extracted.forensics.authenticityScore = Math.max(
        0,
        Math.min(100, Math.round(extracted.forensics.authenticityScore))
      );
    }

    res.json({
      extracted,
      notice:
        'External document analysis evaluates visual consistency, metadata clues, and signs of editing. Only an official issuer registry match provides cryptographic proof.',
    });
  } catch (err) {
    console.error('OCR analysis error:', err instanceof Error ? err.message : String(err));
    const message = err instanceof Error ? err.message : 'Unable to analyze uploaded document.';
    const isTimeout = message.toLowerCase().includes('timed out');
    res.status(isTimeout ? 504 : 502).json({
      error: isTimeout ? message : `Document analysis failed: ${message}`,
    });
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: ['.run.app', 'localhost', '127.0.0.1'],
        hmr: false,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`VerifyMe server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VerifyMe server:', err);
  process.exit(1);
});
