import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Flame,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  ExpenseCategory,
  ExpenseRecord,
  FoodWasteRecord,
  KitchenOrder,
  PreOrder,
  Recipe,
  SalesHistoryPoint,
  StaffProfile,
  StockItem,
  TableReservation,
} from '../types/kitchen';
import {
  calculateDailySummary,
  calculateNetProfitLoss,
  calculateTopSellingMenus,
  downloadCsvFile,
  formatRupiah,
  getStockStatus,
  renderWaTemplate,
} from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';
import { getTodayStr } from '../data/seedData';
import { copyTextSafe } from '../utils/clipboard';

interface ReportsViewProps {
  user: StaffProfile;
  orders: KitchenOrder[];
  recipes: Recipe[];
  stockItems: StockItem[];
  wastes: FoodWasteRecord[];
  reservations: TableReservation[];
  preOrders: PreOrder[];
  expenses: ExpenseRecord[];
  salesHistory: SalesHistoryPoint[];
  headChefPhone: string;
  expenseCategories?: string[];
  waTemplateReport?: string;
  brandingName?: string;
  onAddExpense: (rec: ExpenseRecord) => void;
  onUpdateExpense: (rec: ExpenseRecord) => void;
  onDeleteExpense: (id: string) => void;
  onBulkDeleteExpenses?: (ids: string[]) => void;
  onUpdateHistoryPoint: (point: SalesHistoryPoint) => void;
  onOpenWaShare: (message: string, defaultPhone?: string, title?: string) => void;
}

const DEFAULT_EXPENSE_CATEGORIES = ['Bahan Baku', 'Gas & Listrik', 'Kemasan', 'Lainnya'];

export const ReportsView: React.FC<ReportsViewProps> = ({
  user,
  orders,
  recipes,
  stockItems,
  wastes,
  reservations,
  preOrders,
  expenses,
  salesHistory,
  headChefPhone,
  expenseCategories,
  waTemplateReport,
  brandingName,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onBulkDeleteExpenses,
  onUpdateHistoryPoint,
  onOpenWaShare,
}) => {
  const categoryOptions = useMemo(
    () =>
      expenseCategories && expenseCategories.length > 0
        ? expenseCategories
        : DEFAULT_EXPENSE_CATEGORIES,
    [expenseCategories]
  );
  const today = getTodayStr();
  const [recapPeriod, setRecapPeriod] = useState<'mingguan' | 'bulanan'>('mingguan');
  const [pnlScope, setPnlScope] = useState<'today' | 'all'>('today');
  const [showExpenseEditor, setShowExpenseEditor] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [confirmDeleteExpenseId, setConfirmDeleteExpenseId] = useState<string | null>(null);
  const [selectedExpenseIds, setSelectedExpenseIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [copied, setCopied] = useState(false);

  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>(categoryOptions[0] || 'Bahan Baku');
  const [expAmount, setExpAmount] = useState('150000');
  const [expNote, setExpNote] = useState('');
  const [expDate, setExpDate] = useState(today);

  const [editingPoint, setEditingPoint] = useState<SalesHistoryPoint | null>(null);
  const [ptOrders, setPtOrders] = useState('0');
  const [ptRevenue, setPtRevenue] = useState('0');
  const [ptExpense, setPtExpense] = useState('0');

  const canManage = canManageKitchen(user.role);

  useEffect(() => {
    if (!showExpenseEditor && !editingPoint) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowExpenseEditor(false);
        setEditingPoint(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showExpenseEditor, editingPoint]);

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

  const displayOrders = recapPeriod === 'mingguan' ? weeklyOrders : Math.round(weeklyOrders * 4.2);
  const displayRevenue = recapPeriod === 'mingguan' ? weeklyRevenue : Math.round(weeklyRevenue * 4.2);
  const displayExpense = recapPeriod === 'mingguan' ? weeklyExpense : Math.round(weeklyExpense * 4.2);

  const lowStockCount = stockItems.filter((s) => {
    const st = getStockStatus(s, today);
    return st === 'habis' || st === 'menipis';
  }).length;

  const topWasted = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of wastes) {
      map.set(w.ingredientName, (map.get(w.ingredientName) || 0) + w.estimatedLoss);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [wastes]);

  const upcomingBookings = useMemo(() => {
    const resItems = reservations
      .filter((r) => r.status === 'dipesan' || r.status === 'checkin')
      .map((r) => ({
        id: `res-${r.id}`,
        sortKey: `${r.date} ${r.time}`,
        title: `${r.guestName} · ${r.tableLabel}`,
        meta: `${r.date === today ? 'Hari ini' : r.date} ${r.time} · ${r.partySize} org`,
        badge: r.status === 'checkin' ? 'Check-in' : 'Reservasi',
        tone: 'blue' as const,
      }));
    const poItems = preOrders
      .filter((p) => p.status !== 'terkirim' && p.status !== 'batal')
      .map((p) => ({
        id: `po-${p.id}`,
        sortKey: `${p.eventDate} ${p.eventTime}`,
        title: `${p.poCode} · ${p.eventTitle}`,
        meta: `${p.eventDate === today ? 'Hari ini' : p.eventDate} ${p.eventTime} · Sisa ${formatRupiah(
          Math.max(0, p.subtotal - p.depositPaid)
        )}`,
        badge: 'PO Catering',
        tone: 'purple' as const,
      }));
    return [...resItems, ...poItems]
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(0, 5);
  }, [reservations, preOrders, today]);

  const maxOrdersBar = Math.max(1, ...chartData.map((d) => d.ordersCount));

  const pnlToday = useMemo(
    () => calculateNetProfitLoss(orders, recipes, stockItems, expenses, wastes, today),
    [orders, recipes, stockItems, expenses, wastes, today]
  );
  const pnlAll = useMemo(
    () => calculateNetProfitLoss(orders, recipes, stockItems, expenses, wastes),
    [orders, recipes, stockItems, expenses, wastes]
  );
  const activePnl = pnlScope === 'today' ? pnlToday : pnlAll;

  const topMenus = useMemo(
    () => calculateTopSellingMenus(orders, recipes, stockItems, 6),
    [orders, recipes, stockItems]
  );
  const maxTopMenuQty = Math.max(1, ...topMenus.map((m) => m.qtySold));
  const bestMenuLabel = topMenus[0]
    ? `${topMenus[0].name} (${topMenus[0].qtySold} porsi)`
    : 'Belum ada penjualan';

  const reportBody = `• Total Order Hari Ini: ${daily.totalOrders}\n• Omzet Hari Ini: ${formatRupiah(daily.totalRevenue)}\n• HPP Menu Terjual: ${formatRupiah(pnlToday.hppSold)} (Food Cost ${pnlToday.foodCostPct}%)\n• Pengeluaran Hari Ini: ${formatRupiah(daily.totalExpense)}\n• Food Waste Hari Ini: ${formatRupiah(daily.totalWasteLoss)}\n• Laba Bersih Hari Ini: ${formatRupiah(pnlToday.netProfit)} (Margin ${pnlToday.netMarginPct}%)\n• Menu Terlaris #1: ${bestMenuLabel}\n• Stok Sekarat/Habis: ${lowStockCount} bahan\n\n*Rekap ${recapPeriod === 'mingguan' ? 'Mingguan' : 'Bulanan'}*\n• Total Order: ${displayOrders}\n• Total Omzet: ${formatRupiah(displayRevenue)}\n• Total Pengeluaran: ${formatRupiah(displayExpense)}`;

  const reportShareText = waTemplateReport?.trim()
    ? renderWaTemplate(waTemplateReport, {
        nama_resto: brandingName || 'Kitchen Helper',
        tanggal: today,
        isi: reportBody,
        nama_user: user.name,
      })
    : `*LAPORAN DAPUR (${today})*\n\n${reportBody}`;

  const showBulkExpense = Boolean(canManage && onBulkDeleteExpenses);
  const validSelectedExpenseIds = useMemo(
    () => selectedExpenseIds.filter((id) => expenses.some((e) => e.id === id)),
    [selectedExpenseIds, expenses]
  );
  const allExpensesSelected =
    expenses.length > 0 && validSelectedExpenseIds.length === expenses.length;

  const toggleExpenseSelect = (id: string) => {
    setConfirmBulkDelete(false);
    setSelectedExpenseIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleAllExpenses = () => {
    setConfirmBulkDelete(false);
    if (allExpensesSelected) {
      setSelectedExpenseIds([]);
    } else {
      setSelectedExpenseIds(expenses.map((e) => e.id));
    }
  };

  const openAddExpense = () => {
    setEditingExpenseId(null);
    setExpTitle('');
    setExpCategory(categoryOptions[0] || 'Bahan Baku');
    setExpAmount('150000');
    setExpNote('');
    setExpDate(today);
    setShowExpenseEditor(true);
  };

  const openEditExpense = (exp: ExpenseRecord) => {
    setEditingExpenseId(exp.id);
    setExpTitle(exp.title);
    setExpCategory(exp.category);
    setExpAmount(String(exp.amount));
    setExpNote(exp.note || '');
    setExpDate(exp.date);
    setShowExpenseEditor(true);
  };

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim()) return;
    const payload: ExpenseRecord = {
      id: editingExpenseId || `exp-${Date.now()}`,
      title: expTitle.trim(),
      category: expCategory,
      amount: Math.max(0, parseInt(expAmount, 10) || 0),
      date: expDate || today,
      note: expNote.trim() || undefined,
    };
    if (editingExpenseId) {
      onUpdateExpense(payload);
    } else {
      onAddExpense(payload);
    }
    setShowExpenseEditor(false);
  };

  const openEditHistoryPoint = (point: SalesHistoryPoint) => {
    if (point.date === today) return;
    setEditingPoint(point);
    setPtOrders(String(point.ordersCount));
    setPtRevenue(String(point.revenue));
    setPtExpense(String(point.expense));
  };

  const handleSaveHistoryPoint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPoint) return;
    onUpdateHistoryPoint({
      ...editingPoint,
      ordersCount: Math.max(0, parseInt(ptOrders, 10) || 0),
      revenue: Math.max(0, parseInt(ptRevenue, 10) || 0),
      expense: Math.max(0, parseInt(ptExpense, 10) || 0),
    });
    setEditingPoint(null);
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
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight">
            Laporan Cuan & Owner
          </h1>
          <p className="text-base text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Pantau omzet harian, pengeluaran dapur, dan rekap mingguan / bulanan
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button
            type="button"
            onClick={openAddExpense}
            className="min-h-[46px] px-4 rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:brightness-105 text-white font-bold text-sm inline-flex items-center gap-2 shadow-md shadow-[#10b981]/20"
          >
            <Plus className="w-4 h-4" />
            Catat Pengeluaran
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[46px] px-4 rounded-2xl bg-white/90 dark:bg-[#221b38] border border-[#e3dbf5] dark:border-[#342a54] font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff] inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[46px] px-4 rounded-2xl bg-white/90 dark:bg-[#221b38] border border-[#e3dbf5] dark:border-[#342a54] font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff] inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            PDF
          </button>
        </div>
      </div>

      {/* Daily Headline KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-gradient-to-br from-[#eee4ff] to-[#dcc8ff] dark:from-[#2b1d4a] dark:to-[#392663] border border-[#d6c2fc] dark:border-[#4b3582] p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[#6d28d9] dark:text-[#ddd6fe]">
            Order Hari Ini
          </p>
          <p className="mt-1 font-display text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tabular-nums">
            {daily.totalOrders}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#5b21b6] dark:text-[#c4b5fd]">
            Auto sinkron dari KDS
          </p>
        </div>
        <div className="rounded-3xl bg-gradient-to-br from-[#ddf8ee] to-[#c4f0df] dark:from-[#0e352b] dark:to-[#134639] border border-[#a9e8cf] dark:border-[#1f6b56] p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[#065f46] dark:text-[#a7f3d0]">
            Omzet Hari Ini
          </p>
          <p className="mt-1 font-display text-3xl font-extrabold text-[#047857] dark:text-[#6ee7b7] font-mono tabular-nums">
            {formatRupiah(daily.totalRevenue)}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#065f46]/80 dark:text-[#a7f3d0]/80">
            Cuan kotor masuk
          </p>
        </div>
        <div className="rounded-3xl bg-gradient-to-br from-[#ffe8dc] to-[#ffd4be] dark:from-[#3d2116] dark:to-[#4d2a1b] border border-[#f9c6aa] dark:border-[#703d27] p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[#9a3412] dark:text-[#fed7aa]">
            Pengeluaran
          </p>
          <p className="mt-1 font-display text-3xl font-extrabold text-[#c2410c] dark:text-[#fdba74] font-mono tabular-nums">
            {formatRupiah(daily.totalExpense)}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#9a3412]/80 dark:text-[#fed7aa]/80">
            Belanja bahan & gas
          </p>
        </div>
        <div className="rounded-3xl bg-gradient-to-br from-[#ffe2ea] to-[#ffc8d8] dark:from-[#401528] dark:to-[#521b33] border border-[#f9b6cb] dark:border-[#732f4f] p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[#9f1239] dark:text-[#fecdd8]">
            Food Waste
          </p>
          <p className="mt-1 font-display text-3xl font-extrabold text-[#be123c] dark:text-[#fda4af] font-mono tabular-nums">
            {formatRupiah(daily.totalWasteLoss)}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#9f1239]/80 dark:text-[#fecdd8]/80">
            Stok sekarat: {lowStockCount} bahan
          </p>
        </div>
      </section>

      {/* Net Profit & Loss (P&L) + Top Selling Menus */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-6 y2k-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#1f1735] dark:text-[#f5f2ff] flex items-center gap-2">
                {activePnl.netProfit >= 0 ? (
                  <TrendingUp className="w-5 h-5 text-[#059669] dark:text-[#6ee7b7]" />
                ) : (
                  <TrendingDown className="w-5 h-5 text-[#be123c] dark:text-[#fda4af]" />
                )}
                Laba Rugi Bersih (P&L)
              </h2>
              <p className="text-xs sm:text-sm text-[#6b5f87] dark:text-[#9f93be]">
                Omzet − HPP terjual − pengeluaran − food waste
              </p>
            </div>
            <div className="flex gap-1 bg-[#f2ecff] dark:bg-[#221b38] p-1 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54]">
              <button
                type="button"
                onClick={() => setPnlScope('today')}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-bold transition ${
                  pnlScope === 'today'
                    ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                    : 'text-[#5e527a] dark:text-[#b9afd4]'
                }`}
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => setPnlScope('all')}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-bold transition ${
                  pnlScope === 'all'
                    ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                    : 'text-[#5e527a] dark:text-[#b9afd4]'
                }`}
              >
                Semua Transaksi
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#f2ecff] dark:divide-[#261f40] text-sm sm:text-base">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-semibold text-[#1f1735] dark:text-[#f5f2ff]">
                Omzet Penjualan ({activePnl.ordersCount} order)
              </span>
              <span className="font-mono font-bold text-[#059669] dark:text-[#6ee7b7] tabular-nums">
                {formatRupiah(activePnl.revenue)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#5e527a] dark:text-[#b9afd4]">
                − HPP Menu Terjual{' '}
                <span className="text-xs font-mono opacity-85">
                  (Food Cost {activePnl.foodCostPct}%)
                </span>
              </span>
              <span className="font-mono font-semibold text-[#c2410c] dark:text-[#fdba74] tabular-nums">
                -{formatRupiah(activePnl.hppSold)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2 bg-[#f7f4ff]/70 dark:bg-[#221b38]/60 -mx-2 px-2 rounded-xl">
              <span className="font-bold text-[#1f1735] dark:text-[#f5f2ff]">= Laba Kotor</span>
              <span className="font-mono font-bold text-[#5b2eff] dark:text-[#c4b5fd] tabular-nums">
                {formatRupiah(activePnl.grossProfit)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#5e527a] dark:text-[#b9afd4]">− Pengeluaran Operasional</span>
              <span className="font-mono font-semibold text-[#c2410c] dark:text-[#fdba74] tabular-nums">
                -{formatRupiah(activePnl.expenses)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#5e527a] dark:text-[#b9afd4]">− Kerugian Food Waste</span>
              <span className="font-mono font-semibold text-[#be123c] dark:text-[#fda4af] tabular-nums">
                -{formatRupiah(activePnl.wasteLoss)}
              </span>
            </div>
          </div>

          <div
            className={`rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 ${
              activePnl.netProfit >= 0
                ? 'bg-gradient-to-br from-[#ddf8ee] to-[#c4f0df] dark:from-[#0e352b] dark:to-[#134639] border-[#a9e8cf] dark:border-[#1f6b56] text-[#064e3b] dark:text-[#c7f9e7]'
                : 'bg-gradient-to-br from-[#ffe2ea] to-[#ffc8d8] dark:from-[#401528] dark:to-[#521b33] border-[#f9b6cb] dark:border-[#732f4f] text-[#881337] dark:text-[#ffd6e2]'
            }`}
          >
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide opacity-85">
                Laba Bersih ({pnlScope === 'today' ? 'Hari Ini' : 'Keseluruhan'})
              </p>
              <p className="font-mono text-3xl font-extrabold tabular-nums mt-0.5">
                {formatRupiah(activePnl.netProfit)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold opacity-85">Net Margin</p>
              <p className="font-mono text-2xl font-extrabold tabular-nums">
                {activePnl.netMarginPct}%
              </p>
            </div>
          </div>
        </div>

        <div className="xl:col-span-6 y2k-card p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#1f1735] dark:text-[#f5f2ff] flex items-center gap-2">
              <Flame className="w-5 h-5 text-[#e11d48] dark:text-[#fb7185]" />
              Grafik Menu Terlaris
            </h2>
            <p className="text-xs sm:text-sm text-[#6b5f87] dark:text-[#9f93be]">
              Urutan menu paling laku lengkap dengan omzet & estimasi laba kotor
            </p>
          </div>

          {topMenus.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#6b5f87] dark:text-[#9f93be]">
              Belum ada data penjualan menu yang masuk.
            </div>
          ) : (
            <div className="space-y-4">
              {topMenus.map((menu, idx) => {
                const widthPct = Math.max(8, Math.round((menu.qtySold / maxTopMenuQty) * 100));
                const barColors = [
                  'from-[#5b2eff] to-[#a78bfa]',
                  'from-[#e11d48] to-[#fb7185]',
                  'from-[#059669] to-[#34d399]',
                  'from-[#2563eb] to-[#60a5fa]',
                  'from-[#d97706] to-[#fbbf24]',
                  'from-[#7c3aed] to-[#c084fc]',
                ];
                return (
                  <div key={menu.recipeId || menu.name} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-bold text-[#1f1735] dark:text-[#f5f2ff] truncate">
                        <span className="font-mono text-[#5b2eff] dark:text-[#c4b5fd] mr-1.5">
                          #{idx + 1}
                        </span>
                        {menu.name}
                      </span>
                      <span className="font-mono font-extrabold text-[#1f1735] dark:text-[#f5f2ff] shrink-0 tabular-nums">
                        {menu.qtySold} porsi
                      </span>
                    </div>
                    <div className="h-3.5 w-full rounded-full bg-[#f2ecff] dark:bg-[#221b38] overflow-hidden border border-[#e3dbf5] dark:border-[#342a54]">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${barColors[idx % barColors.length]} transition-all duration-500`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6b5f87] dark:text-[#9f93be] tabular-nums">
                      <span>Omzet: {formatRupiah(menu.revenue)}</span>
                      <span className="font-semibold text-[#059669] dark:text-[#6ee7b7]">
                        Laba kotor: {formatRupiah(menu.grossProfit)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Weekly / Monthly Recap & Order Bar Chart */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 y2k-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#1f1735] dark:text-[#f5f2ff]">
                Grafik Order Harian
              </h2>
              <p className="text-sm text-[#6b5f87] dark:text-[#9f93be]">
                {canManage
                  ? 'Tap batang hari sebelumnya buat edit riwayat order/omzet'
                  : '7 hari terakhir (live update hari ini)'}
              </p>
            </div>
            <div className="flex gap-1 bg-[#f2ecff] dark:bg-[#221b38] p-1 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54]">
              <button
                type="button"
                onClick={() => setRecapPeriod('mingguan')}
                className={`min-h-[38px] px-3.5 rounded-xl text-sm font-bold transition ${
                  recapPeriod === 'mingguan'
                    ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                    : 'text-[#5e527a] dark:text-[#b9afd4]'
                }`}
              >
                Mingguan
              </button>
              <button
                type="button"
                onClick={() => setRecapPeriod('bulanan')}
                className={`min-h-[38px] px-3.5 rounded-xl text-sm font-bold transition ${
                  recapPeriod === 'bulanan'
                    ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                    : 'text-[#5e527a] dark:text-[#b9afd4]'
                }`}
              >
                Bulanan
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-52 pt-6">
            {chartData.map((point) => {
              const heightPct = Math.max(10, Math.round((point.ordersCount / maxOrdersBar) * 100));
              const isToday = point.date === today;
              const editable = canManage && !isToday;
              return (
                <button
                  key={point.date}
                  type="button"
                  disabled={!editable}
                  onClick={() => openEditHistoryPoint(point)}
                  title={
                    editable
                      ? `Edit rekap ${point.label} (${point.date})`
                      : 'Hari ini otomatis sinkron dari KDS'
                  }
                  className={`flex flex-col items-center h-full justify-end gap-2 ${
                    editable ? 'cursor-pointer group' : 'cursor-default'
                  }`}
                >
                  <span className="text-xs font-mono font-bold text-[#473b66] dark:text-[#c9bfe2] tabular-nums">
                    {point.ordersCount}
                  </span>
                  <div className="w-full flex items-end justify-center flex-1">
                    <div
                      className={`w-full max-w-[44px] rounded-t-2xl transition-all ${
                        isToday
                          ? 'bg-gradient-to-t from-[#059669] to-[#34d399]'
                          : 'bg-gradient-to-t from-[#5b2eff] to-[#a78bfa] group-hover:brightness-110'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-[#5e527a] dark:text-[#b9afd4] whitespace-nowrap">
                    {point.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#f2ecff] dark:border-[#2a2146] grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-[#6b5f87] dark:text-[#9f93be]">
                Total Order ({recapPeriod === 'mingguan' ? '7 hari' : 'Estimasi 30 hari'})
              </p>
              <p className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tabular-nums">
                {displayOrders} order
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6b5f87] dark:text-[#9f93be]">Total Omzet</p>
              <p className="font-display text-2xl font-extrabold text-[#059669] dark:text-[#6ee7b7] font-mono tabular-nums">
                {formatRupiah(displayRevenue)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6b5f87] dark:text-[#9f93be]">Total Pengeluaran</p>
              <p className="font-display text-2xl font-extrabold text-[#c2410c] dark:text-[#fdba74] font-mono tabular-nums">
                {formatRupiah(displayExpense)}
              </p>
            </div>
          </div>
        </div>

        {/* Share + Rankings */}
        <div className="xl:col-span-5 space-y-5">
          <div className="y2k-card p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#1f1735] dark:text-[#f5f2ff]">
              Spill Laporan ke Owner
            </h2>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() =>
                  onOpenWaShare(reportShareText, headChefPhone, 'Kirim Laporan Dapur ke WhatsApp')
                }
                className="flex-1 min-h-[50px] rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-5 h-5" />
                Kirim ke WA
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextSafe(reportShareText);
                  if (ok) {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2500);
                  }
                }}
                className="flex-1 min-h-[50px] rounded-2xl bg-[#1f1735] dark:bg-[#f5f2ff] hover:opacity-90 text-white dark:text-[#1f1735] font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2"
              >
                <Copy className="w-5 h-5" />
                {copied ? 'Udah Ke-copy!' : 'Copy Laporan'}
              </button>
            </div>
          </div>

          <div className="y2k-card p-6">
            <h3 className="font-display text-lg font-bold text-[#1f1735] dark:text-[#f5f2ff]">
              Top Bahan Paling Kebuang
            </h3>
            <ul className="mt-3 divide-y divide-[#f2ecff] dark:divide-[#261f40]">
              {topWasted.map(([name, loss]) => (
                <li
                  key={name}
                  className="py-2.5 flex items-center justify-between text-sm sm:text-base"
                >
                  <span className="font-semibold text-[#1f1735] dark:text-[#f5f2ff]">{name}</span>
                  <span className="font-mono font-bold text-[#be123c] dark:text-[#fda4af] tabular-nums">
                    {formatRupiah(loss)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="y2k-card p-6">
            <h3 className="font-display text-lg font-bold text-[#1f1735] dark:text-[#f5f2ff]">
              Reservasi &amp; PO Mendatang
            </h3>
            {upcomingBookings.length === 0 ? (
              <p className="mt-3 text-sm text-[#6b5f87] dark:text-[#9f93be]">
                Belum ada jadwal reservasi atau pre-order aktif.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#f2ecff] dark:divide-[#261f40]">
                {upcomingBookings.map((item) => (
                  <li
                    key={item.id}
                    className="py-2.5 flex items-start justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#1f1735] dark:text-[#f5f2ff] truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#6b5f87] dark:text-[#9f93be] tabular-nums">
                        {item.meta}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold whitespace-nowrap shrink-0 ${
                        item.tone === 'purple'
                          ? 'text-[#5b2eff] dark:text-[#c4b5fd]'
                          : 'text-[#1d5ca8] dark:text-[#91c9ff]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Expense Ledger */}
      <section className="y2k-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#ebe4fa] dark:border-[#2e254c] flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-[#1f1735] dark:text-[#f5f2ff]">
            Log Pengeluaran Harian
          </h2>
          {showBulkExpense && validSelectedExpenseIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 no-print">
              <span className="text-xs font-bold text-[#9f1239] dark:text-[#fecdd8]">
                {validSelectedExpenseIds.length} dipilih
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedExpenseIds([]);
                  setConfirmBulkDelete(false);
                }}
                className="min-h-[34px] px-2.5 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#473b66] dark:text-[#c9bfe2]"
              >
                Batal
              </button>
              {confirmBulkDelete ? (
                <button
                  type="button"
                  onClick={() => {
                    onBulkDeleteExpenses?.(validSelectedExpenseIds);
                    setSelectedExpenseIds([]);
                    setConfirmBulkDelete(false);
                  }}
                  className="min-h-[34px] px-3 rounded-xl bg-[#be123c] text-white text-xs font-bold"
                >
                  Yakin Hapus!
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmBulkDelete(true)}
                  className="min-h-[34px] px-3 rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] text-xs font-bold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Terpilih
                </button>
              )}
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[620px]">
            <thead>
              <tr className="border-b border-[#e5def5] dark:border-[#2e254c] bg-gradient-to-r from-[#eee4ff]/70 to-[#def0ff]/70 dark:from-[#2b1d4a]/60 dark:to-[#162b47]/60 text-xs uppercase tracking-wide text-[#473b66] dark:text-[#c9bfe2]">
                {showBulkExpense && (
                  <th className="py-3 pl-4 pr-2 w-10 no-print">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua pengeluaran"
                      checked={allExpensesSelected}
                      onChange={toggleAllExpenses}
                      className="w-4 h-4 accent-[#5b2eff] rounded cursor-pointer"
                    />
                  </th>
                )}
                <th className="py-3 px-5 font-bold">Tanggal</th>
                <th className="py-3 px-4 font-bold">Keperluan</th>
                <th className="py-3 px-4 font-bold">Kategori</th>
                <th className="py-3 px-4 font-bold text-right">Nominal</th>
                {canManage && <th className="py-3 px-5 font-bold text-right no-print">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2ecff] dark:divide-[#261f40] text-sm sm:text-base">
              {expenses.map((exp) => {
                const isConfirming = confirmDeleteExpenseId === exp.id;
                const isSelected = validSelectedExpenseIds.includes(exp.id);
                return (
                  <tr
                    key={exp.id}
                    className={`hover:bg-[#f7f4ff] dark:hover:bg-[#201936] transition ${
                      isSelected ? 'bg-[#f3eeff] dark:bg-[#241b3d]' : ''
                    }`}
                  >
                    {showBulkExpense && (
                      <td className="py-3.5 pl-4 pr-2 no-print">
                        <input
                          type="checkbox"
                          aria-label={`Pilih pengeluaran ${exp.title}`}
                          checked={isSelected}
                          onChange={() => toggleExpenseSelect(exp.id)}
                          className="w-4 h-4 accent-[#5b2eff] rounded cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="py-3.5 px-5 tabular-nums text-[#5e527a] dark:text-[#b9afd4]">
                      {exp.date}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1f1735] dark:text-[#f5f2ff]">{exp.title}</p>
                      {exp.note && (
                        <p className="text-xs text-[#6b5f87] dark:text-[#9f93be]">{exp.note}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#473b66] dark:text-[#c9bfe2]">
                      {exp.category}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-[#c2410c] dark:text-[#fdba74] tabular-nums">
                      {formatRupiah(exp.amount)}
                    </td>
                    {canManage && (
                      <td className="py-3.5 px-5 text-right no-print">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            aria-label={`Edit pengeluaran ${exp.title}`}
                            onClick={() => openEditExpense(exp)}
                            className="w-9 h-9 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] flex items-center justify-center"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteExpense(exp.id);
                                  setConfirmDeleteExpenseId(null);
                                }}
                                className="min-h-[36px] px-2.5 rounded-xl bg-[#be123c] text-white text-xs font-bold"
                              >
                                Hapus!
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteExpenseId(null)}
                                className="min-h-[36px] px-2 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#5e527a] dark:text-[#b9afd4]"
                              >
                                Batal
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Hapus pengeluaran ${exp.title}`}
                              onClick={() => setConfirmDeleteExpenseId(exp.id)}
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
              })}
              {expenses.length === 0 && (
                <tr>
                  <td
                    colSpan={(canManage ? 5 : 4) + (showBulkExpense ? 1 : 0)}
                    className="py-8 text-center text-[#6b5f87] dark:text-[#9f93be]"
                  >
                    Belum ada catatan pengeluaran.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showExpenseEditor && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowExpenseEditor(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                {editingExpenseId ? 'Edit Pengeluaran' : 'Catat Pengeluaran'}
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowExpenseEditor(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleExpenseSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="ex-title"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Nama Pengeluaran
                </label>
                <input
                  id="ex-title"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="Contoh: Beli Minyak Goreng 10L"
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="ex-cat"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Kategori
                  </label>
                  <select
                    id="ex-cat"
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] px-3 text-base bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff]"
                  >
                    {!categoryOptions.includes(expCategory) && expCategory && (
                      <option value={expCategory}>{expCategory}</option>
                    )}
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="ex-amt"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Nominal (Rp)
                  </label>
                  <input
                    id="ex-amt"
                    type="number"
                    min="0"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="ex-date"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Tanggal
                  </label>
                  <input
                    id="ex-date"
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ex-note"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Catatan
                  </label>
                  <input
                    id="ex-note"
                    value={expNote}
                    onChange={(e) => setExpNote(e.target.value)}
                    placeholder="Nota #12"
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowExpenseEditor(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:brightness-105 text-white font-bold"
                >
                  {editingExpenseId ? 'Simpan Perubahan' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingPoint && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingPoint(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                Edit Rekap {editingPoint.label}
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setEditingPoint(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#6b5f87] dark:text-[#9f93be] mt-1">{editingPoint.date}</p>
            <form onSubmit={handleSaveHistoryPoint} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="pt-orders"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Jumlah Order
                </label>
                <input
                  id="pt-orders"
                  type="number"
                  min="0"
                  value={ptOrders}
                  onChange={(e) => setPtOrders(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-mono"
                />
              </div>
              <div>
                <label
                  htmlFor="pt-rev"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Omzet (Rp)
                </label>
                <input
                  id="pt-rev"
                  type="number"
                  min="0"
                  value={ptRevenue}
                  onChange={(e) => setPtRevenue(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-mono"
                />
              </div>
              <div>
                <label
                  htmlFor="pt-exp"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Pengeluaran (Rp)
                </label>
                <input
                  id="pt-exp"
                  type="number"
                  min="0"
                  value={ptExpense}
                  onChange={(e) => setPtExpense(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-mono"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPoint(null)}
                  className="flex-1 min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[48px] rounded-xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold"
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
