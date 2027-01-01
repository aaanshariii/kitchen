import React, { useEffect, useState } from 'react';
import { Delete, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import type { RolePinRecord, UserRole } from '../types/kitchen';
import { getInitialPinHint, verifyRolePin } from '../utils/pinAuth';

interface PinGateModalProps {
  open: boolean;
  targetRole: UserRole;
  targetLabel: string;
  pinRecord: RolePinRecord;
  title?: string;
  subtitle?: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export const PinGateModal: React.FC<PinGateModalProps> = ({
  open,
  targetRole,
  targetLabel,
  pinRecord,
  title,
  subtitle,
  onSuccess,
  onCancel,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [failCount, setFailCount] = useState(0);
  const [cooldownSec, setCooldownSec] = useState(0);

  useEffect(() => {
    if (!open) return;
    setPin('');
    setError('');
    setChecking(false);
    setCooldownSec(0);
  }, [open, targetRole]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setTimeout(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldownSec]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      } else if (e.key === 'Backspace') {
        setPin((prev) => prev.slice(0, -1));
        setError('');
      } else if (/^\d$/.test(e.key)) {
        setPin((prev) => (prev.length < 6 ? prev + e.key : prev));
        setError('');
      } else if (e.key === 'Enter' && pin.length >= 4 && cooldownSec === 0) {
        handleVerify();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!open) return null;

  const handleDigit = (d: string) => {
    if (cooldownSec > 0 || pin.length >= 6) return;
    setPin((prev) => prev + d);
    setError('');
  };

  const handleVerify = async () => {
    if (cooldownSec > 0 || checking) return;
    if (pin.length < 4) {
      setError('PIN minimal 4 angka ya!');
      return;
    }
    setChecking(true);
    const ok = await verifyRolePin(pin, pinRecord);
    setChecking(false);
    if (ok) {
      setFailCount(0);
      setPin('');
      onSuccess();
    } else {
      const nextFails = failCount + 1;
      setFailCount(nextFails);
      setPin('');
      if (nextFails >= 5) {
        setCooldownSec(10);
        setError('Salah 5x nih. Tunggu 10 detik dulu baru coba lagi ya.');
      } else {
        setError('PIN salah! Cek lagi atau tanya Owner / Head Chef.');
      }
    }
  };

  const showInitialHint = !pinRecord.isCustom;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Verifikasi PIN ${targetLabel}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#140d26]/65 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-sm bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#5b2eff] to-[#7c3aed] text-white flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] leading-tight">
                {title || 'Masukkan PIN Akses'}
              </h2>
              <p className="text-xs sm:text-sm text-[#5e527a] dark:text-[#b9afd4] mt-0.5">
                {subtitle || `Peran: ${targetLabel}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onCancel}
            className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* PIN Dot Display */}
        <div className="rounded-2xl bg-gradient-to-br from-[#f5f0ff] to-[#ebf4ff] dark:from-[#140f24] dark:to-[#1d1734] border border-[#dfd7f2] dark:border-[#342a54] p-4 flex flex-col items-center gap-2">
          <div className="flex items-center justify-center gap-2.5 h-8">
            {[0, 1, 2, 3, 4, 5].map((idx) => {
              const filled = idx < pin.length;
              const extra = idx >= 4 && !filled;
              return (
                <span
                  key={idx}
                  className={`rounded-full transition-all ${
                    filled
                      ? 'w-4 h-4 bg-gradient-to-br from-[#5b2eff] to-[#ec4899] scale-110'
                      : extra
                      ? 'w-2.5 h-2.5 bg-[#dfd7f2] dark:bg-[#2f254f]'
                      : 'w-3.5 h-3.5 border-2 border-[#a79bc4] dark:border-[#564880]'
                  }`}
                />
              );
            })}
          </div>
          <p className="text-xs font-mono text-[#6b5f87] dark:text-[#9f93be] tabular-nums">
            {pin.length}/6 digit (4–6 angka)
          </p>
        </div>

        {showInitialHint && (
          <div className="rounded-2xl bg-[#def0ff] dark:bg-[#162b47] border border-[#b6d8fb] dark:border-[#294c78] px-3.5 py-2.5 text-xs text-[#0f3766] dark:text-[#d2e9ff] flex items-center gap-2">
            <KeyRound className="w-4 h-4 shrink-0" />
            <span>
              PIN awal percobaan <strong>{targetLabel}</strong>:{' '}
              <strong className="font-mono">{getInitialPinHint(targetRole)}</strong> (bisa diubah di Pengaturan)
            </span>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-[#ffe2ea] dark:bg-rose-950/60 border border-[#f8b9cb] dark:border-rose-800 px-3.5 py-2 text-xs sm:text-sm font-bold text-[#9f1239] dark:text-rose-200 text-center"
          >
            {error}
          </p>
        )}

        {/* Touch Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              disabled={cooldownSec > 0}
              onClick={() => handleDigit(d)}
              className="min-h-[54px] rounded-2xl bg-[#f7f4ff] dark:bg-[#221b38] hover:bg-[#eee4ff] dark:hover:bg-[#2e244d] border border-[#e3dbf5] dark:border-[#342a54] font-mono text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] active:scale-95 transition disabled:opacity-40"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPin('');
              setError('');
            }}
            className="min-h-[54px] rounded-2xl bg-[#ffe8dc] dark:bg-[#3d2116] hover:brightness-95 border border-[#f9c6aa] dark:border-[#703d27] text-xs font-extrabold text-[#9a3412] dark:text-[#fed7aa] active:scale-95 transition"
          >
            Reset
          </button>
          <button
            type="button"
            disabled={cooldownSec > 0}
            onClick={() => handleDigit('0')}
            className="min-h-[54px] rounded-2xl bg-[#f7f4ff] dark:bg-[#221b38] hover:bg-[#eee4ff] dark:hover:bg-[#2e244d] border border-[#e3dbf5] dark:border-[#342a54] font-mono text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] active:scale-95 transition disabled:opacity-40"
          >
            0
          </button>
          <button
            type="button"
            aria-label="Hapus satu angka"
            onClick={() => {
              setPin((prev) => prev.slice(0, -1));
              setError('');
            }}
            className="min-h-[54px] rounded-2xl bg-[#ffe2ea] dark:bg-[#401528] hover:brightness-95 border border-[#f9b6cb] dark:border-[#732f4f] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center active:scale-95 transition"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>

        <button
          type="button"
          disabled={pin.length < 4 || cooldownSec > 0 || checking}
          onClick={handleVerify}
          className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-display font-extrabold text-base inline-flex items-center justify-center gap-2 transition disabled:opacity-45 shadow-md shadow-[#7c3aed]/25"
        >
          <ShieldCheck className="w-5 h-5" />
          <span>
            {cooldownSec > 0
              ? `Tunggu ${cooldownSec} detik...`
              : checking
              ? 'Cek PIN...'
              : 'Buka Akses'}
          </span>
        </button>
      </div>
    </div>
  );
};
