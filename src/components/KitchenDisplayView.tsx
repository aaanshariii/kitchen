import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Flame,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  Sun,
  Trash2,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { KitchenOrder, OrderStatus, Recipe, StaffProfile } from '../types/kitchen';
import {
  formatRupiah,
  getOrderCountdown,
  getOrderEstimatedMinutes,
  isOrderOverdue,
  sortOrdersByPriority,
} from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
}

interface KitchenDisplayViewProps {
  user: StaffProfile;
  orders: KitchenOrder[];
  recipes: Recipe[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAcceptOrder: (orderId: string) => void;
  onCompleteOrder: (orderId: string) => void;
  onDeliverOrder: (orderId: string) => void;
  onCreateOrder: (
    tableNumber: string,
    customerName: string,
    recipeId: string,
    qty: number,
    notes: string
  ) => void;
  onUpdateOrder: (order: KitchenOrder) => void;
  onDeleteOrder: (orderId: string) => void;
  todayTotalOrders: number;
}

export const KitchenDisplayView: React.FC<KitchenDisplayViewProps> = ({
  user,
  orders,
  recipes,
  soundEnabled,
  onToggleSound,
  onAcceptOrder,
  onCompleteOrder,
  onDeliverOrder,
  onCreateOrder,
  onUpdateOrder,
  onDeleteOrder,
  todayTotalOrders,
}) => {
  const [filter, setFilter] = useState<'aktif' | 'semua' | 'baru' | 'dimasak' | 'selesai'>('aktif');
  const [fullscreen, setFullscreen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showNewOrder, setShowNewOrder] = useState(false);
  const [editingOrder, setEditingOrder] = useState<KitchenOrder | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [tableNumber, setTableNumber] = useState('Meja 08');
  const [customerName, setCustomerName] = useState('Tamu Baru');
  const [recipeId, setRecipeId] = useState(recipes[0]?.id || 'rec-nasgor');
  const [qty, setQty] = useState('2');
  const [notes, setNotes] = useState('Pedas sedang');

  // Edit order fields
  const [editTable, setEditTable] = useState('');
  const [editCustomer, setEditCustomer] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editStatus, setEditStatus] = useState<OrderStatus>('baru');
  const [editEstimatedMinutes, setEditEstimatedMinutes] = useState('15');

  // Screen Wake Lock state
  const wakeLockSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [wakeLockWanted, setWakeLockWanted] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [wakeLockNotice, setWakeLockNotice] = useState<string | null>(null);
  const wakeLockSentinelRef = useRef<WakeLockSentinelLike | null>(null);

  const canManage = canManageKitchen(user.role);

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockSentinelRef.current;
    wakeLockSentinelRef.current = null;
    if (sentinel) {
      try {
        await sentinel.release();
      } catch {
        // ignore release error
      }
    }
    setWakeLockActive(false);
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (!wakeLockSupported) {
      setWakeLockNotice('Browser ini belum mendukung Layar Tetap Nyala otomatis.');
      setWakeLockActive(false);
      return false;
    }
    try {
      const navWithWake = navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (!navWithWake.wakeLock) {
        setWakeLockNotice('Browser ini belum mendukung Layar Tetap Nyala otomatis.');
        return false;
      }
      const sentinel = await navWithWake.wakeLock.request('screen');
      wakeLockSentinelRef.current = sentinel;
      setWakeLockActive(true);
      setWakeLockNotice(null);
      sentinel.addEventListener?.('release', () => {
        if (wakeLockSentinelRef.current === sentinel) {
          wakeLockSentinelRef.current = null;
          setWakeLockActive(false);
        }
      });
      return true;
    } catch {
      setWakeLockActive(false);
      setWakeLockNotice('Izin Layar Tetap Nyala ditolak atau mode hemat baterai aktif.');
      return false;
    }
  }, [wakeLockSupported]);

  useEffect(() => {
    if (!wakeLockWanted) {
      void releaseWakeLock();
      return;
    }
    void acquireWakeLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && wakeLockWanted) {
        void acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [wakeLockWanted, acquireWakeLock, releaseWakeLock]);

  useEffect(() => {
    return () => {
      void releaseWakeLock();
    };
  }, [releaseWakeLock]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!showNewOrder && !editingOrder && !fullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingOrder) setEditingOrder(null);
        else if (showNewOrder) setShowNewOrder(false);
        else if (fullscreen) setFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showNewOrder, editingOrder, fullscreen]);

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
      recipeId || recipes[0]?.id || '',
      Math.max(1, parseInt(qty, 10) || 1),
      notes.trim()
    );
    setShowNewOrder(false);
    setNotes('');
  };

  const openEditOrder = (order: KitchenOrder) => {
    setEditingOrder(order);
    setEditTable(order.tableNumber);
    setEditCustomer(order.customerName);
    setEditNotes(order.notes || '');
    setEditStatus(order.status);
    setEditEstimatedMinutes(String(getOrderEstimatedMinutes(order, recipes)));
  };

  const handleSaveEditOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    const parsedMinutes = Math.max(1, Math.min(180, parseInt(editEstimatedMinutes, 10) || 15));
    onUpdateOrder({
      ...editingOrder,
      tableNumber: editTable.trim() || editingOrder.tableNumber,
      customerName: editCustomer.trim() || editingOrder.customerName,
      notes: editNotes.trim(),
      status: editStatus,
      estimatedMinutes: parsedMinutes,
    });
    setEditingOrder(null);
  };

  const wrapperClass = fullscreen
    ? 'fixed inset-0 z-50 y2k-canvas overflow-y-auto p-4 sm:p-6 space-y-5'
    : 'space-y-5';

  return (
    <div className={wrapperClass}>
      {/* Top Bar */}
      <div className="y2k-card p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight">
            Layar Order (KDS)
          </h1>
          <p className="text-sm sm:text-base text-[#5e527a] dark:text-[#b9afd4] mt-1 tabular-nums">
            Total hari ini:{' '}
            <strong className="text-[#1f1735] dark:text-[#f5f2ff]">{todayTotalOrders}</strong> ·{' '}
            Baru: <strong className="text-[#2563eb] dark:text-[#93c5fd]">{newOrders.length}</strong>{' '}
            · Masak:{' '}
            <strong className="text-[#c2410c] dark:text-[#fdba74]">{cookingOrders.length}</strong>{' '}
            · Siap:{' '}
            <strong className="text-[#059669] dark:text-[#6ee7b7]">{doneOrders.length}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (!recipes.some((r) => r.id === recipeId) && recipes[0]) {
                setRecipeId(recipes[0].id);
              }
              setShowNewOrder(true);
            }}
            className="min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-[#e11d48] to-[#f43f5e] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center gap-2 transition shadow-md shadow-[#f43f5e]/25"
          >
            <Plus className="w-5 h-5" />
            Order Baru (Kasir)
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className={`min-h-[48px] px-4 rounded-2xl border font-bold text-sm inline-flex items-center gap-2 transition ${
              soundEnabled
                ? 'bg-gradient-to-r from-[#ddf8ee] to-[#c4f0df] dark:from-[#0e352b] dark:to-[#134639] border-[#a9e8cf] dark:border-[#1f6b56] text-[#065f46] dark:text-[#a7f3d0]'
                : 'bg-[#f2ecff] dark:bg-[#221b38] border-[#dfd7f2] dark:border-[#342a54] text-[#5e527a] dark:text-[#b9afd4]'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            {soundEnabled ? 'Alarm ON' : 'Alarm OFF'}
          </button>
          <button
            type="button"
            aria-pressed={wakeLockWanted}
            onClick={() => {
              setWakeLockWanted((prev) => !prev);
            }}
            title={
              wakeLockSupported
                ? 'Cegah layar HP/tablet mati saat dapur sibuk'
                : 'Browser tidak mendukung Screen Wake Lock API'
            }
            className={`min-h-[48px] px-4 rounded-2xl border font-bold text-sm inline-flex items-center gap-2 transition ${
              wakeLockWanted && wakeLockActive
                ? 'bg-gradient-to-r from-[#fef3c7] to-[#fde68a] dark:from-[#452e0d] dark:to-[#593a0f] border-[#fcd34d] dark:border-[#92611a] text-[#92400e] dark:text-[#fde68a]'
                : wakeLockWanted
                ? 'bg-[#eee4ff] dark:bg-[#2b1d4a] border-[#cfb5fb] dark:border-[#523987] text-[#5b2eff] dark:text-[#d6c2fc]'
                : 'bg-[#f2ecff] dark:bg-[#221b38] border-[#dfd7f2] dark:border-[#342a54] text-[#5e527a] dark:text-[#b9afd4]'
            }`}
          >
            <Sun className="w-5 h-5" />
            {wakeLockWanted
              ? wakeLockActive
                ? 'Layar Nyala ON'
                : 'Layar Nyala (Standby)'
              : 'Layar Tetap Nyala'}
          </button>
          <button
            type="button"
            onClick={() =>
              setFullscreen((v) => {
                const next = !v;
                if (next && wakeLockSupported) {
                  setWakeLockWanted(true);
                }
                return next;
              })
            }
            className="min-h-[48px] px-4 rounded-2xl bg-[#1f1735] dark:bg-[#f5f2ff] hover:opacity-90 text-white dark:text-[#1f1735] font-bold text-sm inline-flex items-center gap-2 transition"
          >
            {fullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            {fullscreen ? 'Keluar Layar Penuh' : 'Mode Layar Dapur'}
          </button>
        </div>
      </div>

      {wakeLockNotice && (
        <div
          role="status"
          className="rounded-2xl bg-[#ffe8dc] dark:bg-[#3d2116] border border-[#f9c2a6] dark:border-[#6e3e27] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#9a3412] dark:text-[#fed7aa] flex items-center justify-between gap-2"
        >
          <span>{wakeLockNotice}</span>
          <button
            type="button"
            onClick={() => setWakeLockNotice(null)}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Tutup pemberitahuan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Repeating Alarm Banner for Unaccepted New Orders */}
      {newOrders.length > 0 && (
        <div
          role="alert"
          className="rounded-3xl bg-gradient-to-r from-[#4f46e5] via-[#5b2eff] to-[#7c3aed] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-white/25 shadow-lg shadow-[#5b2eff]/30"
        >
          <div className="flex items-center gap-3">
            <BellRing className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
            <div>
              <p className="font-display text-base sm:text-xl font-extrabold leading-snug">
                {newOrders.length} order baru lagi nunggu nih!
              </p>
              <p className="text-xs sm:text-sm text-[#e4d8ff]">
                Alarm bunyi terus sampai kru tap <strong>Gaskeun Masak!</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAcceptOrder(newOrders[0].id)}
            className="min-h-[48px] px-5 rounded-2xl bg-white text-[#4c1d95] font-extrabold text-sm sm:text-base hover:bg-[#f5f0ff] whitespace-nowrap transition"
          >
            Terima {newOrders[0].orderCode}
          </button>
        </div>
      )}

      {/* Overdue Warning Banner */}
      {overdueOrders.length > 0 && (
        <div className="rounded-3xl bg-gradient-to-r from-[#be123c] to-[#e11d48] text-white p-4 flex items-center gap-3 shadow-lg shadow-[#be123c]/25">
          <AlertTriangle className="w-6 h-6 shrink-0" />
          <p className="font-display text-sm sm:text-lg font-extrabold leading-snug">
            Woi fokus! {overdueOrders.length} order udah lewat 15 menit, prioritasin kartu merah ya!
          </p>
        </div>
      )}

      {/* Color Legend + Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 bg-white/85 dark:bg-[#1a142d] p-1.5 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54]">
          {(
            [
              { id: 'aktif', label: 'Antrian Aktif' },
              { id: 'baru', label: 'Baru' },
              { id: 'dimasak', label: 'Lagi Dimasak' },
              { id: 'selesai', label: 'Siap Antar' },
              { id: 'semua', label: 'Semua' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-sm font-bold transition whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                  : 'text-[#5e527a] dark:text-[#b9afd4] hover:bg-[#f2ecff] dark:hover:bg-[#261f40]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-bold">
          <span className="text-[#2563eb] dark:text-[#93c5fd]">Biru: Baru</span>
          <span className="text-[#c2410c] dark:text-[#fdba74]">Peach: Dimasak</span>
          <span className="text-[#059669] dark:text-[#6ee7b7]">Mint: Siap</span>
          <span className="text-[#be123c] dark:text-[#fda4af]">Rose: &gt;15 Mnt</span>
        </div>
      </div>

      {/* KDS Order Cards Grid */}
      <div className="grid gap-4 sm:gap-5 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
        {visibleOrders.length === 0 ? (
          <div className="col-span-full y2k-card p-12 text-center">
            <Utensils className="w-12 h-12 text-[#a79bc4] dark:text-[#615486] mx-auto" />
            <p className="mt-3 font-display text-xl font-bold text-[#1f1735] dark:text-[#f5f2ff]">
              Antrian masih santai nih
            </p>
            <p className="text-sm sm:text-base text-[#6b5f87] dark:text-[#9f93be] mt-1">
              Semua order di tab ini udah kelar. Tap Order Baru (Kasir) buat simulasi.
            </p>
          </div>
        ) : (
          visibleOrders.map((order) => {
            const countdown = getOrderCountdown(order, recipes, nowMs, 15);
            const overdue = countdown.state === 'overdue' && order.status !== 'selesai' && order.status !== 'diantar';
            const timeStr = new Date(order.createdAtMs).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            });
            const isConfirming = confirmDeleteId === order.id;

            let barTone = 'bg-gradient-to-r from-[#059669] to-[#34d399]';
            let timerTextTone = 'text-[#065f46] dark:text-[#6ee7b7]';
            if (countdown.state === 'overdue') {
              barTone = 'bg-gradient-to-r from-[#e11d48] to-[#fb7185]';
              timerTextTone = 'text-[#be123c] dark:text-[#fda4af]';
            } else if (countdown.state === 'waspada') {
              barTone = 'bg-gradient-to-r from-[#d97706] to-[#f59e0b]';
              timerTextTone = 'text-[#b45309] dark:text-[#fcd34d]';
            } else if (countdown.state === 'selesai') {
              barTone = 'bg-gradient-to-r from-[#059669] to-[#10b981]';
              timerTextTone = 'text-[#065f46] dark:text-[#a7f3d0]';
            }

            let cardTone = 'y2k-card';
            let statusLabel = 'Udah Diantar';
            let headerTextTone = 'text-[#6b5f87] dark:text-[#9f93be]';

            if (overdue) {
              cardTone =
                'bg-gradient-to-br from-[#ffe2ea] to-[#ffc8d8] dark:from-[#401528] dark:to-[#521b33] border-2 border-[#e11d48] dark:border-[#fb7185] kds-overdue-pulse';
              statusLabel = order.status === 'baru' ? 'OVERDUE · BARU' : 'OVERDUE · DIMASAK';
              headerTextTone = 'text-[#9f1239] dark:text-[#fecdd8]';
            } else if (order.status === 'baru') {
              cardTone =
                'bg-gradient-to-br from-[#def0ff] to-[#c6e1ff] dark:from-[#162b47] dark:to-[#1d395e] border-2 border-[#2563eb] dark:border-[#60a5fa] kds-new-alert';
              statusLabel = 'ORDER BARU';
              headerTextTone = 'text-[#1d4ed8] dark:text-[#bfdbfe]';
            } else if (order.status === 'dimasak') {
              cardTone =
                'bg-gradient-to-br from-[#ffe8dc] to-[#ffd4be] dark:from-[#3d2116] dark:to-[#4d2a1b] border-2 border-[#ea580c] dark:border-[#fb923c]';
              statusLabel = 'LAGI DIMASAK';
              headerTextTone = 'text-[#9a3412] dark:text-[#fed7aa]';
            } else if (order.status === 'selesai') {
              cardTone =
                'bg-gradient-to-br from-[#ddf8ee] to-[#c4f0df] dark:from-[#0e352b] dark:to-[#134639] border-2 border-[#059669] dark:border-[#34d399]';
              statusLabel = 'SIAP DIANTAR';
              headerTextTone = 'text-[#065f46] dark:text-[#a7f3d0]';
            }

            return (
              <article
                key={order.id}
                data-testid={`order-card-${order.id}`}
                className={`rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5 transition ${cardTone}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className={`text-xs font-extrabold tracking-wide ${headerTextTone}`}>
                        {statusLabel}
                      </p>
                      <h2
                        className={`font-display ${
                          fullscreen ? 'text-3xl' : 'text-2xl'
                        } font-extrabold text-[#1f1735] dark:text-[#f5f2ff] mt-0.5`}
                      >
                        {order.tableNumber} · {order.orderCode}
                      </h2>
                      <p className="text-sm font-semibold text-[#473b66] dark:text-[#c9bfe2]">
                        {order.customerName} · Masuk {timeStr}
                      </p>
                    </div>
                    <div className={`text-right font-mono font-extrabold tabular-nums ${timerTextTone}`}>
                      <span className="inline-flex items-center gap-1 text-2xl">
                        <Clock className="w-5 h-5" />
                        {countdown.formatted}
                      </span>
                      <p className="text-[11px] font-sans font-extrabold opacity-90">
                        {countdown.state === 'overdue'
                          ? 'OVERDUE'
                          : countdown.state === 'waspada'
                          ? `Waspada · ${countdown.estimatedMinutes}m`
                          : countdown.state === 'selesai'
                          ? `Durasi · Target ${countdown.estimatedMinutes}m`
                          : `Target ${countdown.estimatedMinutes}m`}
                      </p>
                    </div>
                  </div>

                  {/* Countdown Progress Bar */}
                  <div className="mt-3">
                    <div className="h-2.5 w-full rounded-full bg-white/70 dark:bg-[#140f24]/70 overflow-hidden border border-[#1f1735]/10 dark:border-white/10">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barTone}`}
                        style={{ width: `${countdown.progressPct}%` }}
                      />
                    </div>
                  </div>

                  <ul className="mt-4 pt-4 border-t border-[#1f1735]/10 dark:border-white/15 space-y-2.5">
                    {order.items.map((item, idx) => (
                      <li key={idx} className="flex items-baseline justify-between gap-3">
                        <span
                          className={`font-display ${
                            fullscreen ? 'text-2xl' : 'text-lg'
                          } font-extrabold text-[#1f1735] dark:text-[#f5f2ff]`}
                        >
                          <span className="font-mono text-[#be123c] dark:text-[#fda4af] mr-2 tabular-nums">
                            {item.quantity}x
                          </span>
                          {item.name}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.notes && (
                    <div className="mt-4 rounded-2xl bg-white/80 dark:bg-[#140f24]/75 border border-[#1f1735]/10 dark:border-white/10 p-3 text-sm sm:text-base font-bold text-[#9f1239] dark:text-[#fda4af]">
                      Request: {order.notes}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 pt-2">
                  {order.status === 'baru' && (
                    <button
                      type="button"
                      onClick={() => onAcceptOrder(order.id)}
                      className="w-full min-h-[56px] rounded-2xl bg-gradient-to-r from-[#2563eb] to-[#4f46e5] hover:brightness-105 text-white font-display font-extrabold text-base sm:text-lg inline-flex items-center justify-center gap-2 transition shadow-md shadow-[#4f46e5]/25"
                    >
                      <Flame className="w-5 h-5" />
                      Gaskeun Masak!
                    </button>
                  )}
                  {order.status === 'dimasak' && (
                    <button
                      type="button"
                      onClick={() => onCompleteOrder(order.id)}
                      className="w-full min-h-[56px] rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:brightness-105 text-white font-display font-extrabold text-base sm:text-lg inline-flex items-center justify-center gap-2 transition shadow-md shadow-[#10b981]/25"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      Kelar Masak
                    </button>
                  )}
                  {order.status === 'selesai' && (
                    <button
                      type="button"
                      onClick={() => onDeliverOrder(order.id)}
                      className="w-full min-h-[56px] rounded-2xl bg-[#1f1735] dark:bg-[#f5f2ff] hover:opacity-90 text-white dark:text-[#1f1735] font-display font-extrabold text-base sm:text-lg inline-flex items-center justify-center gap-2 transition"
                    >
                      Udah Diantar
                    </button>
                  )}
                  {order.status === 'diantar' && (
                    <p className="text-center text-sm font-bold text-[#6b5f87] dark:text-[#9f93be] py-2 tabular-nums">
                      Beres · {formatRupiah(order.totalAmount)}
                    </p>
                  )}

                  {canManage && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1f1735]/10 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => openEditOrder(order)}
                        className="min-h-[38px] px-3 rounded-xl bg-white/80 dark:bg-[#140f24]/80 text-[#4c1d95] dark:text-[#ddd6fe] text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteOrder(order.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[38px] px-3 rounded-xl bg-[#be123c] text-white text-xs font-bold"
                          >
                            Yakin Hapus?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[38px] px-2.5 rounded-xl bg-white/80 dark:bg-[#140f24]/80 text-[#5e527a] dark:text-[#b9afd4] text-xs font-bold"
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(order.id)}
                          className="min-h-[38px] px-3 rounded-xl bg-white/80 dark:bg-[#140f24]/80 text-[#be123c] dark:text-[#fda4af] text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Add Order Modal */}
      {showNewOrder && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNewOrder(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                Kirim Order Baru
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowNewOrder(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#5e527a] dark:text-[#b9afd4] mt-1">
              Alarm dapur auto bunyi terus sampai kru terima order, dan stok langsung kepotong.
            </p>
            <form onSubmit={handleAddOrder} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="ord-table"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Nomor Meja
                  </label>
                  <input
                    id="ord-table"
                    required
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ord-cust"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Nama Tamu
                  </label>
                  <input
                    id="ord-cust"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label
                    htmlFor="ord-menu"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Pilih Menu
                  </label>
                  <select
                    id="ord-menu"
                    value={recipeId}
                    onChange={(e) => setRecipeId(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] px-3 text-base bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff]"
                  >
                    {recipes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="ord-qty"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Porsi
                  </label>
                  <input
                    id="ord-qty"
                    type="number"
                    min="1"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="ord-notes"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Request Khusus (Pedas / No MSG)
                </label>
                <input
                  id="ord-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Pedas, no MSG"
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewOrder(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-gradient-to-r from-[#e11d48] to-[#f43f5e] hover:brightness-105 text-white font-bold"
                >
                  Kirim ke Dapur
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Order Modal */}
      {editingOrder && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingOrder(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                Edit Order {editingOrder.orderCode}
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setEditingOrder(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditOrder} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="eord-table"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Meja
                  </label>
                  <input
                    id="eord-table"
                    required
                    value={editTable}
                    onChange={(e) => setEditTable(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="eord-cust"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Nama Tamu
                  </label>
                  <input
                    id="eord-cust"
                    value={editCustomer}
                    onChange={(e) => setEditCustomer(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="eord-status"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Status Order
                  </label>
                  <select
                    id="eord-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-base"
                  >
                    <option value="baru">Order Baru</option>
                    <option value="dimasak">Lagi Dimasak</option>
                    <option value="selesai">Siap Diantar</option>
                    <option value="diantar">Udah Diantar</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="eord-est"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Target Masak (mnt)
                  </label>
                  <input
                    id="eord-est"
                    type="number"
                    min="1"
                    max="180"
                    value={editEstimatedMinutes}
                    onChange={(e) => setEditEstimatedMinutes(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-mono"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="eord-notes"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Request / Catatan
                </label>
                <input
                  id="eord-notes"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="flex-1 min-h-[50px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
