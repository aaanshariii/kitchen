import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold transition whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-2 text-sm min-h-[44px]' : 'w-full px-4 py-3 text-base min-h-[48px]'
        }`}
      >
        <Download className="w-5 h-5" />
        <span>Pasang di Layar HP</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold transition whitespace-nowrap shrink-0 ${
            compact ? 'px-3 py-2 text-sm min-h-[44px]' : 'w-full px-4 py-3 text-base min-h-[48px]'
          }`}
        >
          <Smartphone className="w-5 h-5" />
          <span>Pasang di iPhone</span>
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white p-6 border border-slate-200 shadow-xl">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-xl font-bold text-slate-900">Pasang di iPhone / iPad</h3>
                <button
                  type="button"
                  aria-label="Tutup panduan"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-2 text-base text-slate-700 list-decimal list-inside">
                <li>Tekan tombol <strong>Bagikan (Share)</strong> di bagian bawah Safari.</li>
                <li>Geser ke bawah lalu pilih <strong>Tambahkan ke Layar Utama</strong>.</li>
                <li>Tekan <strong>Tambah</strong>. Aplikasi siap dipakai seperti APK.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[48px] rounded-xl bg-slate-900 text-white font-semibold"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
