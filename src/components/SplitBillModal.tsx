import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ReceiptText,
  Users,
  X,
} from 'lucide-react';
import type { KitchenOrder, OrderItem } from '../types/kitchen';
import {
  formatRupiah,
  splitBillByItems,
  splitBillEvenly,
} from '../utils/kitchenLogic';
import { copyTextSafe } from '../utils/clipboard';

interface SplitBillModalProps {
  open: boolean;
  tableLabel: string;
  orders: KitchenOrder[];
  brandingName: string;
  onShareWa: (message: string) => void;
  onClose: () => void;
}

export const SplitBillModal: React.FC<SplitBillModalProps> = ({
  open,
  tableLabel,
  orders,
  brandingName,
  onShareWa,
  onClose,
}) => {
  const [mode, setMode] = useState<'rata' | 'item'>('rata');
  const [peopleCount, setPeopleCount] = useState(2);
  const [assignments, setAssignments] = useState<Record<number, number>>({});
  const [copiedIdx, setCopiedIdx] = useState<number | 'all' | null>(null);

  useEffect(() => {
    if (!open) return;
    setCopiedIdx(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const combined = useMemo(() => {
    const items: OrderItem[] = [];
    let discountTotal = 0;
    let grandTotal = 0;
    const codes: string[] = [];
    for (const o of orders) {
      codes.push(o.orderCode);
      discountTotal += o.discountAmount || 0;
      grandTotal += o.totalAmount || 0;
      for (const it of o.items) {
        items.push(it);
      }
    }
    const subtotal = items.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);
    return {
      items,
      codes,
      subtotal,
      discountTotal,
      grandTotal: grandTotal > 0 ? grandTotal : Math.max(0, subtotal - discountTotal),
    };
  }, [orders]);

  const shares = useMemo(() => {
    if (mode === 'rata') {
      return splitBillEvenly(combined.grandTotal, peopleCount);
    }
    return splitBillByItems(combined.items, assignments, peopleCount, combined.discountTotal);
  }, [mode, combined, peopleCount, assignments]);

  if (!open) return null;

  const formatAllText = () => {
    const header = `*SPLIT BILL — ${brandingName}*\nMeja: ${tableLabel}\nOrder: ${combined.codes.join(', ') || '-'}\nTotal Tagihan: ${formatRupiah(combined.grandTotal)}\nMode: ${mode === 'rata' ? `Bagi Rata (${peopleCount} orang)` : `Bagi Per Item (${peopleCount} orang)`}`;
    const body = shares
      .map((s) => {
        const itemsLine =
          s.items.length > 0
            ? `\n  ${s.items.map((it) => `${it.quantity}x ${it.name} (${formatRupiah(it.amount)})`).join(', ')}`
            : '';
        const discLine = s.discountShare > 0 ? `\n  Diskon proporsional: -${formatRupiah(s.discountShare)}` : '';
        return `• ${s.label}: *${formatRupiah(s.total)}*${itemsLine}${discLine}`;
      })
      .join('\n');
    return `${header}\n\n${body}\n\nMakasih udah mampir!`;
  };

  const formatPersonText = (idx: number) => {
    const s = shares[idx];
    if (!s) return '';
    const itemsLine =
      s.items.length > 0
        ? `\nDetail:\n${s.items.map((it) => `- ${it.quantity}x ${it.name}: ${formatRupiah(it.amount)}`).join('\n')}`
        : '';
    const discLine = s.discountShare > 0 ? `\nDiskon: -${formatRupiah(s.discountShare)}` : '';
    return `*TAGIHAN ${tableLabel} — ${s.label}*\n${brandingName} (${combined.codes.join(', ') || '-'})${itemsLine}${discLine}\n*Total Bayar: ${formatRupiah(s.total)}*`;
  };

  const handleCopy = async (text: string, marker: number | 'all') => {
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedIdx(marker);
      window.setTimeout(() => setCopiedIdx(null), 2000);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Split Bill ${tableLabel}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-3 sm:p-4"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#ebe4fa] dark:border-[#2e254c] flex items-center justify-between gap-3 bg-gradient-to-r from-[#eee4ff]/70 to-[#def0ff]/70 dark:from-[#2b1d4a]/60 dark:to-[#162b47]/60">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] flex items-center gap-2">
              <ReceiptText className="w-6 h-6 text-[#5b2eff] dark:text-[#c4b5fd] shrink-0" />
              <span className="truncate">Split Bill · {tableLabel}</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#5e527a] dark:text-[#b9afd4] tabular-nums">
              {combined.codes.join(', ') || '-'} · Total{' '}
              <strong className="text-[#1f1735] dark:text-[#f5f2ff]">
                {formatRupiah(combined.grandTotal)}
              </strong>
              {combined.discountTotal > 0 && ` (diskon ${formatRupiah(combined.discountTotal)})`}
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup Split Bill"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-white/70 dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex gap-1.5 bg-[#f2ecff] dark:bg-[#221b38] p-1 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54]">
              <button
                type="button"
                onClick={() => setMode('rata')}
                className={`min-h-[42px] px-4 rounded-xl text-sm font-bold transition ${
                  mode === 'rata'
                    ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                    : 'text-[#5e527a] dark:text-[#b9afd4]'
                }`}
              >
                Bagi Rata
              </button>
              <button
                type="button"
                onClick={() => setMode('item')}
                className={`min-h-[42px] px-4 rounded-xl text-sm font-bold transition ${
                  mode === 'item'
                    ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                    : 'text-[#5e527a] dark:text-[#b9afd4]'
                }`}
              >
                Bagi Per Item
              </button>
            </div>

            <div className="flex items-center gap-2 bg-[#faf8ff] dark:bg-[#140f24] border border-[#e3dbf5] dark:border-[#342a54] rounded-2xl px-3 py-1.5">
              <Users className="w-4 h-4 text-[#5b2eff] dark:text-[#c4b5fd]" />
              <span className="text-xs font-bold text-[#5e527a] dark:text-[#b9afd4]">Orang:</span>
              <button
                type="button"
                aria-label="Kurangi orang"
                onClick={() => setPeopleCount((c) => Math.max(2, c - 1))}
                className="w-9 h-9 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#d6c2fc] flex items-center justify-center"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-7 text-center font-mono font-extrabold text-base text-[#1f1735] dark:text-[#f5f2ff] tabular-nums">
                {peopleCount}
              </span>
              <button
                type="button"
                aria-label="Tambah orang"
                onClick={() => setPeopleCount((c) => Math.min(12, c + 1))}
                className="w-9 h-9 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#d6c2fc] flex items-center justify-center"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Item Assignment List */}
          {mode === 'item' && (
            <div className="rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#f7f4ff] dark:bg-[#221b38] border-b border-[#e3dbf5] dark:border-[#342a54]">
                <p className="text-xs font-bold text-[#5e527a] dark:text-[#b9afd4]">
                  Tentukan tiap menu masuk tagihan siapa (diskon otomatis dibagi proporsional):
                </p>
              </div>
              <div className="divide-y divide-[#f2ecff] dark:divide-[#261f40]">
                {combined.items.map((item, idx) => {
                  const assignedIdx = Math.min(peopleCount - 1, assignments[idx] ?? 0);
                  return (
                    <div
                      key={`${item.recipeId}-${idx}`}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff] truncate">
                          {item.quantity}x {item.name}
                        </p>
                        <p className="text-xs font-mono text-[#6b5f87] dark:text-[#9f93be] tabular-nums">
                          {formatRupiah(item.unitPrice * item.quantity)}
                        </p>
                      </div>
                      <select
                        aria-label={`Pemilik tagihan ${item.name}`}
                        value={assignedIdx}
                        onChange={(e) =>
                          setAssignments((prev) => ({
                            ...prev,
                            [idx]: Number(e.target.value),
                          }))
                        }
                        className="min-h-[40px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm font-bold"
                      >
                        {Array.from({ length: peopleCount }, (_, pIdx) => (
                          <option key={pIdx} value={pIdx}>
                            Orang {pIdx + 1}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Per-person Breakdown Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {shares.map((share, idx) => (
              <div
                key={share.label}
                className="rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] bg-[#faf8ff] dark:bg-[#140f24] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm text-[#5b2eff] dark:text-[#c4b5fd]">
                      {share.label}
                    </span>
                    <span className="font-mono font-extrabold text-lg text-[#059669] dark:text-[#6ee7b7] tabular-nums">
                      {formatRupiah(share.total)}
                    </span>
                  </div>
                  {share.items.length > 0 ? (
                    <ul className="mt-2 space-y-1 text-xs text-[#473b66] dark:text-[#c9bfe2]">
                      {share.items.map((it, iIdx) => (
                        <li key={iIdx} className="flex justify-between gap-2">
                          <span className="truncate">
                            {it.quantity}x {it.name}
                          </span>
                          <span className="font-mono tabular-nums shrink-0">
                            {formatRupiah(it.amount)}
                          </span>
                        </li>
                      ))}
                      {share.discountShare > 0 && (
                        <li className="flex justify-between gap-2 text-[#be123c] dark:text-[#fda4af] font-semibold">
                          <span>Diskon proporsional</span>
                          <span className="font-mono tabular-nums">
                            -{formatRupiah(share.discountShare)}
                          </span>
                        </li>
                      )}
                    </ul>
                  ) : (
                    <p className="mt-1 text-xs text-[#6b5f87] dark:text-[#9f93be]">
                      {mode === 'rata' ? 'Porsi dibagi sama rata' : 'Belum ada item dipilih'}
                    </p>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(formatPersonText(idx), idx)}
                    className="flex-1 min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#1a142d] border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#3b3054] dark:text-[#d5cdee] inline-flex items-center justify-center gap-1"
                  >
                    {copiedIdx === idx ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#059669]" />
                        Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Salin
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onShareWa(formatPersonText(idx))}
                    className="flex-1 min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-[#059669] to-[#10b981] text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WA
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-[#ebe4fa] dark:border-[#2e254c] bg-[#faf8ff] dark:bg-[#140f24] flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={() => handleCopy(formatAllText(), 'all')}
            className="flex-1 min-h-[48px] px-4 rounded-2xl bg-[#1f1735] dark:bg-[#f5f2ff] text-white dark:text-[#1f1735] font-bold text-sm inline-flex items-center justify-center gap-2"
          >
            {copiedIdx === 'all' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copiedIdx === 'all' ? 'Semua Rincian Disalin!' : 'Salin Semua Tagihan'}
          </button>
          <button
            type="button"
            onClick={() => onShareWa(formatAllText())}
            className="flex-1 min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:brightness-105 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            Kirim Semua ke WA
          </button>
        </div>
      </div>
    </div>
  );
};
