import React, { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Printer, Trash2, X } from 'lucide-react';
import type {
  FoodWasteRecord,
  StaffProfile,
  StockItem,
  StockUnit,
  WasteReason,
} from '../types/kitchen';
import { downloadCsvFile, formatRupiah } from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';
import { getTodayStr } from '../data/seedData';

interface FoodWasteViewProps {
  user: StaffProfile;
  stockItems: StockItem[];
  wastes: FoodWasteRecord[];
  onAddWaste: (rec: FoodWasteRecord) => void;
  onUpdateWaste: (rec: FoodWasteRecord) => void;
  onDeleteWaste: (id: string) => void;
  onBulkDeleteWastes?: (ids: string[]) => void;
}

export const FoodWasteView: React.FC<FoodWasteViewProps> = ({
  user,
  stockItems,
  wastes,
  onAddWaste,
  onUpdateWaste,
  onDeleteWaste,
  onBulkDeleteWastes,
}) => {
  const today = getTodayStr();
  const [period, setPeriod] = useState<'harian' | 'mingguan' | 'bulanan'>('mingguan');
  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const [ingredientName, setIngredientName] = useState(stockItems[0]?.name || '');
  const [quantity, setQuantity] = useState('0.5');
  const [unit, setUnit] = useState<StockUnit>(stockItems[0]?.unit || 'Kg');
  const [reason, setReason] = useState<WasteReason>('Basi');
  const [unitCostOverride, setUnitCostOverride] = useState(String(stockItems[0]?.unitCost || 30000));
  const [wasteDate, setWasteDate] = useState(today);

  const canManage = canManageKitchen(user.role);

  useEffect(() => {
    if (!showEditor) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowEditor(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showEditor]);

  const filtered = useMemo(() => {
    const todayMs = new Date(`${today}T00:00:00`).getTime();
    return wastes.filter((w) => {
      if (period === 'harian') return w.date === today;
      const wMs = new Date(`${w.date}T00:00:00`).getTime();
      const diffDays = (todayMs - wMs) / (1000 * 60 * 60 * 24);
      if (period === 'mingguan') return diffDays <= 7;
      return diffDays <= 31;
    });
  }, [wastes, period, today]);

  const totalLoss = filtered.reduce((acc, w) => acc + w.estimatedLoss, 0);
  const showBulk = Boolean(canManage && onBulkDeleteWastes);
  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => filtered.some((w) => w.id === id)),
    [selectedIds, filtered]
  );
  const allFilteredSelected =
    filtered.length > 0 && validSelectedIds.length === filtered.length;

  const toggleSelectId = (id: string) => {
    setConfirmBulkDelete(false);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    setConfirmBulkDelete(false);
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((w) => w.id));
    }
  };

  const handleIngredientChange = (name: string) => {
    setIngredientName(name);
    const matched = stockItems.find((s) => s.name === name);
    if (matched) {
      setUnit(matched.unit);
      setUnitCostOverride(String(matched.unitCost));
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setIngredientName(stockItems[0]?.name || '');
    setQuantity('0.5');
    setUnit(stockItems[0]?.unit || 'Kg');
    setReason('Basi');
    setUnitCostOverride(String(stockItems[0]?.unitCost || 30000));
    setWasteDate(today);
    setShowEditor(true);
  };

  const openEditModal = (rec: FoodWasteRecord) => {
    setEditingId(rec.id);
    setIngredientName(rec.ingredientName);
    setQuantity(String(rec.quantity));
    setUnit(rec.unit);
    setReason(rec.reason);
    const derivedCost = rec.quantity > 0 ? Math.round(rec.estimatedLoss / rec.quantity) : 0;
    setUnitCostOverride(String(derivedCost));
    setWasteDate(rec.date);
    setShowEditor(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = Math.max(0.1, parseFloat(quantity) || 0.5);
    const cost = Math.max(0, parseInt(unitCostOverride, 10) || 0);
    const existing = editingId ? wastes.find((w) => w.id === editingId) : undefined;
    const payload: FoodWasteRecord = {
      id: editingId || `wst-${Date.now()}`,
      ingredientName: ingredientName.trim() || 'Bahan Lain',
      quantity: q,
      unit,
      reason,
      estimatedLoss: Math.round(q * cost),
      date: wasteDate || today,
      staffName: existing ? existing.staffName : user.name,
    };
    if (editingId) {
      onUpdateWaste(payload);
    } else {
      onAddWaste(payload);
    }
    setShowEditor(false);
  };

  const handleExport = () => {
    downloadCsvFile(
      `laporan-food-waste-${today}.csv`,
      ['Tanggal', 'Bahan', 'Jumlah', 'Satuan', 'Alasan', 'Estimasi Rugi (Rp)', 'Dicatat Oleh'],
      filtered.map((w) => [
        w.date,
        w.ingredientName,
        w.quantity,
        w.unit,
        w.reason,
        w.estimatedLoss,
        w.staffName,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight">
            Food Waste / Bahan Kebuang
          </h1>
          <p className="text-base text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Catat bahan yang terbuang biar Owner gampang pantau bocornya cuan
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[46px] px-4 rounded-2xl bg-white/90 dark:bg-[#221b38] border border-[#e3dbf5] dark:border-[#342a54] font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff] inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[46px] px-4 rounded-2xl bg-white/90 dark:bg-[#221b38] border border-[#e3dbf5] dark:border-[#342a54] font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff] inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Cetak PDF
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[46px] px-4 rounded-2xl bg-gradient-to-r from-[#e11d48] to-[#f43f5e] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center gap-2 shadow-md shadow-[#f43f5e]/25"
          >
            <Plus className="w-5 h-5" />
            Catat Waste
          </button>
        </div>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="y2k-card p-6">
          <p className="text-sm font-bold text-[#5e527a] dark:text-[#b9afd4]">Periode Rekap</p>
          <div className="mt-3 flex gap-1.5 bg-[#f2ecff] dark:bg-[#221b38] p-1 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54]">
            {(['harian', 'mingguan', 'bulanan'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`flex-1 min-h-[40px] rounded-xl text-sm font-bold capitalize transition ${
                  period === p
                    ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                    : 'text-[#5e527a] dark:text-[#b9afd4]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        <div className="y2k-card p-6">
          <p className="text-sm font-bold text-[#5e527a] dark:text-[#b9afd4]">Total Kejadian</p>
          <p className="mt-1 font-display text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tabular-nums">
            {filtered.length} log
          </p>
        </div>
        <div className="rounded-3xl bg-gradient-to-br from-[#ffe2ea] to-[#ffc8d8] dark:from-[#401528] dark:to-[#521b33] border border-[#f9b6cb] dark:border-[#732f4f] p-6">
          <p className="text-sm font-bold text-[#9f1239] dark:text-[#fecdd8]">Estimasi Rugi</p>
          <p className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-[#be123c] dark:text-[#fda4af] font-mono tabular-nums">
            {formatRupiah(totalLoss)}
          </p>
        </div>
      </section>

      {showBulk && validSelectedIds.length > 0 && (
        <div className="y2k-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-[#f9b6cb] dark:border-[#732f4f] bg-[#fff5f8] dark:bg-[#2a1420] no-print">
          <span className="text-sm font-bold text-[#9f1239] dark:text-[#fecdd8]">
            {validSelectedIds.length} log waste dipilih
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                setConfirmBulkDelete(false);
              }}
              className="min-h-[38px] px-3 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] text-xs font-bold text-[#473b66] dark:text-[#c9bfe2]"
            >
              Batal Pilih
            </button>
            {confirmBulkDelete ? (
              <button
                type="button"
                onClick={() => {
                  onBulkDeleteWastes?.(validSelectedIds);
                  setSelectedIds([]);
                  setConfirmBulkDelete(false);
                }}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#be123c] text-white text-xs font-bold"
              >
                Yakin Hapus {validSelectedIds.length}!
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBulkDelete(true)}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Terpilih
              </button>
            )}
          </div>
        </div>
      )}

      <section className="y2k-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#e5def5] dark:border-[#2e254c] bg-gradient-to-r from-[#ffe2ea]/70 to-[#eee4ff]/70 dark:from-[#401528]/60 dark:to-[#2b1d4a]/60 text-xs uppercase tracking-wide text-[#473b66] dark:text-[#c9bfe2]">
                {showBulk && (
                  <th className="py-3.5 pl-4 pr-2 w-10 no-print">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua log waste"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 accent-[#e11d48] rounded cursor-pointer"
                    />
                  </th>
                )}
                <th className="py-3.5 px-5 font-bold">Tanggal</th>
                <th className="py-3.5 px-4 font-bold">Nama Bahan</th>
                <th className="py-3.5 px-4 font-bold text-right">Jumlah</th>
                <th className="py-3.5 px-4 font-bold">Alasan</th>
                <th className="py-3.5 px-4 font-bold">Dicatat</th>
                <th className="py-3.5 px-4 font-bold text-right">Rugi</th>
                {canManage && <th className="py-3.5 px-5 font-bold text-right no-print">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2ecff] dark:divide-[#261f40] text-sm sm:text-base">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={(canManage ? 7 : 6) + (showBulk ? 1 : 0)}
                    className="py-10 text-center text-[#6b5f87] dark:text-[#9f93be]"
                  >
                    Mantap! Nggak ada food waste di periode ini.
                  </td>
                </tr>
              ) : (
                filtered.map((w) => {
                  const isConfirming = confirmDeleteId === w.id;
                  const isSelected = validSelectedIds.includes(w.id);
                  return (
                    <tr
                      key={w.id}
                      className={`hover:bg-[#f7f4ff] dark:hover:bg-[#201936] transition ${
                        isSelected ? 'bg-[#fff5f8] dark:bg-[#2a1420]/60' : ''
                      }`}
                    >
                      {showBulk && (
                        <td className="py-4 pl-4 pr-2 no-print">
                          <input
                            type="checkbox"
                            aria-label={`Pilih waste ${w.ingredientName}`}
                            checked={isSelected}
                            onChange={() => toggleSelectId(w.id)}
                            className="w-4 h-4 accent-[#e11d48] rounded cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="py-4 px-5 tabular-nums text-[#5e527a] dark:text-[#b9afd4]">
                        {w.date}
                      </td>
                      <td className="py-4 px-4 font-bold text-[#1f1735] dark:text-[#f5f2ff]">
                        {w.ingredientName}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#473b66] dark:text-[#c9bfe2]">
                        {w.quantity} {w.unit}
                      </td>
                      <td className="py-4 px-4 font-bold text-[#be123c] dark:text-[#fda4af]">
                        {w.reason}
                      </td>
                      <td className="py-4 px-4 text-[#5e527a] dark:text-[#b9afd4]">
                        {w.staffName}
                      </td>
                      <td className="py-4 px-4 text-right font-mono font-bold text-[#be123c] dark:text-[#fda4af] tabular-nums">
                        {formatRupiah(w.estimatedLoss)}
                      </td>
                      {canManage && (
                        <td className="py-4 px-5 text-right no-print">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              aria-label={`Edit waste ${w.ingredientName}`}
                              onClick={() => openEditModal(w)}
                              className="w-9 h-9 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] flex items-center justify-center"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {isConfirming ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteWaste(w.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="min-h-[36px] px-2.5 rounded-xl bg-[#be123c] text-white text-xs font-bold"
                                >
                                  Hapus!
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="min-h-[36px] px-2 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#5e527a] dark:text-[#b9afd4]"
                                >
                                  Batal
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Hapus waste ${w.ingredientName}`}
                                onClick={() => setConfirmDeleteId(w.id)}
                                className="w-9 h-9 rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showEditor && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowEditor(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] flex items-center gap-2">
                <Trash2 className="w-6 h-6 text-[#e11d48] dark:text-[#fda4af]" />
                {editingId ? 'Edit Log Waste' : 'Catat Bahan Kebuang'}
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowEditor(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="ws-name"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Pilih Bahan
                </label>
                <select
                  id="ws-name"
                  value={ingredientName}
                  onChange={(e) => handleIngredientChange(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] px-3 text-base bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff]"
                >
                  {!stockItems.some((s) => s.name === ingredientName) && ingredientName && (
                    <option value={ingredientName}>{ingredientName}</option>
                  )}
                  {stockItems.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name} ({s.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="ws-qty"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Jumlah Kebuang
                  </label>
                  <input
                    id="ws-qty"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ws-reason"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Alasan
                  </label>
                  <select
                    id="ws-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value as WasteReason)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] px-3 text-base bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff]"
                  >
                    <option value="Basi">Basi</option>
                    <option value="Gosong">Gosong</option>
                    <option value="Kelebihan Masak">Kelebihan Masak</option>
                    <option value="Expired">Expired</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="ws-cost"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Harga per {unit} (Rp)
                  </label>
                  <input
                    id="ws-cost"
                    type="number"
                    min="0"
                    value={unitCostOverride}
                    onChange={(e) => setUnitCostOverride(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ws-date"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Tanggal
                  </label>
                  <input
                    id="ws-date"
                    type="date"
                    value={wasteDate}
                    onChange={(e) => setWasteDate(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-gradient-to-r from-[#e11d48] to-[#f43f5e] hover:brightness-105 text-white font-bold"
                >
                  {editingId ? 'Simpan Perubahan' : 'Simpan Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
