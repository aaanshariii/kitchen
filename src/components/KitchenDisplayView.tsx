import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Flame,
  Maximize2,
  Minimize2,
  Plus,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { KitchenOrder, Recipe } from '../types/kitchen';
import {
  formatRupiah,
  getOrderElapsedMinutes,
  isOrderOverdue,
  sortOrdersByPriority,
} from '../utils/kitchenLogic';

interface KitchenDisplayViewProps {
  orders: KitchenOrder[];
  recipes: Recipe[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAcceptOrder: (orderId: string) => void;
  onCompleteOrder: (orderId: string) => void;
  onDeliverOrder: (orderId: string) => void;
  onCreateOrder: (tableNumber: string, customerName: string, recipeId: string, qty: number, notes: string) => void;
  todayTotalOrders: number;
}

export const KitchenDisplayView: React.FC<KitchenDisplayViewProps> = ({
  orders,
  recipes,
  soundEnabled,
  onToggleSound,
  onAcceptOrder,
  onCompleteOrder,
  onDeliverOrder,
  onCreateOrder,
  todayTotalOrders,
}) => {
  const [filter, setFilter] = useState<'aktif' | 'semua' | 'baru' | 'dimasak' | 'selesai'>('aktif');
  const [fullscreen, setFullscreen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showNewOrder, setShowNewOrder] = useState(false);

  const [tableNumber, setTableNumber] = useState('Meja 08');
  const [customerName, setCustomerName] = useState('Tamu Baru');
  const [recipeId, setRecipeId] = useState(recipes[0]?.id || 'rec-nasgor');
  const [qty, setQty] = useState('2');
  const [notes, setNotes] = useState('Pedas sedang');

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);

  const newOrders = orders.filter((o) => o.status === 'baru');
  const cookingOrders = orders.filter((o) => o.status === 'dimasak');
  const doneOrders = orders.filter((o) => o.status === 'selesai');
  const overdueOrders = orders.filter((o) => isOrderOverdue(o, nowMs, 15));

  const visibleOrders = useMemo(() => {
    const sorted = sortOrdersByPriority(orders, nowMs);
    if (filter === 'semua') return sorted;
    if (filter === 'aktif') return sorted.filter((o) => o.status !== 'diantar');
    return sorted.filter((o) => o.status === filter);
  }, [orders, filter, nowMs]);

  const handleAddOrder = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateOrder(
      tableNumber.trim() || 'Bungkus',
      customerName.trim() || 'Tamu',
      recipeId,
      Math.max(1, parseInt(qty, 10) || 1),
      notes.trim()
    );
    setShowNewOrder(false);
    setNotes('');
  };

  const wrapperClass = fullscreen
    ? 'fixed inset-0 z-50 bg-slate-100 overflow-y-auto p-4 sm:p-6 space-y-5'
    : 'space-y-5';

  return (
    <div className={wrapperClass}>
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white rounded-3xl border border-slate-200 p-5">
        <div>
          <h1 className={`${fullscreen ? 'text-3xl sm:text-4xl' : 'text-3xl'} font-extrabold text-slate-900`}>
            Kitchen Display (Order Masuk)
          </h1>
          <p className="text-base text-slate-600 mt-1 tabular-nums">
            Total pesanan hari ini: <strong className="text-slate-900">{todayTotalOrders}</strong> ·{' '}
            Baru: <strong className="text-blue-700">{newOrders.length}</strong> ·{' '}
            Dimasak: <strong className="text-amber-700">{cookingOrders.length}</strong> ·{' '}
            Selesai: <strong className="text-emerald-700">{doneOrders.length}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowNewOrder(true)}
            className="min-h-[48px] px-4 rounded-xl bg-red-700 hover:bg-red-800 text-white font-bold text-base inline-flex items-center gap-2 transition"
          >
            <Plus className="w-5 h-5" />
            Order Baru (Kasir)
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className={`min-h-[48px] px-4 rounded-xl border font-bold text-sm inline-flex items-center gap-2 ${
              soundEnabled
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-slate-100 border-slate-300 text-slate-700'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            {soundEnabled ? 'Alarm ON' : 'Alarm OFF'}
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            className="min-h-[48px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm inline-flex items-center gap-2"
          >
            {fullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            {fullscreen ? 'Keluar Layar Penuh' : 'Mode Layar Dapur'}
          </button>
        </div>
      </div>

      {/* Repeating Alarm Banner for Unaccepted New Orders */}
      {newOrders.length > 0 && (
        <div
          role="alert"
          className="rounded-2xl sm:rounded-3xl bg-blue-700 text-white p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-2 border-blue-800"
        >
          <div className="flex items-center gap-3">
            <BellRing className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
            <div>
              <p className="text-base sm:text-xl font-extrabold leading-snug">
                {newOrders.length} PESANAN BARU MENUNGGU DITERIMA!
              </p>
              <p className="text-xs sm:text-base text-blue-100">
                Alarm berbunyi terus sampai staf menekan <strong>TERIMA & MULAI MASAK</strong>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAcceptOrder(newOrders[0].id)}
            className="min-h-[48px] px-5 rounded-xl sm:rounded-2xl bg-white text-blue-800 font-extrabold text-sm sm:text-base hover:bg-blue-50 whitespace-nowrap"
          >
            Terima {newOrders[0].orderCode} Sekarang
          </button>
        </div>
      )}

      {/* Overdue Warning Banner */}
      {overdueOrders.length > 0 && (
        <div className="rounded-2xl sm:rounded-3xl bg-red-700 text-white p-3.5 sm:p-4 flex items-center gap-3">
          <AlertTriangle className="w-6 h-6 shrink-0" />
          <p className="text-sm sm:text-lg font-extrabold leading-snug">
            PERHATIAN: {overdueOrders.length} pesanan lewat 15 menit! Prioritaskan kartu merah.
          </p>
        </div>
      )}

      {/* Color Legend + Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200">
          {(
            [
              { id: 'aktif', label: 'Antrian Aktif' },
              { id: 'baru', label: 'Baru' },
              { id: 'dimasak', label: 'Sedang Dimasak' },
              { id: 'selesai', label: 'Selesai' },
              { id: 'semua', label: 'Semua Order' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[42px] px-3.5 rounded-xl text-sm font-bold transition whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm font-bold">
          <span className="text-blue-700">Biru: Baru</span>
          <span className="text-amber-700">Kuning: Dimasak</span>
          <span className="text-emerald-700">Hijau: Selesai</span>
          <span className="text-red-700">Merah: &gt;15 Menit</span>
        </div>
      </div>

      {/* KDS Order Cards Grid */}
      <div
        className={`grid gap-4 sm:gap-5 ${
          fullscreen
            ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
            : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
        }`}
      >
        {visibleOrders.length === 0 ? (
          <div className="col-span-full bg-white rounded-3xl border border-slate-200 p-12 text-center">
            <Utensils className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="mt-3 text-xl font-bold text-slate-700">Tidak ada pesanan di kategori ini</p>
            <p className="text-base text-slate-500 mt-1">
              Semua pesanan sudah beres. Tekan Order Baru (Kasir) untuk menambah simulasi.
            </p>
          </div>
        ) : (
          visibleOrders.map((order) => {
            const elapsed = getOrderElapsedMinutes(order, nowMs);
            const overdue = isOrderOverdue(order, nowMs, 15);
            const timeStr = new Date(order.createdAtMs).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            });

            let cardTone = 'bg-white border-slate-200';
            let statusLabel = 'Sudah Diantar';
            let headerTextTone = 'text-slate-700';

            if (overdue) {
              cardTone = 'bg-red-50 border-2 border-red-600 kds-overdue-pulse';
              statusLabel = order.status === 'baru' ? 'TERLAMBAT · BARU' : 'TERLAMBAT · DIMASAK';
              headerTextTone = 'text-red-800';
            } else if (order.status === 'baru') {
              cardTone = 'bg-blue-50 border-2 border-blue-600 kds-new-alert';
              statusLabel = 'ORDER BARU';
              headerTextTone = 'text-blue-900';
            } else if (order.status === 'dimasak') {
              cardTone = 'bg-amber-50 border-2 border-amber-500';
              statusLabel = 'SEDANG DIMASAK';
              headerTextTone = 'text-amber-900';
            } else if (order.status === 'selesai') {
              cardTone = 'bg-emerald-50 border-2 border-emerald-600';
              statusLabel = 'SIAP DIANTAR';
              headerTextTone = 'text-emerald-900';
            }

            return (
              <article
                key={order.id}
                data-testid={`order-card-${order.id}`}
                className={`rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5 ${cardTone}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className={`text-sm font-extrabold tracking-wide ${headerTextTone}`}>
                        {statusLabel}
                      </p>
                      <h2 className={`${fullscreen ? 'text-3xl' : 'text-2xl'} font-extrabold text-slate-900 mt-0.5`}>
                        {order.tableNumber} · {order.orderCode}
                      </h2>
                      <p className="text-sm font-semibold text-slate-600">
                        {order.customerName} · Masuk {timeStr}
                      </p>
                    </div>
                    <div
                      className={`text-right font-mono font-extrabold tabular-nums ${
                        overdue ? 'text-red-700' : 'text-slate-900'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 text-2xl">
                        <Clock className="w-5 h-5" />
                        {elapsed}m
                      </span>
                      {overdue && (
                        <p className="text-xs font-sans font-extrabold text-red-700">LEWAT BATAS</p>
                      )}
                    </div>
                  </div>

                  <ul className="mt-4 pt-4 border-t border-slate-900/10 space-y-2.5">
                    {order.items.map((item, idx) => (
                      <li key={idx} className="flex items-baseline justify-between gap-3">
                        <span className={`${fullscreen ? 'text-2xl' : 'text-lg'} font-extrabold text-slate-900`}>
                          <span className="font-mono text-red-700 mr-2 tabular-nums">
                            {item.quantity}x
                          </span>
                          {item.name}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.notes && (
                    <div className="mt-4 rounded-2xl bg-white/80 border border-slate-900/10 p-3 text-base font-bold text-red-800">
                      Catatan: {order.notes}
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  {order.status === 'baru' && (
                    <button
                      type="button"
                      onClick={() => onAcceptOrder(order.id)}
                      className="w-full min-h-[58px] rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-extrabold text-lg inline-flex items-center justify-center gap-2 transition"
                    >
                      <Flame className="w-6 h-6" />
                      TERIMA & MULAI MASAK
                    </button>
                  )}
                  {order.status === 'dimasak' && (
                    <button
                      type="button"
                      onClick={() => onCompleteOrder(order.id)}
                      className="w-full min-h-[58px] rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-lg inline-flex items-center justify-center gap-2 transition"
                    >
                      <CheckCircle2 className="w-6 h-6" />
                      SELESAI MASAK
                    </button>
                  )}
                  {order.status === 'selesai' && (
                    <button
                      type="button"
                      onClick={() => onDeliverOrder(order.id)}
                      className="w-full min-h-[58px] rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-lg inline-flex items-center justify-center gap-2 transition"
                    >
                      SUDAH DIANTAR
                    </button>
                  )}
                  {order.status === 'diantar' && (
                    <p className="text-center text-sm font-bold text-slate-500 py-2">
                      Selesai · {formatRupiah(order.totalAmount)}
                    </p>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Add Order Modal (Kasir / Waiter Input) */}
      {showNewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-extrabold text-slate-900">Kirim Order Baru</h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowNewOrder(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 mt-1">
              Alarm di layar dapur akan berbunyi terus sampai pesanan diterima, dan stok bahan otomatis berkurang.
            </p>
            <form onSubmit={handleAddOrder} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ord-table" className="block text-sm font-bold text-slate-700 mb-1">
                    Nomor Meja
                  </label>
                  <input
                    id="ord-table"
                    required
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
                <div>
                  <label htmlFor="ord-cust" className="block text-sm font-bold text-slate-700 mb-1">
                    Nama Tamu
                  </label>
                  <input
                    id="ord-cust"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label htmlFor="ord-menu" className="block text-sm font-bold text-slate-700 mb-1">
                    Pilih Menu
                  </label>
                  <select
                    id="ord-menu"
                    value={recipeId}
                    onChange={(e) => setRecipeId(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3 text-base bg-white"
                  >
                    {recipes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ord-qty" className="block text-sm font-bold text-slate-700 mb-1">
                    Jumlah
                  </label>
                  <input
                    id="ord-qty"
                    type="number"
                    min="1"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="ord-notes" className="block text-sm font-bold text-slate-700 mb-1">
                  Catatan (Pedas / No MSG)
                </label>
                <input
                  id="ord-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Pedas, tanpa MSG"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewOrder(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-slate-300 font-bold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-red-700 hover:bg-red-800 text-white font-bold"
                >
                  Kirim ke Dapur
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
