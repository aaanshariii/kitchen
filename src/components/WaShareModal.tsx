import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  MessageCircle,
  Plus,
  UserPlus,
  X,
} from 'lucide-react';
import type { WaContact, WaContactCategory } from '../types/kitchen';
import {
  buildWaLink,
  isValidWaPhone,
  normalizeIndonesianPhone,
} from '../utils/kitchenLogic';
import { copyTextSafe } from '../utils/clipboard';

interface WaShareModalProps {
  open: boolean;
  title?: string;
  initialMessage: string;
  contacts: WaContact[];
  defaultPhone?: string;
  onSaveContact: (contact: Omit<WaContact, 'id'>) => void;
  onSentLog?: (recipientName: string, phone: string) => void;
  onClose: () => void;
}

export const WaShareModal: React.FC<WaShareModalProps> = ({
  open,
  title = 'Kirim ke WhatsApp',
  initialMessage,
  contacts,
  defaultPhone,
  onSaveContact,
  onSentLog,
  onClose,
}) => {
  const [selectedContactId, setSelectedContactId] = useState<string>('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualCat, setManualCat] = useState<WaContactCategory>('Tim');
  const [message, setMessage] = useState(initialMessage);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMessage(initialMessage);
    setCopied(false);
    setSavedNotice(false);
    if (defaultPhone) {
      const normalized = normalizeIndonesianPhone(defaultPhone);
      const matched = contacts.find((c) => normalizeIndonesianPhone(c.phone) === normalized);
      if (matched) {
        setSelectedContactId(matched.id);
        setManualPhone(matched.phone);
      } else {
        setSelectedContactId('manual');
        setManualPhone(defaultPhone);
      }
    } else if (contacts.length > 0) {
      setSelectedContactId(contacts[0].id);
      setManualPhone(contacts[0].phone);
    } else {
      setSelectedContactId('manual');
      setManualPhone('');
    }
  }, [open, initialMessage, defaultPhone, contacts]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeContact = contacts.find((c) => c.id === selectedContactId);
  const rawPhone = selectedContactId === 'manual' ? manualPhone : activeContact?.phone || manualPhone;
  const normalizedPhone = normalizeIndonesianPhone(rawPhone);
  const phoneValid = isValidWaPhone(rawPhone);
  const waHref = buildWaLink(rawPhone, message);
  const recipientLabel =
    selectedContactId === 'manual' ? manualName.trim() || normalizedPhone : activeContact?.name || normalizedPhone;

  const handleSaveNewContact = () => {
    if (!phoneValid || !manualName.trim()) return;
    onSaveContact({
      name: manualName.trim(),
      phone: normalizedPhone,
      category: manualCat,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#140d26]/60 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#059669] to-[#10b981] text-white flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                {title}
              </h2>
              <p className="text-xs text-[#6b5f87] dark:text-[#9f93be]">
                Nomor 08xx auto jadi format 628xx biar WA langsung kebuka
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contact Picker */}
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-[#5e527a] dark:text-[#b9afd4]">
            Pilih Penerima
          </p>
          <div className="flex flex-wrap gap-2">
            {contacts.map((c) => {
              const active = selectedContactId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedContactId(c.id);
                    setManualPhone(c.phone);
                  }}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-sm font-bold transition ${
                    active
                      ? 'bg-gradient-to-r from-[#059669] to-[#10b981] text-white border-transparent'
                      : 'bg-[#f7f4ff] dark:bg-[#221b38] border-[#e3dbf5] dark:border-[#342a54] text-[#473b66] dark:text-[#c9bfe2] hover:border-[#059669]/50'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setSelectedContactId('manual');
                setManualPhone('');
              }}
              className={`min-h-[40px] px-3.5 rounded-xl border text-sm font-bold inline-flex items-center gap-1.5 transition ${
                selectedContactId === 'manual'
                  ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white border-transparent'
                  : 'bg-white dark:bg-[#140f24] border-dashed border-[#c8bce8] dark:border-[#4b3c75] text-[#5b2eff] dark:text-[#c4b5fd]'
              }`}
            >
              <Plus className="w-4 h-4" />
              Nomor Baru
            </button>
          </div>
        </div>

        {/* Manual Phone Input */}
        {selectedContactId === 'manual' && (
          <div className="rounded-2xl bg-[#f7f4ff] dark:bg-[#140f24] border border-[#e3dbf5] dark:border-[#342a54] p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="wa-manual-phone"
                  className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Nomor WhatsApp
                </label>
                <input
                  id="wa-manual-phone"
                  type="tel"
                  value={manualPhone}
                  onChange={(e) => setManualPhone(e.target.value)}
                  placeholder="0812-3456-7890"
                  className="w-full min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm font-mono"
                />
              </div>
              <div>
                <label
                  htmlFor="wa-manual-name"
                  className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Nama (kalau mau disimpen)
                </label>
                <input
                  id="wa-manual-name"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Contoh: Supplier Ayam"
                  className="w-full min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select
                  aria-label="Kategori kontak"
                  value={manualCat}
                  onChange={(e) => setManualCat(e.target.value as WaContactCategory)}
                  className="min-h-[38px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] text-[#1f1735] dark:text-[#f5f2ff] px-2.5 text-xs font-bold"
                >
                  {(['Head Chef', 'Owner', 'Supplier', 'Kasir', 'Tim', 'Lainnya'] as const).map(
                    (cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    )
                  )}
                </select>
                <button
                  type="button"
                  disabled={!phoneValid || !manualName.trim()}
                  onClick={handleSaveNewContact}
                  className="min-h-[38px] px-3 rounded-xl bg-[#def0ff] dark:bg-[#162b47] border border-[#b6d8fb] dark:border-[#294c78] text-[#0f3766] dark:text-[#d2e9ff] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
                >
                  {savedNotice ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Kesimpen!
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" /> Simpan ke Kontak
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Live Normalized Number Preview */}
        <div className="flex items-center justify-between text-xs px-1">
          <span className="text-[#6b5f87] dark:text-[#9f93be]">Format tujuan WA:</span>
          {phoneValid ? (
            <span className="font-mono font-bold text-[#059669] dark:text-[#6ee7b7]">
              +{normalizedPhone} ✓
            </span>
          ) : (
            <span className="font-bold text-[#be123c] dark:text-[#fda4af]">
              Nomor belum valid (min 9 digit)
            </span>
          )}
        </div>

        {/* Editable Message Preview */}
        <div>
          <label
            htmlFor="wa-preview-msg"
            className="block text-xs font-bold uppercase tracking-wide text-[#5e527a] dark:text-[#b9afd4] mb-1.5"
          >
            Preview Pesan (Bisa Diedit Dulu)
          </label>
          <textarea
            id="wa-preview-msg"
            rows={6}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-[#faf8ff] dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] p-3.5 text-sm leading-relaxed"
          />
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          {phoneValid ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onSentLog?.(recipientLabel, normalizedPhone)}
              className="flex-1 min-h-[52px] rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition shadow-md shadow-[#10b981]/25"
            >
              <MessageCircle className="w-5 h-5" />
              Buka WhatsApp
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="flex-1 min-h-[52px] rounded-2xl bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-not-allowed"
            >
              <MessageCircle className="w-5 h-5" />
              Isi Nomor Dulu
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              const ok = await copyTextSafe(message);
              if (ok) {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2500);
              }
            }}
            className="flex-1 min-h-[52px] rounded-2xl bg-[#1f1735] dark:bg-[#f5f2ff] hover:opacity-90 text-white dark:text-[#1f1735] font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition"
          >
            <Copy className="w-5 h-5" />
            {copied ? 'Udah Ke-copy!' : 'Copy Pesan'}
          </button>
        </div>
      </div>
    </div>
  );
};
