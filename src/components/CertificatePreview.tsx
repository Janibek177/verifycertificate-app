import { useEffect, useRef, useState } from 'react';
import { renderCertificateCanvas, type RenderableCertificate } from '../lib/certificateRenderer';

export function CertificatePreview({
  certificate,
  className = '',
}: {
  certificate: RenderableCertificate;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [rendering, setRendering] = useState(true);
  const [dataUrl, setDataUrl] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    let active = true;
    setRendering(true);
    setError('');
    const timer = setTimeout(async () => {
      try {
        // Ensure Google Fonts have finished loading when available
        if (document.fonts && document.fonts.ready) {
          await Promise.race([
            document.fonts.ready,
            new Promise((r) => setTimeout(r, 800)),
          ]);
        }
        const canvas = await renderCertificateCanvas(certificate);
        if (active) {
          setDataUrl(canvas.toDataURL('image/png'));
          setRendering(false);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to render preview.');
          setRendering(false);
        }
      }
    }, 100);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [certificate]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full aspect-[2000/1414] rounded-xl overflow-hidden border border-[#E5E7EB] bg-white shadow-sm ${className}`}
    >
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`Preview of ${certificate.title} awarded to ${certificate.recipientFullName}`}
          className={`w-full h-full object-contain transition-opacity duration-200 ${
            rendering ? 'opacity-60' : 'opacity-100'
          }`}
        />
      ) : error ? (
        <div className="w-full h-full flex items-center justify-center p-6 text-sm text-[#DC2626]">
          {error}
        </div>
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-[#F7F8FA] text-sm text-[#64748B]">
          Rendering certificate preview...
        </div>
      )}
    </div>
  );
}
