import { useEffect, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { generateQrDataUrl } from '../lib/certificateRenderer';
import { buildVerificationUrl } from '../types/verifyme';

export function QrCodeDisplay({
  certId,
  size = 180,
  showActions = true,
}: {
  certId: string;
  size?: number;
  showActions?: boolean;
}) {
  const [src, setSrc] = useState('');
  const [copied, setCopied] = useState(false);
  const url = buildVerificationUrl(certId);

  useEffect(() => {
    let active = true;
    generateQrDataUrl(certId, size * 2)
      .then((data) => {
        if (active) setSrc(data);
      })
      .catch(() => {
        if (active) setSrc('');
      });
    return () => {
      active = false;
    };
  }, [certId, size]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  function handleDownloadQr() {
    if (!src) return;
    const link = document.createElement('a');
    link.href = src;
    link.download = `${certId}-qr.png`;
    link.click();
  }

  return (
    <div className="flex flex-col items-center">
      <div
        className="bg-white p-3 rounded-xl border border-[#E5E7EB]"
        style={{ width: size + 26, height: size + 26 }}
      >
        {src ? (
          <img
            src={src}
            alt={`QR verification code for certificate ${certId}`}
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="w-full h-full bg-[#F7F8FA] rounded-lg animate-pulse" />
        )}
      </div>
      {showActions && (
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#172033] bg-white border border-[#E5E7EB] hover:bg-[#F7F8FA] rounded-lg transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Link Copied' : 'Copy Link'}
          </button>
          <button
            type="button"
            onClick={handleDownloadQr}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#172033] bg-white border border-[#E5E7EB] hover:bg-[#F7F8FA] rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Save QR
          </button>
        </div>
      )}
    </div>
  );
}
