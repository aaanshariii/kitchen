import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Copy,
  MessageCircle,
  Plus,
  ShoppingCart,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { PreOrder, Recipe, StockItem } from '../types/kitchen';
import {
  type KitchenCalcUnit,
  type KitchenUnitFamily,
  buildAutoShoppingPlan,
  convertKitchenUnit,
  formatAutoShoppingWaMessage,
  formatRupiah,
  getCompatibleKitchenUnits,
  getKitchenUnitMeta,
} from '../utils/kitchenLogic';
import { copyTextSafe } from '../utils/clipboard';
import { getTodayStr } from '../data/seedData';

interface UnitShoppingModalProps {
  open: boolean;
  initialTab?: 'converter' | 'shopping';
  recipes: Recipe[];
  stockItems: StockItem[];
  preOrders: PreOrder[];
  brandingName: string;
  headChefPhone: string;
  onOpenWaShare: (message: string, defaultPhone?: string, title?: string) => void;
  onClose: () => void;
}

const FAMILY_OPTIONS: { id: KitchenUnitFamily; label: string; defaultFrom: KitchenCalcUnit; defaultTo: KitchenCalcUnit }[] = [
  { id: 'weight', label: 'Berat', defaultFrom: 'kg', defaultTo: 'gram' },
  { id: 'volume', label: 'Volume', defaultFrom: 'sdm', defaultTo: 'ml' },
  { id: 'count', label: 'Jumlah / Batch', defaultFrom: 'lusin', defaultTo: 'pcs' },
];

export const UnitShoppingModal: React.FC<UnitShoppingModalProps> = ({
  open,
  initialTab = 'converter',
  recipes,
  stockItems,
  preOrders,
  brandingName,
  headChefPhone,
  onOpenWaShare,
  onClose,
}) => {
  const today = getTodayStr();
  const [tab, setTab] = useState<'converter' | 'shopping'>(initialTab);

  // Unit converter state
  const [family, setFamily] = useState<KitchenUnitFamily>('weight');
  const [valueInput, setValueInput] = useState('1.5');
  const [fromUnit, setFromUnit] = useState<KitchenCalcUnit>('kg');
  const [toUnit, setToUnit] = useState<KitchenCalcUnit>('gram');

  // Auto shopping plan state
  const [planItems, setPlanItems] = useState<{ recipeId: string; portions: number }[]>([]);
  const [planNote, setPlanNote] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    if (planItems.length === 0 && recipes.length > 0) {
      setPlanItems([{ recipeId: recipes[0].id, portions: 20 }]);
    }
  }, [open, initialTab, recipes, planItems.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const compatibleUnits = useMemo(() => getCompatibleKitchenUnits(fromUnit), [fromUnit]);

  const convertedValue = useMemo(() => {
    const num = parseFloat(valueInput.replace(',', '.'));
    if (!Number.isFinite(num)) return null;
    return convertKitchenUnit(num, fromUnit, toUnit);
  }, [valueInput, fromUnit, toUnit]);

  const activePreOrders = useMemo(
    () =>
      preOrders.filter(
        (po) => po.status === 'confirmed' || po.status === 'disiapkan'
      ),
    [preOrders]
  );

  const shoppingPlan = useMemo(
    () => buildAutoShoppingPlan(planItems, recipes, stockItems),
    [planItems, recipes, stockItems]
  );

  const waMessage = useMemo(
    () => formatAutoShoppingWaMessage(shoppingPlan, brandingName, today, planNote.trim() || undefined),
    [shoppingPlan, brandingName, today, planNote]
  );

  const handleSelectFamily = (nextFamily: KitchenUnitFamily) => {
    const meta = FAMILY_OPTIONS.find((f) => f.id === nextFamily);
    if (!meta) return;
    setFamily(nextFamily);
    setFromUnit(meta.defaultFrom);
    setToUnit(meta.defaultTo);
  };

  const handlePullActivePreOrders = () => {
    const map = new Map<string, number>();
    for (const po of activePreOrders) {
      for (const item of po.items) {
        map.set(item.recipeId, (map.get(item.recipeId) || 0) + item.quantity);
      }
    }
    const pulled = Array.from(map.entries()).map(([recipeId, portions]) => ({
      recipeId,
      portions,
    }));
    if (pulled.length > 0) {
      setPlanItems(pulled);
      setPlanNote(`Tarik dari ${activePreOrders.length} Pre-Order aktif`);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kalkulator Konversi Satuan dan Belanja Otomatis"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#140d26]/60 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-5 sm:p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] flex items-center gap-2">
              <Calculator className="w-6 h-6 text-[#5b2eff] dark:text-[#c4b5fd]" />
              <span>Konverter &amp; Belanja Otomatis</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#5e527a] dark:text-[#b9afd4] mt-0.5">
              Hitung konversi takaran dapur dan susun daftar belanja dari resep atau Pre-Order.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup kalkulator"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f2edff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="flex gap-1.5 bg-[#f2ecff] dark:bg-[#221b38] p-1 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] w-fit">
          <button
            type="button"
            onClick={() => setTab('converter')}
            className={`min-h-[42px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition whitespace-nowrap ${
              tab === 'converter'
                ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                : 'text-[#5e527a] dark:text-[#b9afd4]'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Konverter Satuan</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('shopping')}
            className={`min-h-[42px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition whitespace-nowrap ${
              tab === 'shopping'
                ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                : 'text-[#5e527a] dark:text-[#b9afd4]'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Belanja Otomatis</span>
          </button>
        </div>

        {tab === 'converter' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {FAMILY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectFamily(opt.id)}
                  className={`min-h-[40px] px-4 rounded-xl text-sm font-bold border transition whitespace-nowrap ${
                    family === opt.id
                      ? 'bg-[#1f1735] dark:bg-[#f5f2ff] text-white dark:text-[#1f1735] border-[#1f1735] dark:border-[#f5f2ff]'
                      : 'bg-white dark:bg-[#140f24] text-[#4c3e6b] dark:text-[#c7bce0] border-[#dfd7f2] dark:border-[#342a54]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <label htmlFor="conv-val" className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                  Nilai
                </label>
                <input
                  id="conv-val"
                  type="number"
                  step="any"
                  value={valueInput}
                  onChange={(e) => setValueInput(e.target.value)}
                  className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-mono tabular-nums"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="conv-from" className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                  Dari Satuan
                </label>
                <select
                  id="conv-from"
                  value={fromUnit}
                  onChange={(e) => setFromUnit(e.target.value as KitchenCalcUnit)}
                  className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                >
                  {compatibleUnits.map((u) => (
                    <option key={u} value={u}>
                      {getKitchenUnitMeta(u).label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 flex justify-center">
                <button
                  type="button"
                  aria-label="Tukar satuan"
                  onClick={() => {
                    const prev = fromUnit;
                    setFromUnit(toUnit);
                    setToUnit(prev);
                  }}
                  className="min-h-[48px] w-full sm:w-12 rounded-2xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] flex items-center justify-center font-bold"
                >
                  <ArrowLeftRight className="w-5 h-5" />
                </button>
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="conv-to" className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                  Ke Satuan
                </label>
                <select
                  id="conv-to"
                  value={toUnit}
                  onChange={(e) => setToUnit(e.target.value as KitchenCalcUnit)}
                  className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                >
                  {compatibleUnits.map((u) => (
                    <option key={u} value={u}>
                      {getKitchenUnitMeta(u).label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-3xl bg-gradient-to-br from-[#eee4ff] to-[#def0ff] dark:from-[#2b1d4a] dark:to-[#162b47] border border-[#d6c2fc] dark:border-[#3b4c7a] p-5 text-center space-y-1">
              <p className="text-xs font-bold text-[#4c2294] dark:text-[#c4b5fd]">
                Hasil Konversi
              </p>
              <p className="font-mono text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tabular-nums">
                {convertedValue === null ? '—' : `${convertedValue} ${toUnit}`}
              </p>
              <p className="text-xs text-[#5e527a] dark:text-[#c7bce0] tabular-nums">
                {valueInput || 0} {fromUnit} = {convertedValue ?? '—'} {toUnit}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {[
                { label: '1 kg = 10 ons', f: 'weight' as const, v: '1', from: 'kg' as const, to: 'ons' as const },
                { label: '1 sdm = 15 ml', f: 'volume' as const, v: '1', from: 'sdm' as const, to: 'ml' as const },
                { label: '1 cup = 240 ml', f: 'volume' as const, v: '1', from: 'cup' as const, to: 'ml' as const },
                { label: '1 lusin = 12 pcs', f: 'count' as const, v: '1', from: 'lusin' as const, to: 'pcs' as const },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setFamily(preset.f);
                    setValueInput(preset.v);
                    setFromUnit(preset.from);
                    setToUnit(preset.to);
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-[#f7f4ff] dark:bg-[#221b38] hover:bg-[#eee4ff] dark:hover:bg-[#2b2246] border border-[#e3dbf5] dark:border-[#342a54] font-semibold text-[#3b3054] dark:text-[#d5cdee] transition"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#1f1735] dark:text-[#f5f2ff]">
                Rencana Produksi (Resep × Porsi)
              </p>
              <div className="flex flex-wrap gap-2">
                {activePreOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={handlePullActivePreOrders}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#ddf8ee] dark:bg-[#0e352b] text-[#0b4a37] dark:text-[#c7f9e7] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Tarik dari {activePreOrders.length} PO Aktif</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={recipes.length === 0}
                  onClick={() => {
                    const first = recipes[0];
                    if (!first) return;
                    setPlanItems((prev) => [...prev, { recipeId: first.id, portions: 10 }]);
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Menu</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {planItems.map((entry, idx) => (
                <div key={`${entry.recipeId}-${idx}`} className="flex items-center gap-2">
                  <select
                    aria-label={`Resep rencana ke-${idx + 1}`}
                    value={entry.recipeId}
                    onChange={(e) =>
                      setPlanItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, recipeId: e.target.value } : row
                        )
                      )
                    }
                    className="flex-1 min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  >
                    {recipes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label={`Porsi rencana ke-${idx + 1}`}
                    type="number"
                    min="1"
                    value={entry.portions}
                    onChange={(e) =>
                      setPlanItems((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? { ...row, portions: Math.max(1, parseInt(e.target.value, 10) || 1) }
                            : row
                        )
                      )
                    }
                    className="w-24 min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-2.5 text-sm font-mono tabular-nums"
                  />
                  <span className="text-xs font-bold text-[#6b5f87] dark:text-[#9f93be] whitespace-nowrap">
                    porsi
                  </span>
                  <button
                    type="button"
                    aria-label="Hapus resep dari rencana"
                    onClick={() => setPlanItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-[#ffe2ea] dark:hover:bg-[#3a162a] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm min-w-[500px]">
                  <thead>
                    <tr className="bg-[#f4f0ff] dark:bg-[#221b38] text-xs text-[#473b66] dark:text-[#c9bfe2]">
                      <th className="py-2.5 px-4 font-bold">Bahan</th>
                      <th className="py-2.5 px-3 font-bold text-right">Butuh</th>
                      <th className="py-2.5 px-3 font-bold text-right">Stok</th>
                      <th className="py-2.5 px-3 font-bold text-right">Kurang</th>
                      <th className="py-2.5 px-4 font-bold text-right">Est. Biaya</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f2ecff] dark:divide-[#261f40]">
                    {shoppingPlan.rows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-[#6b5f87] dark:text-[#9f93be]">
                          Tambahkan minimal 1 resep untuk melihat kebutuhan bahan.
                        </td>
                      </tr>
                    ) : (
                      shoppingPlan.rows.map((row) => (
                        <tr key={row.stockItemId}>
                          <td className="py-2.5 px-4">
                            <p className="font-bold text-[#1f1735] dark:text-[#f5f2ff]">{row.name}</p>
                            <p className="text-[11px] text-[#6b5f87] dark:text-[#9f93be]">
                              {row.sourceRecipes.join(', ')}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {row.required} {row.unit}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#5e527a] dark:text-[#b9afd4]">
                            {row.available} {row.unit}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums ${
                              row.shortage > 0
                                ? 'text-[#c2410c] dark:text-[#fdba74]'
                                : 'text-[#059669] dark:text-[#6ee7b7]'
                            }`}
                          >
                            {row.shortage > 0 ? `${row.shortage} ${row.unit}` : 'Cukup'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums">
                            {row.shortage > 0 ? formatRupiah(row.estimatedCost) : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 bg-[#faf8ff] dark:bg-[#140f24] border-t border-[#e3dbf5] dark:border-[#342a54] flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-[#5e527a] dark:text-[#b9afd4]">
                  {shoppingPlan.shortageRows.length} bahan perlu dibeli
                </span>
                <span className="font-mono font-extrabold text-[#c2410c] dark:text-[#fdba74] tabular-nums">
                  Est. Total {formatRupiah(shoppingPlan.totalEstimatedCost)}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="auto-shop-note" className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                Catatan Tambahan (opsional)
              </label>
              <input
                id="auto-shop-note"
                value={planNote}
                onChange={(e) => setPlanNote(e.target.value)}
                placeholder="Kirim pagi jam 06:00 sebelum prep..."
                className="w-full min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-sm"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextSafe(waMessage);
                  if (ok) {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2200);
                  }
                }}
                className="flex-1 min-h-[48px] rounded-2xl bg-[#1f1735] dark:bg-[#f5f2ff] hover:opacity-90 text-white dark:text-[#1f1735] font-bold text-sm inline-flex items-center justify-center gap-2"
              >
                <Copy className="w-4 h-4" />
                <span>{copied ? 'Udah Ke-copy!' : 'Copy Daftar Belanja'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenWaShare(waMessage, headChefPhone, 'Kirim Daftar Belanja Otomatis ke WA');
                  onClose();
                }}
                className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:brightness-105 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Kirim ke WA Supplier</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
