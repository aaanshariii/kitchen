import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  CalendarClock,
  Check,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Flame,
  HelpCircle,
  LayoutGrid,
  MessageCircle,
  Package,
  Pencil,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Target,
  Trash2,
  Truck,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ActiveTab, BrandingConfig, KitchenConfig, StaffProfile } from '../types/kitchen';
import {
  calculateDailyTargetProgress,
  formatRupiah,
  getActiveShiftLabel,
} from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';
import { PWAInstallButton } from './PWAInstallButton';

interface DashboardViewProps {
  user: StaffProfile;
  config: KitchenConfig;
  branding: BrandingConfig;
  pendingOrdersCount: number;
  overdueOrdersCount: number;
  lowStockCount: number;
  expiringCount: number;
  prepRemainingCount: number;
  todayRevenue: number;
  upcomingReservationsCount: number;
  activePreOrdersCount: number;
  simpleMode: boolean;
  onToggleSimpleMode: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onNavigate: (tab: ActiveTab) => void;
  onUpdateDailyTarget: (target: number) => void;
  onOpenUnitShopping: (initialTab?: 'converter' | 'shopping') => void;
  onOpenWaShare: (message: string, defaultPhone?: string) => void;
}

const ROLE_LABELS: Record<StaffProfile['role'], string> = {
  head_chef: 'Head Chef',
  cook: 'Cook / Commis',
  helper: 'Helper / Steward',
  owner: 'Admin / Owner',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  config,
  branding,
  pendingOrdersCount,
  overdueOrdersCount,
  lowStockCount,
  expiringCount,
  prepRemainingCount,
  todayRevenue,
  upcomingReservationsCount,
  activePreOrdersCount,
  simpleMode,
  onToggleSimpleMode,
  soundEnabled,
  onToggleSound,
  onNavigate,
  onUpdateDailyTarget,
  onOpenUnitShopping,
  onOpenWaShare,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetDraft, setTargetDraft] = useState(String(config.dailyRevenueTarget || 1500000));
  const canManage = canManageKitchen(user.role);

  useEffect(() => {
    setTargetDraft(String(config.dailyRevenueTarget || 1500000));
  }, [config.dailyRevenueTarget]);

  const targetProgress = calculateDailyTargetProgress(
    todayRevenue,
    config.dailyRevenueTarget || 1500000
  );

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const dayDateLabel = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timeLabel = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const shift = getActiveShiftLabel(now.getHours());

  const mainCards: {
    id: ActiveTab;
    title: string;
    subtitle: string;
    stat: string;
    icon: React.ReactNode;
    cardClass: string;
    iconBgClass: string;
    ctaClass: string;
  }[] = [
    {
      id: 'bookings',
      title: 'RESERVASI & PO',
      subtitle: 'Jadwal meja tamu & pre-order catering',
      stat: `${upcomingReservationsCount} reservasi · ${activePreOrdersCount} PO aktif`,
      icon: <CalendarClock className="w-8 h-8" />,
      cardClass:
        'bg-gradient-to-br from-[#ddf8ee] to-[#c4f0df] text-[#0b4a37] border-[#ace3ce] hover:from-[#d1f3e7] hover:to-[#b6ebd7] dark:from-[#0e352b] dark:to-[#134639] dark:text-[#c7f9e7] dark:border-[#1f5d4d]',
      iconBgClass: 'bg-white/75 dark:bg-white/10 text-[#0b664b] dark:text-[#7ef2c9]',
      ctaClass: 'text-[#0b5c44] dark:text-[#98f7d6]',
    },
    {
      id: 'prep',
      title: 'PREP LIST',
      subtitle: 'To-do dapur hari ini & timer sat-set',
      stat:
        prepRemainingCount > 0
          ? `${prepRemainingCount} tugas masih nunggu`
          : 'Semua tugas udah beres, keren!',
      icon: <ClipboardCheck className="w-8 h-8" />,
      cardClass:
        'bg-gradient-to-br from-[#ffe8dc] to-[#ffd4be] text-[#63250b] border-[#f9c2a6] hover:from-[#ffdfd0] hover:to-[#ffc9ad] dark:from-[#3d2116] dark:to-[#4d2a1b] dark:text-[#ffe0cf] dark:border-[#6e3e27]',
      iconBgClass: 'bg-white/75 dark:bg-white/10 text-[#b54718] dark:text-[#ffb694]',
      ctaClass: 'text-[#7c2e0e] dark:text-[#ffcbb2]',
    },
    {
      id: 'stock',
      title: 'STOK DAPUR',
      subtitle: 'Pantau bahan, expired & list belanja WA',
      stat: `${lowStockCount} sekarat · ${expiringCount} mau expired`,
      icon: <Package className="w-8 h-8" />,
      cardClass:
        'bg-gradient-to-br from-[#def0ff] to-[#c6e1ff] text-[#0f3766] border-[#aed2fc] hover:from-[#d1e9ff] hover:to-[#b9d9ff] dark:from-[#162b47] dark:to-[#1d395e] dark:text-[#d2e9ff] dark:border-[#2c5282]',
      iconBgClass: 'bg-white/75 dark:bg-white/10 text-[#1d5ca8] dark:text-[#91c9ff]',
      ctaClass: 'text-[#14447d] dark:text-[#add6ff]',
    },
    {
      id: 'recipes',
      title: 'RESEP & HPP',
      subtitle: 'Takaran otomatis, HPP, margin & Mode Masak',
      stat: 'Hitung modal & untung tiap porsi',
      icon: <BookOpen className="w-8 h-8" />,
      cardClass:
        'bg-gradient-to-br from-[#eee4ff] to-[#dcc8ff] text-[#3d1c75] border-[#cfb5fb] hover:from-[#e6d7ff] hover:to-[#d2baff] dark:from-[#2b1d4a] dark:to-[#392663] dark:text-[#e6dcff] dark:border-[#523987]',
      iconBgClass: 'bg-white/75 dark:bg-white/10 text-[#5b2eff] dark:text-[#ccbaff]',
      ctaClass: 'text-[#4c2294] dark:text-[#dacdff]',
    },
    {
      id: 'kds',
      title: 'ORDER MASUK',
      subtitle: 'Antrean real-time & layar TV dapur',
      stat:
        overdueOrdersCount > 0
          ? `${pendingOrdersCount} antri · ${overdueOrdersCount} telat!`
          : `${pendingOrdersCount} order lagi antri`,
      icon: <Flame className="w-8 h-8" />,
      cardClass:
        'bg-gradient-to-br from-[#ffe2ea] to-[#ffc8d8] text-[#6d122c] border-[#f9b1c6] hover:from-[#ffd6e2] hover:to-[#ffbacf] dark:from-[#401528] dark:to-[#521b33] dark:text-[#ffd6e2] dark:border-[#78294c]',
      iconBgClass: 'bg-white/75 dark:bg-white/10 text-[#be123c] dark:text-[#ff9ebb]',
      ctaClass: 'text-[#881337] dark:text-[#ffb8cd]',
    },
  ];

  const visibleCards = simpleMode
    ? mainCards.filter((c) => c.id === 'bookings' || c.id === 'prep' || c.id === 'stock')
    : mainCards;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Hero Top Summary */}
      <section className="y2k-card rounded-3xl p-4 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            {branding.logoDataUrl && (
              <img
                src={branding.logoDataUrl}
                alt={branding.appName}
                className="w-12 h-12 rounded-2xl object-cover border border-[#e3dbf5] dark:border-[#342a54] shrink-0 mt-0.5"
              />
            )}
            <div>
              <p className="text-sm sm:text-base font-medium text-[#5e527a] dark:text-[#b9afd4]">
                {branding.slogan} · {dayDateLabel} · {shift.name} ({shift.range})
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1f1735] dark:text-[#f5f2ff] font-mono tabular-nums">
                  {timeLabel}
                </h1>
                <span className="font-display text-base sm:text-lg font-bold text-[#5b2eff] dark:text-[#c4b5fd]">
                  {branding.appName} · {config.name}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="flex items-center gap-3 pr-3 pl-1.5 py-1.5 rounded-2xl hover:bg-[#f2edff] dark:hover:bg-[#231b3d] transition text-left"
              title="Tap buat ganti peran (PIN) atau mode gelap"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-cover border border-[#e3dbf5] dark:border-[#342a54]"
                />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#e2d4ff] to-[#cde7ff] dark:from-[#35235c] dark:to-[#1d395e] text-[#3d1c75] dark:text-[#dfd0ff] font-extrabold text-base flex items-center justify-center">
                  {user.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <p className="text-base font-bold text-[#1f1735] dark:text-[#f5f2ff] leading-tight">
                  {user.name}
                </p>
                <p className="text-sm text-[#5b2eff] dark:text-[#c4b5fd] font-medium">
                  {ROLE_LABELS[user.role]}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Matikan suara alarm' : 'Nyalakan suara alarm'}
              className={`min-h-[44px] px-4 rounded-2xl border font-bold text-sm inline-flex items-center gap-2 transition whitespace-nowrap ${
                soundEnabled
                  ? 'bg-[#ddf8ee] dark:bg-[#10382e] border-[#ace3ce] dark:border-[#1f5c4c] text-[#0b4a37] dark:text-[#b7f4df]'
                  : 'bg-[#f4f1fb] dark:bg-[#221b38] border-[#e2daf3] dark:border-[#342a54] text-[#4c3e6b] dark:text-[#c9bfe2]'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{soundEnabled ? 'Alarm ON' : 'Alarm Mute'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleSimpleMode}
              className={`min-h-[44px] px-4 rounded-2xl border font-bold text-sm inline-flex items-center gap-2 transition whitespace-nowrap ${
                simpleMode
                  ? 'bg-[#1f1735] dark:bg-[#f1ecff] border-[#1f1735] dark:border-[#f1ecff] text-white dark:text-[#1f1735]'
                  : 'bg-white dark:bg-[#221b38] border-[#dfd7f2] dark:border-[#342a54] text-[#2c2047] dark:text-[#efeaff] hover:bg-[#f2edff] dark:hover:bg-[#2b2246]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{simpleMode ? 'Mode Lengkap' : 'Mode Simpel'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Daily Revenue Target Progress Bar */}
      <section className="y2k-card rounded-3xl p-4 sm:p-5 space-y-3" aria-label="Target Omzet Harian">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                targetProgress.achieved
                  ? 'bg-[#ddf8ee] dark:bg-[#0e352b] text-[#0b664b] dark:text-[#7ef2c9]'
                  : 'bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd]'
              }`}
            >
              <Target className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#5e527a] dark:text-[#b9afd4]">
                Target Omzet Harian
              </p>
              <p className="font-mono text-xl sm:text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tabular-nums">
                {formatRupiah(targetProgress.revenue)}{' '}
                <span className="text-sm sm:text-base font-bold text-[#6b5f87] dark:text-[#9f93be]">
                  / {formatRupiah(targetProgress.target)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`font-mono text-sm font-extrabold tabular-nums ${
                targetProgress.achieved
                  ? 'text-[#059669] dark:text-[#6ee7b7]'
                  : 'text-[#5b2eff] dark:text-[#c4b5fd]'
              }`}
            >
              {targetProgress.percent}% ·{' '}
              {targetProgress.achieved
                ? 'Target Tembus!'
                : `Kurang ${formatRupiah(targetProgress.remaining)} lagi`}
            </span>

            {canManage && !editingTarget && (
              <button
                type="button"
                onClick={() => {
                  setTargetDraft(String(config.dailyRevenueTarget || 1500000));
                  setEditingTarget(true);
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#f4f0ff] dark:bg-[#221b38] hover:bg-[#ebe3ff] dark:hover:bg-[#2b2246] border border-[#e3dbf5] dark:border-[#342a54] text-xs font-bold text-[#4c2294] dark:text-[#c4b5fd] inline-flex items-center gap-1.5 transition"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Atur Target</span>
              </button>
            )}
          </div>
        </div>

        <div className="h-3.5 w-full rounded-full bg-[#f2ecff] dark:bg-[#221b38] overflow-hidden border border-[#e3dbf5] dark:border-[#342a54]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              targetProgress.achieved
                ? 'bg-gradient-to-r from-[#059669] to-[#34d399]'
                : 'bg-gradient-to-r from-[#5b2eff] to-[#8b5cf6]'
            }`}
            style={{ width: `${Math.max(targetProgress.revenue > 0 ? 4 : 0, targetProgress.clampedPercent)}%` }}
          />
        </div>

        {canManage && editingTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const nextVal = Math.max(50000, parseInt(targetDraft.replace(/\D/g, ''), 10) || 1500000);
              onUpdateDailyTarget(nextVal);
              setEditingTarget(false);
            }}
            className="flex flex-wrap items-center gap-2 pt-1"
          >
            <label htmlFor="dash-target-input" className="text-xs font-bold text-[#473b66] dark:text-[#c9bfe2]">
              Target baru (Rp):
            </label>
            <input
              id="dash-target-input"
              type="number"
              min={50000}
              step={50000}
              value={targetDraft}
              onChange={(e) => setTargetDraft(e.target.value)}
              className="w-44 min-h-[40px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm font-mono tabular-nums"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white text-xs font-bold inline-flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Simpan</span>
            </button>
            <button
              type="button"
              onClick={() => setEditingTarget(false)}
              className="min-h-[40px] px-3 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#5e527a] dark:text-[#b9afd4] inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Batal</span>
            </button>
          </form>
        )}
      </section>

      {/* Big 3 Urgent Counters */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5" aria-label="Ringkasan Cepat">
        <button
          type="button"
          onClick={() => onNavigate('kds')}
          className="text-left y2k-card hover:border-[#f4a4bb] dark:hover:border-[#78294c] rounded-3xl p-4 sm:p-5 transition flex items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm sm:text-base font-semibold text-[#5e527a] dark:text-[#b9afd4]">
              Order nunggu
            </p>
            <p className="mt-0.5 text-4xl font-extrabold text-[#be123c] dark:text-[#ff8fab] tabular-nums font-mono">
              {pendingOrdersCount}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[#9f1239] dark:text-[#ffb3c6]">
              {overdueOrdersCount > 0 ? `${overdueOrdersCount} udah lewat 15 mnt!` : 'Masih aman terkendali'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#ff9ebb] flex items-center justify-center shrink-0">
            <Flame className="w-7 h-7" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('stock')}
          className="text-left y2k-card hover:border-[#f8c2a4] dark:hover:border-[#6e3e27] rounded-3xl p-4 sm:p-5 transition flex items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm sm:text-base font-semibold text-[#5e527a] dark:text-[#b9afd4]">
              Stok sekarat
            </p>
            <p className="mt-0.5 text-4xl font-extrabold text-[#b45309] dark:text-[#fdba74] tabular-nums font-mono">
              {lowStockCount}
            </p>
            <p className="mt-0.5 text-sm text-[#6b5f87] dark:text-[#9f93be]">
              Waktunya restock nih
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#ffe8dc] dark:bg-[#3d2116] text-[#c2410c] dark:text-[#ffb694] flex items-center justify-center shrink-0">
            <Package className="w-7 h-7" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('stock')}
          className="text-left y2k-card hover:border-[#cfb5fb] dark:hover:border-[#523987] rounded-3xl p-4 sm:p-5 transition flex items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm sm:text-base font-semibold text-[#5e527a] dark:text-[#b9afd4]">
              Mau expired H-2
            </p>
            <p className="mt-0.5 text-4xl font-extrabold text-[#7c3aed] dark:text-[#c4b5fd] tabular-nums font-mono">
              {expiringCount}
            </p>
            <p className="mt-0.5 text-sm text-[#6b5f87] dark:text-[#9f93be]">
              Pakai duluan biar gak mubazir
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#ccbaff] flex items-center justify-center shrink-0">
            <Clock className="w-7 h-7" />
          </div>
        </button>
      </section>

      {/* Main Bento Cards (Soft Pastel Y2K) */}
      <section aria-label="Menu Utama Dapur">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onNavigate(card.id)}
              className={`text-left rounded-3xl border p-5 min-h-[152px] flex flex-col justify-between transition active:scale-[0.99] ${card.cardClass}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className={`w-13 h-13 rounded-2xl flex items-center justify-center shrink-0 ${card.iconBgClass}`}>
                  {card.icon}
                </div>
                <span className={`text-sm font-bold whitespace-nowrap ${card.ctaClass}`}>
                  Gas buka →
                </span>
              </div>
              <div className="mt-4">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
                  {card.title}
                </h2>
                <p className="mt-0.5 text-sm sm:text-base opacity-90">{card.subtitle}</p>
                <p className="mt-1.5 text-sm font-bold tabular-nums opacity-95">{card.stat}</p>
              </div>
            </button>
          ))}

          {!simpleMode && (
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-left rounded-3xl border border-[#ded5f3] dark:border-[#372d58] bg-gradient-to-br from-[#ffffff] to-[#f4efff] dark:from-[#1b1530] dark:to-[#241b40] hover:border-[#b8a0f8] dark:hover:border-[#5b3fa8] text-[#1f1735] dark:text-[#f5f2ff] p-5 min-h-[152px] flex flex-col justify-between transition active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="w-13 h-13 rounded-2xl bg-[#efe9ff] dark:bg-white/10 text-[#5b2eff] dark:text-[#c4b5fd] flex items-center justify-center shrink-0">
                  <BarChart3 className="w-8 h-8" />
                </div>
                <span className="text-sm font-bold text-[#5b2eff] dark:text-[#c4b5fd] whitespace-nowrap">
                  Cek cuan →
                </span>
              </div>
              <div className="mt-4">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
                  LAPORAN CUAN
                </h2>
                <p className="mt-0.5 text-sm sm:text-base text-[#5e527a] dark:text-[#b9afd4]">
                  Total order, jajan dapur & rekap mingguan
                </p>
                <p className="mt-1.5 text-sm font-bold text-[#0b664b] dark:text-[#7ef2c9]">
                  Siap share ke WA multi-kontak
                </p>
              </div>
            </button>
          )}
        </div>
      </section>

      {/* Secondary Quick Actions */}
      <section className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
        <button
          type="button"
          onClick={() =>
            onOpenWaShare(
              `Halo Head Chef, aku ${user.name} lagi butuh bantuan dari dapur ${config.name} nih!`,
              config.headChefPhone
            )
          }
          className="min-h-[50px] px-5 rounded-2xl bg-gradient-to-r from-[#0d9488] to-[#059669] hover:opacity-95 text-white font-bold text-base inline-flex items-center justify-center gap-2 transition"
        >
          <MessageCircle className="w-5 h-5" />
          <span>Kirim Pesan WA</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('pos')}
          className="min-h-[50px] px-5 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:opacity-95 text-white font-bold text-base inline-flex items-center justify-center gap-2 transition"
        >
          <ShoppingBag className="w-5 h-5" />
          <span>Menu &amp; Kasir</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('tables')}
          className="min-h-[50px] px-5 rounded-2xl y2k-card hover:bg-[#eef6ff] dark:hover:bg-[#192342] text-[#1f1735] dark:text-[#f5f2ff] font-bold text-base inline-flex items-center justify-center gap-2 transition"
        >
          <LayoutGrid className="w-5 h-5 text-[#2563eb] dark:text-[#93c5fd]" />
          <span>Meja &amp; Bill</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('suppliers')}
          className="min-h-[50px] px-5 rounded-2xl y2k-card hover:bg-[#f2edff] dark:hover:bg-[#251c40] text-[#1f1735] dark:text-[#f5f2ff] font-bold text-base inline-flex items-center justify-center gap-2 transition"
        >
          <Truck className="w-5 h-5 text-[#059669] dark:text-[#6ee7b7]" />
          <span>Supplier &amp; Belanja</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenUnitShopping('converter')}
          className="min-h-[50px] px-5 rounded-2xl y2k-card hover:bg-[#eee4ff] dark:hover:bg-[#2b1d4a] text-[#1f1735] dark:text-[#f5f2ff] font-bold text-base inline-flex items-center justify-center gap-2 transition"
        >
          <Calculator className="w-5 h-5 text-[#5b2eff] dark:text-[#c4b5fd]" />
          <span>Konverter &amp; Belanja</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('handover')}
          className="min-h-[50px] px-5 rounded-2xl y2k-card hover:bg-[#eefcf6] dark:hover:bg-[#10382e] text-[#1f1735] dark:text-[#f5f2ff] font-bold text-base inline-flex items-center justify-center gap-2 transition"
        >
          <ClipboardList className="w-5 h-5 text-[#059669] dark:text-[#6ee7b7]" />
          <span>Serah Terima &amp; Checklist</span>
        </button>
        {!simpleMode && (
          <button
            type="button"
            onClick={() => onNavigate('team')}
            className="min-h-[50px] px-5 rounded-2xl y2k-card hover:bg-[#f2edff] dark:hover:bg-[#251c40] text-[#1f1735] dark:text-[#f5f2ff] font-bold text-base inline-flex items-center justify-center gap-2 transition"
          >
            <Users className="w-5 h-5 text-[#5b2eff] dark:text-[#c4b5fd]" />
            <span>Tim & Shift</span>
          </button>
        )}
        {!simpleMode && (
          <button
            type="button"
            onClick={() => onNavigate('waste')}
            className="min-h-[50px] px-5 rounded-2xl y2k-card hover:bg-[#fff0f4] dark:hover:bg-[#2a1830] text-[#1f1735] dark:text-[#f5f2ff] font-bold text-base inline-flex items-center justify-center gap-2 transition"
          >
            <Trash2 className="w-5 h-5 text-[#be123c] dark:text-[#ff8fab]" />
            <span>Catat Waste</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onNavigate('guide')}
          className="min-h-[50px] px-5 rounded-2xl y2k-card hover:bg-[#eef6ff] dark:hover:bg-[#192342] text-[#1f1735] dark:text-[#f5f2ff] font-bold text-base inline-flex items-center justify-center gap-2 transition"
        >
          <HelpCircle className="w-5 h-5 text-[#1d5ca8] dark:text-[#91c9ff]" />
          <span>Cara Pakai</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="min-h-[50px] px-5 rounded-2xl y2k-card hover:bg-[#f2edff] dark:hover:bg-[#251c40] text-[#1f1735] dark:text-[#f5f2ff] font-bold text-base inline-flex items-center justify-center gap-2 transition"
        >
          <Settings className="w-5 h-5 text-[#5b2eff] dark:text-[#c4b5fd]" />
          <span>Pengaturan & PIN</span>
        </button>
        <div className="lg:hidden">
          <PWAInstallButton compact />
        </div>
      </section>
    </div>
  );
};
