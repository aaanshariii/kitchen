import React, { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:opacity-95 text-white font-bold transition whitespace-nowrap shrink-0 ${
          compact ? 'px-4 py-2 text-sm min-h-[44px]' : 'w-full px-4 py-3 text-base min-h-[48px]'
        }`}
      >
        <Download className="w-5 h-5" />
        <span>Taruh di Home Screen</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] bg-white dark:bg-[#221b38] hover:bg-[#f3eeff] dark:hover:bg-[#2c2348] text-[#2c2047] dark:text-[#f1ecff] font-bold transition whitespace-nowrap shrink-0 ${
            compact ? 'px-4 py-2 text-sm min-h-[44px]' : 'w-full px-4 py-3 text-base min-h-[48px]'
          }`}
        >
          <Smartphone className="w-5 h-5" />
          <span>Install di iPhone</span>
        </button>
        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#120d24]/55 backdrop-blur-sm p-4"
          >
            <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#181329] p-6 border border-[#eae5f5] dark:border-[#2b2246] shadow-xl">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                  Install di iPhone / iPad
                </h3>
                <button
                  type="button"
                  aria-label="Tutup panduan"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-2 rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2b2246] text-[#5e527a] dark:text-[#b9afd4] min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-base text-[#3b3054] dark:text-[#d5cdee] list-decimal list-inside">
                <li>Tap tombol <strong>Bagikan (Share)</strong> di bawah Safari.</li>
                <li>Scroll dikit terus pilih <strong>Tambahkan ke Layar Utama</strong>.</li>
                <li>Tap <strong>Tambah</strong>. Auto berasa kayak app sendiri!</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold"
              >
                Oke, Paham!
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
