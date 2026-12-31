import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  MessageCircle,
  Plus,
  Printer,
  X,
} from 'lucide-react';
import type {
  AttendanceRecord,
  ExpenseCategory,
  ExpenseRecord,
  FoodWasteRecord,
  KitchenOrder,
  SalesHistoryPoint,
  StockItem,
} from '../types/kitchen';
import {
  calculateDailySummary,
  downloadCsvFile,
  formatRupiah,
  getStockStatus,
} from '../utils/kitchenLogic';
import { getTodayStr } from '../data/seedData';

interface ReportsViewProps {
  orders: KitchenOrder[];
  stockItems: StockItem[];
  wastes: FoodWasteRecord[];
  attendance: AttendanceRecord[];
  expenses: ExpenseRecord[];
  salesHistory: SalesHistoryPoint[];
  headChefPhone: string;
  onAddExpense: (rec: ExpenseRecord) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  orders,
  stockItems,
  wastes,
  attendance,
  expenses,
  salesHistory,
  headChefPhone,
  onAddExpense,
}) => {
  const today = getTodayStr();
  const [recapPeriod, setRecapPeriod] = useState<'mingguan' | 'bulanan'>('mingguan');
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [copied, setCopied] = useState(false);

  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Bahan Baku');
  const [expAmount, setExpAmount] = useState('150000');
  const [expNote, setExpNote] = useState('');

  const daily = useMemo(
    () => calculateDailySummary(orders, expenses, wastes, today),
    [orders, expenses, wastes, today]
  );

  // Merge live today numbers into history chart
  const chartData = useMemo(() => {
    return salesHistory.map((point) =>
      point.date === today
        ? {
            ...point,
            ordersCount: daily.totalOrders,
            revenue: daily.totalRevenue,
            expense: daily.totalExpense,
          }
        : point
    );
  }, [salesHistory, today, daily]);

  const weeklyOrders = chartData.reduce((acc, p) => acc + p.ordersCount, 0);
  const weeklyRevenue = chartData.reduce((acc, p) => acc + p.revenue, 0);
  const weeklyExpense = chartData.reduce((acc, p) => acc + p.expense, 0);

  // Monthly projection / aggregate from weekly baseline
  const displayOrders = recapPeriod === 'mingguan' ? weeklyOrders : Math.round(weeklyOrders * 4.2);
  const displayRevenue = recapPeriod === 'mingguan' ? weeklyRevenue : Math.round(weeklyRevenue * 4.2);
  const displayExpense = recapPeriod === 'mingguan' ? weeklyExpense : Math.round(weeklyExpense * 4.2);

  const lowStockCount = stockItems.filter((s) => {
    const st = getStockStatus(s, today);
    return st === 'habis' || st === 'menipis';
  }).length;

  // Most wasted ingredient ranking
  const topWasted = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of wastes) {
      map.set(w.ingredientName, (map.get(w.ingredientName) || 0) + w.estimatedLoss);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [wastes]);

  // Punctual staff ranking
  const topStaff = useMemo(() => {
    const map = new Map<string, { hadir: number; total: number }>();
    for (const a of attendance) {
      const prev = map.get(a.staffName) || { hadir: 0, total: 0 };
      map.set(a.staffName, {
        hadir: prev.hadir + (a.status === 'hadir' ? 1 : 0),
        total: prev.total + 1,
      });
    }
    return [...map.entries()].sort((a, b) => b[1].hadir - a[1].hadir).slice(0, 4);
  }, [attendance]);

  const maxOrdersBar = Math.max(1, ...chartData.map((d) => d.ordersCount));

  const reportShareText = `*LAPORAN DAPUR (${today})*\n\n• Total Order Hari Ini: ${daily.totalOrders}\n• Penjualan Hari Ini: ${formatRupiah(daily.totalRevenue)}\n• Pengeluaran Hari Ini: ${formatRupiah(daily.totalExpense)}\n• Food Waste Hari Ini: ${formatRupiah(daily.totalWasteLoss)}\n• Stok Menipis/Habis: ${lowStockCount} bahan\n\n*Rekap ${recapPeriod === 'mingguan' ? 'Mingguan' : 'Bulanan'}*\n• Total Order: ${displayOrders}\n• Total Penjualan: ${formatRupiah(displayRevenue)}\n• Total Pengeluaran: ${formatRupiah(displayExpense)}`;

  const waHref = `https://wa.me/${headChefPhone.replace(/\D/g, '')}?text=${encodeURIComponent(reportShareText)}`;

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim()) return;
    onAddExpense({
      id: `exp-${Date.now()}`,
      title: expTitle.trim(),
      category: expCategory,
      amount: Math.max(0, parseInt(expAmount, 10) || 0),
      date: today,
      note: expNote.trim() || undefined,
    });
    setExpTitle('');
    setExpNote('');
    setShowAddExpense(false);
  };

  const handleExportCsv = () => {
    downloadCsvFile(
      `laporan-pengeluaran-penjualan-${today}.csv`,
      ['Tanggal', 'Label', 'Jumlah Order', 'Penjualan (Rp)', 'Pengeluaran (Rp)'],
      chartData.map((p) => [p.date, p.label, p.ordersCount, p.revenue, p.expense])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Laporan Owner & Keuangan</h1>
          <p className="text-base text-slate-600 mt-1">
            Ringkasan order harian, pengeluaran dapur, dan rekap penjualan mingguan / bulanan
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button
            type="button"
            onClick={() => setShowAddExpense(true)}
            className="min-h-[48px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Catat Pengeluaran
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[48px] px-4 rounded-xl bg-white border border-slate-300 font-bold text-sm text-slate-800 inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[48px] px-4 rounded-xl bg-white border border-slate-300 font-bold text-sm text-slate-800 inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            PDF
          </button>
        </div>
      </div>

      {/* Daily Headline KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl border border-slate-200 p-5">
          <p className="text-sm font-semibold text-slate-600">Total Order Hari Ini</p>
          <p className="mt-1 text-4xl font-extrabold text-slate-900 tabular-nums">
            {daily.totalOrders}
          </p>
          <p className="mt-1 text-sm text-emerald-700 font-semibold">Otomatis dari KDS</p>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-5">
          <p className="text-sm font-semibold text-slate-600">Penjualan Hari Ini</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-700 font-mono tabular-nums">
            {formatRupiah(daily.totalRevenue)}
          </p>
          <p className="mt-1 text-sm text-slate-500">Omzet kotor masuk</p>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-5">
          <p className="text-sm font-semibold text-slate-600">Pengeluaran Hari Ini</p>
          <p className="mt-1 text-3xl font-extrabold text-amber-700 font-mono tabular-nums">
            {formatRupiah(daily.totalExpense)}
          </p>
          <p className="mt-1 text-sm text-slate-500">Belanja bahan & gas</p>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-5">
          <p className="text-sm font-semibold text-slate-600">Food Waste Hari Ini</p>
          <p className="mt-1 text-3xl font-extrabold text-red-700 font-mono tabular-nums">
            {formatRupiah(daily.totalWasteLoss)}
          </p>
          <p className="mt-1 text-sm text-slate-500">Stok menipis: {lowStockCount} bahan</p>
        </div>
      </section>

      {/* Weekly / Monthly Recap & Order Bar Chart */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Grafik Order per Hari</h2>
              <p className="text-sm text-slate-500">7 hari terakhir (sinkron real-time hari ini)</p>
            </div>
            <div className="flex gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setRecapPeriod('mingguan')}
                className={`min-h-[38px] px-3.5 rounded-lg text-sm font-bold ${
                  recapPeriod === 'mingguan' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Mingguan
              </button>
              <button
                type="button"
                onClick={() => setRecapPeriod('bulanan')}
                className={`min-h-[38px] px-3.5 rounded-lg text-sm font-bold ${
                  recapPeriod === 'bulanan' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Bulanan
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-48 pt-6">
            {chartData.map((point) => {
              const heightPct = Math.max(8, Math.round((point.ordersCount / maxOrdersBar) * 100));
              const isToday = point.date === today;
              return (
                <div key={point.date} className="flex flex-col items-center h-full justify-end gap-2">
                  <span className="text-xs font-mono font-bold text-slate-700 tabular-nums">
                    {point.ordersCount}
                  </span>
                  <div className="w-full flex items-end justify-center flex-1">
                    <div
                      className={`w-full max-w-[44px] rounded-t-xl transition-all ${
                        isToday ? 'bg-emerald-600' : 'bg-blue-600'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                    {point.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-slate-500">
                Total Order ({recapPeriod === 'mingguan' ? '7 hari' : 'Estimasi 30 hari'})
              </p>
              <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {displayOrders} order
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Penjualan</p>
              <p className="text-2xl font-extrabold text-emerald-700 font-mono tabular-nums">
                {formatRupiah(displayRevenue)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Pengeluaran</p>
              <p className="text-2xl font-extrabold text-amber-700 font-mono tabular-nums">
                {formatRupiah(displayExpense)}
              </p>
            </div>
          </div>
        </div>

        {/* Share + Rankings */}
        <div className="xl:col-span-5 space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-xl font-bold text-slate-900">Bagikan Laporan ke Owner</h2>
            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[50px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-base inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-5 h-5" />
                BAGIKAN KE WA
              </a>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(reportShareText);
                  setCopied(true);
                }}
                className="flex-1 min-h-[50px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-base inline-flex items-center justify-center gap-2"
              >
                <Copy className="w-5 h-5" />
                {copied ? 'Tersalin!' : 'COPY LAPORAN'}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6">
            <h3 className="text-lg font-bold text-slate-900">Bahan Paling Boros (Waste)</h3>
            <ul className="mt-3 divide-y divide-slate-100">
              {topWasted.map(([name, loss]) => (
                <li key={name} className="py-2.5 flex items-center justify-between text-base">
                  <span className="font-semibold text-slate-800">{name}</span>
                  <span className="font-mono font-bold text-red-700 tabular-nums">
                    {formatRupiah(loss)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6">
            <h3 className="text-lg font-bold text-slate-900">Staff Paling Rajin (Tepat Waktu)</h3>
            <ul className="mt-3 divide-y divide-slate-100">
              {topStaff.map(([name, stat]) => (
                <li key={name} className="py-2.5 flex items-center justify-between text-base">
                  <span className="font-semibold text-slate-800">{name}</span>
                  <span className="font-mono font-bold text-emerald-700 tabular-nums">
                    {stat.hadir}/{stat.total} hadir
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Expense Ledger */}
      <section className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">Catatan Pengeluaran Harian</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[580px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-sm text-slate-600">
                <th className="py-3 px-5 font-bold">Tanggal</th>
                <th className="py-3 px-4 font-bold">Keperluan</th>
                <th className="py-3 px-4 font-bold">Kategori</th>
                <th className="py-3 px-5 font-bold text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-base">
              {expenses.map((exp) => (
                <tr key={exp.id}>
                  <td className="py-3.5 px-5 tabular-nums text-slate-700">{exp.date}</td>
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-slate-900">{exp.title}</p>
                    {exp.note && <p className="text-xs text-slate-500">{exp.note}</p>}
                  </td>
                  <td className="py-3.5 px-4 text-slate-700">{exp.category}</td>
                  <td className="py-3.5 px-5 text-right font-mono font-bold text-amber-800 tabular-nums">
                    {formatRupiah(exp.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {showAddExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-extrabold text-slate-900">Catat Pengeluaran</h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowAddExpense(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleExpenseSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="ex-title" className="block text-sm font-bold text-slate-700 mb-1">
                  Nama Pengeluaran
                </label>
                <input
                  id="ex-title"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="Contoh: Beli Minyak Goreng 10L"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ex-cat" className="block text-sm font-bold text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    id="ex-cat"
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3 text-base bg-white"
                  >
                    <option value="Bahan Baku">Bahan Baku</option>
                    <option value="Gas & Listrik">Gas & Listrik</option>
                    <option value="Kemasan">Kemasan</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ex-amt" className="block text-sm font-bold text-slate-700 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    id="ex-amt"
                    type="number"
                    min="0"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="ex-note" className="block text-sm font-bold text-slate-700 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  id="ex-note"
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  placeholder="Contoh: Nota kasir #12"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddExpense(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-slate-300 font-bold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
