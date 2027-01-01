import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Link2, Trash2, X } from 'lucide-react';
import { compressImageDataUrl, compressImageFile, isSafeImageUrl } from '../utils/imageHelper';

interface ImagePickerFieldProps {
  label?: string;
  value?: string;
  onChange: (nextUrl: string | undefined) => void;
  maxDimension?: number;
  previewAspect?: 'square' | 'landscape';
}

export const ImagePickerField: React.FC<ImagePickerFieldProps> = ({
  label = 'Foto',
  value,
  onChange,
  maxDimension = 640,
  previewAspect = 'landscape',
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraFallbackRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const result = await compressImageFile(file, maxDimension, 0.78);
      onChange(result.dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenCamera = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraFallbackRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch {
      // Fallback to native file camera picker on mobile/desktop without webcam permission
      cameraFallbackRef.current?.click();
    }
  };

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    setBusy(true);
    setError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Gagal menangkap gambar dari kamera.');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const raw = canvas.toDataURL('image/jpeg', 0.9);
      const compressed = await compressImageDataUrl(raw, maxDimension, 0.78);
      onChange(compressed.dataUrl);
      stopCamera();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengambil foto.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlDraft.trim();
    if (!isSafeImageUrl(trimmed)) {
      setError('Gunakan link gambar https:// atau http:// yang valid.');
      return;
    }
    setError(null);
    onChange(trimmed);
    setUrlDraft('');
    setShowUrlInput(false);
  };

  return (
    <div className="space-y-2.5">
      <span className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2]">{label}</span>

      <div className="flex flex-wrap items-center gap-3">
        <div
          className={`shrink-0 overflow-hidden rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-[#f7f4ff] dark:bg-[#140f24] flex items-center justify-center ${
            previewAspect === 'square' ? 'w-20 h-20' : 'w-28 h-20'
          }`}
        >
          {value ? (
            <img src={value} alt={label} className="w-full h-full object-cover" />
          ) : (
            <ImagePlus className="w-6 h-6 text-[#9c8fbe]" />
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={cameraFallbackRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[40px] px-3 rounded-xl bg-[#eee4ff] dark:bg-[#2a1d4a] border border-[#d6c2fb] dark:border-[#4b3878] text-[#452291] dark:text-[#dfd0ff] text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 transition disabled:opacity-50"
          >
            <ImagePlus className="w-4 h-4" />
            {busy ? 'Kompres...' : 'Upload Foto'}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleOpenCamera}
            className="min-h-[40px] px-3 rounded-xl bg-[#ddf8ee] dark:bg-[#0e352b] border border-[#ace3ce] dark:border-[#1f5d4d] text-[#0b4a37] dark:text-[#c7f9e7] text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 transition disabled:opacity-50"
          >
            <Camera className="w-4 h-4" />
            Kamera
          </button>

          <button
            type="button"
            onClick={() => setShowUrlInput((v) => !v)}
            className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#1a142d] border border-[#dfd7f2] dark:border-[#342a54] text-[#473b66] dark:text-[#c9bfe2] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#f7f4ff] dark:hover:bg-[#231b3d] transition"
          >
            <Link2 className="w-4 h-4" />
            Link URL
          </button>

          {value && (
            <button
              type="button"
              onClick={() => onChange(undefined)}
              className="min-h-[40px] px-3 rounded-xl bg-[#ffe2ea] dark:bg-[#401528] border border-[#f9b1c6] dark:border-[#78294c] text-[#9b1239] dark:text-[#ffd6e2] text-xs font-bold inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
          )}
        </div>
      </div>

      {showUrlInput && (
        <div className="flex gap-2">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://contoh.com/foto-menu.jpg"
            className="flex-1 min-h-[40px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-xs"
          />
          <button
            type="button"
            onClick={handleApplyUrl}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#5b2eff] text-white text-xs font-bold"
          >
            Pakai
          </button>
        </div>
      )}

      {cameraOpen && (
        <div className="rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-[#140f24] p-3 space-y-2.5">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full max-h-60 rounded-xl object-cover bg-black"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCaptureFrame}
              className="flex-1 min-h-[42px] rounded-xl bg-gradient-to-r from-[#059669] to-[#10b981] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Camera className="w-4 h-4" />
              Jepret Foto
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="min-h-[42px] px-4 rounded-xl bg-white/10 text-white text-xs font-bold inline-flex items-center gap-1"
            >
              <X className="w-4 h-4" />
              Batal
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs font-semibold text-[#be123c] dark:text-[#fda4af]">{error}</p>
      )}
    </div>
  );
};
