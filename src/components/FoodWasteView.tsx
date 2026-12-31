import React, { useMemo, useState } from 'react';
import { Download, Plus, Printer, Trash2, X } from 'lucide-react';
import type {
  FoodWasteRecord,
  StaffProfile,
  StockItem,
  StockUnit,
  WasteReason,
} from '../types/kitchen';
import { downloadCsvFile, formatRupiah } from '../utils/kitchenLogic';
import { getTodayStr } from '../data/seedData';

interface FoodWasteViewProps {
  user: StaffProfile;
  stockItems: StockItem[];
  wastes: FoodWasteRecord[];
  onAddWaste: (rec: FoodWasteRecord) => void;
}

export const FoodWasteView: React.FC<FoodWasteViewProps> = ({
  user,
  stockItems,
  wastes,
  onAddWaste,
}) => {
  const today = getTodayStr();
  const [period, setPeriod] = useState<'harian' | 'mingguan' | 'bulanan'>('mingguan');
  const [showAdd, setShowAdd] = useState(false);

  const [ingredientName, setIngredientName] = useState(stockItems[0]?.name || '');
  const [quantity, setQuantity] = useState('0.5');
  const [unit, setUnit] = useState<StockUnit>(stockItems[0]?.unit || 'Kg');
  const [reason, setReason] = useState<WasteReason>('Basi');
  const [unitCostOverride, setUnitCostOverride] = useState(String(stockItems[0]?.unitCost || 30000));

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

  const handleIngredientChange = (name: string) => {
    setIngredientName(name);
    const matched = stockItems.find((s) => s.name === name);
    if (matched) {
      setUnit(matched.unit);
      setUnitCostOverride(String(matched.unitCost));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = Math.max(0.1, parseFloat(quantity) || 0.5);
    const cost = Math.max(0, parseInt(unitCostOverride, 10) || 0);
    onAddWaste({
      id: `wst-${Date.now()}`,
      ingredientName: ingredientName.trim() || 'Bahan Lain',
      quantity: q,
      unit,
      reason,
      estimatedLoss: Math.round(q * cost),
      date: today,
      staffName: user.name,
    });
    setShowAdd(false);
  };

  const handleExport = () => {
    downloadCsvFile(
      `laporan-food-waste-${today}.csv`,
      ['Tanggal', 'Bahan', 'Jumlah', 'Satuan', 'Alasan', 'Estimasi Rugi (Rp)', 'Dicatat Oleh'],
      filtered.map((w) => [w.date, w.ingredientName, w.quantity, w.unit, w.reason, w.estimatedLoss, w.staffName])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Food Waste / Buangan</h1>
          <p className="text-base text-slate-600 mt-1">
            Catat bahan yang terbuang agar Owner bisa mengontrol kerugian dapur
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[48px] px-4 rounded-xl bg-white border border-slate-300 font-bold text-sm text-slate-800 inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Download Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[48px] px-4 rounded-xl bg-white border border-slate-300 font-bold text-sm text-slate-800 inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Cetak PDF
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="min-h-[48px] px-4 rounded-xl bg-red-700 hover:bg-red-800 text-white font-bold text-base inline-flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Catat Buangan
          </button>
        </div>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl border border-slate-200 p-6">
          <p className="text-base font-semibold text-slate-600">Periode Rekap</p>
          <div className="mt-3 flex gap-1.5 bg-slate-100 p-1 rounded-xl">
            {(['harian', 'mingguan', 'bulanan'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`flex-1 min-h-[40px] rounded-lg text-sm font-bold capitalize transition ${
                  period === p ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-6">
          <p className="text-base font-semibold text-slate-600">Jumlah Kejadian</p>
          <p className="mt-1 text-4xl font-extrabold text-slate-900 tabular-nums">
            {filtered.length} catatan
          </p>
        </div>
        <div className="bg-red-50 rounded-3xl border border-red-200 p-6">
          <p className="text-base font-semibold text-red-800">Estimasi Kerugian</p>
          <p className="mt-1 text-4xl font-extrabold text-red-700 font-mono tabular-nums">
            {formatRupiah(totalLoss)}
          </p>
        </div>
      </section>

      <section className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-sm text-slate-600">
                <th className="py-3.5 px-5 font-bold">Tanggal</th>
                <th className="py-3.5 px-4 font-bold">Nama Bahan</th>
                <th className="py-3.5 px-4 font-bold text-right">Jumlah</th>
                <th className="py-3.5 px-4 font-bold">Alasan</th>
                <th className="py-3.5 px-4 font-bold">Staff</th>
                <th className="py-3.5 px-5 font-bold text-right">Kerugian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-base">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Tidak ada catatan food waste pada periode ini.
                  </td>
                </tr>
              ) : (
                filtered.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50">
                    <td className="py-4 px-5 tabular-nums text-slate-700">{w.date}</td>
                    <td className="py-4 px-4 font-bold text-slate-900">{w.ingredientName}</td>
                    <td className="py-4 px-4 text-right font-mono tabular-nums text-slate-800">
                      {w.quantity} {w.unit}
                    </td>
                    <td className="py-4 px-4 font-semibold text-red-700">{w.reason}</td>
                    <td className="py-4 px-4 text-slate-700">{w.staffName}</td>
                    <td className="py-4 px-5 text-right font-mono font-bold text-red-700 tabular-nums">
                      {formatRupiah(w.estimatedLoss)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                <Trash2 className="w-6 h-6 text-red-600" />
                Catat Bahan Terbuang
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowAdd(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="ws-name" className="block text-sm font-bold text-slate-700 mb-1">
                  Pilih Bahan
                </label>
                <select
                  id="ws-name"
                  value={ingredientName}
                  onChange={(e) => handleIngredientChange(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3 text-base bg-white"
                >
                  {stockItems.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name} ({s.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ws-qty" className="block text-sm font-bold text-slate-700 mb-1">
                    Jumlah Terbuang
                  </label>
                  <input
                    id="ws-qty"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
                <div>
                  <label htmlFor="ws-reason" className="block text-sm font-bold text-slate-700 mb-1">
                    Alasan
                  </label>
                  <select
                    id="ws-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value as WasteReason)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3 text-base bg-white"
                  >
                    <option value="Basi">Basi</option>
                    <option value="Gosong">Gosong</option>
                    <option value="Kelebihan Masak">Kelebihan Masak</option>
                    <option value="Expired">Expired</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="ws-cost" className="block text-sm font-bold text-slate-700 mb-1">
                  Harga per {unit} (Rp)
                </label>
                <input
                  id="ws-cost"
                  type="number"
                  min="0"
                  value={unitCostOverride}
                  onChange={(e) => setUnitCostOverride(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-slate-300 font-bold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-red-700 hover:bg-red-800 text-white font-bold"
                >
                  Simpan Catatan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
