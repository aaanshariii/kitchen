import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChefHat, Copy, MessageCircle, Printer, X } from 'lucide-react';
import type { BrandingConfig, KitchenOrder } from '../types/kitchen';
import { buildReceiptText, formatRupiah } from '../utils/kitchenLogic';
import { copyTextSafe } from '../utils/clipboard';

interface ReceiptModalProps {
  open: boolean;
  order: KitchenOrder | null;
  branding: BrandingConfig;
  receiptTemplate?: string;
  onShareWa: (message: string) => void;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  open,
  order,
  branding,
  receiptTemplate,
  onShareWa,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !order) return null;

  const receiptText = buildReceiptText(order, branding, receiptTemplate);
  const dateObj = new Date(order.createdAtMs);
  const formattedTime = `${String(dateObj.getDate()).padStart(2, '0')}/${String(
    dateObj.getMonth() + 1
  ).padStart(2, '0')}/${dateObj.getFullYear()} · ${String(dateObj.getHours()).padStart(
    2,
    '0'
  )}:${String(dateObj.getMinutes()).padStart(2, '0')}`;
  const subtotal = order.subtotalAmount ?? order.totalAmount;
  const discount = order.discountAmount ?? 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Struk Order ${order.orderCode}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#140d26]/60 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between no-print">
          <div className="flex items-center gap-2 text-[#059669] dark:text-[#6ee7b7] font-bold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span>Struk Siap</span>
          </div>
          <button
            type="button"
            aria-label="Tutup struk"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable thermal-style receipt card */}
        <div className="rounded-2xl border border-dashed border-[#c8bce8] dark:border-[#4b3c75] bg-[#faf8ff] dark:bg-[#140f24] p-5 space-y-4 text-[#1f1735] dark:text-[#f5f2ff]">
          <div className="text-center space-y-1.5 border-b border-dashed border-[#d7ccef] dark:border-[#3c305e] pb-4">
            <div className="mx-auto w-12 h-12 rounded-2xl overflow-hidden bg-gradient-to-br from-[#5b2eff] to-[#8b5cf6] text-white flex items-center justify-center">
              {branding.logoDataUrl ? (
                <img
                  src={branding.logoDataUrl}
                  alt={branding.appName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <ChefHat className="w-6 h-6" />
              )}
            </div>
            <h2 className="font-display text-lg font-extrabold">{branding.appName}</h2>
            <p className="text-xs text-[#6b5f87] dark:text-[#a89bc7]">{branding.slogan}</p>
          </div>

          <div className="text-xs space-y-1 text-[#4c3e6b] dark:text-[#c9bfe2]">
            <div className="flex justify-between gap-2">
              <span>Kode Order</span>
              <span className="font-mono font-bold text-[#1f1735] dark:text-[#f5f2ff]">
                {order.orderCode}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Meja / Tamu</span>
              <span className="font-bold text-[#1f1735] dark:text-[#f5f2ff]">
                {order.tableNumber} · {order.customerName}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Waktu</span>
              <span className="font-mono tabular-nums">{formattedTime}</span>
            </div>
            {order.paymentMethod && (
              <div className="flex justify-between gap-2">
                <span>Metode Bayar</span>
                <span className="font-bold">{order.paymentMethod}</span>
              </div>
            )}
          </div>

          <div className="border-y border-dashed border-[#d7ccef] dark:border-[#3c305e] py-3 space-y-2">
            {order.items.map((item, idx) => (
              <div key={`${item.recipeId}-${idx}`} className="flex items-start justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-[#1f1735] dark:text-[#f5f2ff]">{item.name}</p>
                  <p className="text-xs text-[#6b5f87] dark:text-[#9f93be] font-mono tabular-nums">
                    {item.quantity} × {formatRupiah(item.unitPrice)}
                  </p>
                </div>
                <span className="font-mono font-bold tabular-nums shrink-0">
                  {formatRupiah(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-[#4c3e6b] dark:text-[#c9bfe2]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatRupiah(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-[#be123c] dark:text-[#fda4af]">
                <span>Diskon</span>
                <span className="font-mono tabular-nums">-{formatRupiah(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold pt-1 border-t border-[#e3dbf5] dark:border-[#342a54]">
              <span>TOTAL</span>
              <span className="font-mono tabular-nums text-[#5b2eff] dark:text-[#c4b5fd]">
                {formatRupiah(order.totalAmount)}
              </span>
            </div>
            {typeof order.paidAmount === 'number' && order.paidAmount > 0 && (
              <div className="flex justify-between text-[#4c3e6b] dark:text-[#c9bfe2] pt-1">
                <span>Dibayar</span>
                <span className="font-mono tabular-nums">{formatRupiah(order.paidAmount)}</span>
              </div>
            )}
            {typeof order.changeAmount === 'number' && order.changeAmount > 0 && (
              <div className="flex justify-between font-bold text-[#059669] dark:text-[#6ee7b7]">
                <span>Kembalian</span>
                <span className="font-mono tabular-nums">{formatRupiah(order.changeAmount)}</span>
              </div>
            )}
          </div>

          {order.notes && (
            <div className="text-xs rounded-xl bg-white dark:bg-[#1a142d] border border-[#e3dbf5] dark:border-[#342a54] p-2.5 text-[#4c3e6b] dark:text-[#c9bfe2]">
              Catatan: {order.notes}
            </div>
          )}

          <p className="text-center text-xs text-[#6b5f87] dark:text-[#a89bc7] pt-1">
            {branding.receiptFooter || 'Makasih udah order!'}
          </p>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-3 gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[46px] rounded-2xl bg-[#eee4ff] dark:bg-[#2a1d4a] border border-[#d6c2fb] dark:border-[#4b3878] text-[#452291] dark:text-[#dfd0ff] text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            Cetak
          </button>
          <button
            type="button"
            onClick={async () => {
              const ok = await copyTextSafe(receiptText);
              if (ok) {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
              }
            }}
            className="min-h-[46px] rounded-2xl bg-[#1f1735] dark:bg-[#f5f2ff] text-white dark:text-[#1f1735] text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Copy className="w-4 h-4" />
            {copied ? 'Ke-copy!' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() => {
              onShareWa(receiptText);
              onClose();
            }}
            className="min-h-[46px] rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4" />
            Kirim WA
          </button>
        </div>
      </div>
    </div>
  );
};
