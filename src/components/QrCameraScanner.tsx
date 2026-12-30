import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, StopCircle } from 'lucide-react';

export function QrCameraScanner({
  onDetected,
}: {
  onDetected: (value: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const startTimerRef = useRef<number | null>(null);

  const [active, setActive] = useState(false);
  const [error, setError] = useState('');

  function stopCamera() {
    if (startTimerRef.current !== null) {
      window.clearTimeout(startTimerRef.current);
      startTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setActive(false);
  }

  useEffect(() => {
    return () => stopCamera();
  }, []);

  async function startCamera() {
    setError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Camera access is not available in this browser. Try uploading a QR image instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setActive(true);

      // Wait briefly for video element mount
      startTimerRef.current = window.setTimeout(() => {
        startTimerRef.current = null;
        const video = videoRef.current;
        if (!video || !streamRef.current) return;
        video.srcObject = stream;
        video.play().catch(() => undefined);

        const scanFrame = () => {
          const v = videoRef.current;
          const c = canvasRef.current;
          if (!v || !c || !streamRef.current) return;
          if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0 && v.videoHeight > 0) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext('2d');
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imageData = ctx.getImageData(0, 0, c.width, c.height);
              const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (code?.data) {
                stopCamera();
                onDetected(code.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };
        rafRef.current = requestAnimationFrame(scanFrame);
      }, 60);
    } catch {
      setError('Camera permission denied or no camera detected. You can upload a QR image instead.');
      stopCamera();
    }
  }

  return (
    <div className="space-y-3">
      {!active ? (
        <button
          type="button"
          onClick={() => void startCamera()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-[#F7F8FA] border border-[#E5E7EB] text-[#172033] text-sm font-medium rounded-lg transition-colors"
        >
          <Camera className="w-4 h-4 text-[#2563EB]" />
          Scan QR with Camera
        </button>
      ) : (
        <div className="space-y-3">
          <div className="relative rounded-xl overflow-hidden bg-[#0F172A] aspect-video max-w-md border border-[#E5E7EB]">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-44 h-44 border-2 border-[#2563EB] rounded-xl shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]" />
            </div>
          </div>
          <canvas ref={canvasRef} className="hidden" />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#172033] text-white text-xs font-medium rounded-lg"
            >
              <StopCircle className="w-3.5 h-3.5" />
              Stop Camera
            </button>
            <span className="text-xs text-[#64748B]">Align the certificate QR code inside the frame.</span>
          </div>
        </div>
      )}
      {error && <p className="text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
}
