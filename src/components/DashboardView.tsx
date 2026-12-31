import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Clock,
  Flame,
  HelpCircle,
  MessageCircle,
  Package,
  SlidersHorizontal,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ActiveTab, KitchenConfig, StaffProfile } from '../types/kitchen';
import { getActiveShiftLabel } from '../utils/kitchenLogic';
import { PWAInstallButton } from './PWAInstallButton';

interface DashboardViewProps {
  user: StaffProfile;
  config: KitchenConfig;
  pendingOrdersCount: number;
  overdueOrdersCount: number;
  lowStockCount: number;
  expiringCount: number;
  prepRemainingCount: number;
  simpleMode: boolean;
  onToggleSimpleMode: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onNavigate: (tab: ActiveTab) => void;
}

const ROLE_LABELS: Record<StaffProfile['role'], string> = {
  head_chef: 'Head Chef',
  cook: 'Cook / Commis',
  helper: 'Helper / Steward',
  owner: 'Owner / Manager',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  config,
  pendingOrdersCount,
  overdueOrdersCount,
  lowStockCount,
  expiringCount,
  prepRemainingCount,
  simpleMode,
  onToggleSimpleMode,
  soundEnabled,
  onToggleSound,
  onNavigate,
}) => {
  const [now, setNow] = useState(() => new Date());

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

  const waHeadChefHref = `https://wa.me/${config.headChefPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
    `Halo Head Chef, saya ${user.name} butuh bantuan dari dapur ${config.name}.`
  )}`;

  const mainCards: {
    id: ActiveTab;
    title: string;
    subtitle: string;
    stat: string;
    icon: React.ReactNode;
    cardClass: string;
    iconBgClass: string;
  }[] = [
    {
      id: 'attendance',
      title: 'ABSEN SHIFT',
      subtitle: 'Foto wajah & lokasi GPS otomatis',
      stat: `${shift.name} · ${shift.range}`,
      icon: <Clock className="w-9 h-9" />,
      cardClass: 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-800',
      iconBgClass: 'bg-white/20 text-white',
    },
    {
      id: 'prep',
      title: 'PREP LIST HARI INI',
      subtitle: 'Daftar kerja pagi & timer tugas',
      stat: `${prepRemainingCount} tugas belum selesai`,
      icon: <ClipboardCheck className="w-9 h-9" />,
      cardClass: 'bg-orange-600 hover:bg-orange-700 text-white border-orange-700',
      iconBgClass: 'bg-white/20 text-white',
    },
    {
      id: 'stock',
      title: 'STOK DAPUR',
      subtitle: 'Cek bahan, expired & list belanja WA',
      stat: `${lowStockCount} menipis · ${expiringCount} mau expired`,
      icon: <Package className="w-9 h-9" />,
      cardClass: 'bg-blue-700 hover:bg-blue-800 text-white border-blue-800',
      iconBgClass: 'bg-white/20 text-white',
    },
    {
      id: 'recipes',
      title: 'RESEP',
      subtitle: 'SOP menu, kalkulator porsi & mode masak',
      stat: 'Takaran otomatis 10 → 50 porsi',
      icon: <BookOpen className="w-9 h-9" />,
      cardClass: 'bg-violet-700 hover:bg-violet-800 text-white border-violet-800',
      iconBgClass: 'bg-white/20 text-white',
    },
    {
      id: 'kds',
      title: 'ORDER MASUK',
      subtitle: 'Antrean real-time & layar TV dapur',
      stat:
        overdueOrdersCount > 0
          ? `${pendingOrdersCount} antri · ${overdueOrdersCount} terlambat`
          : `${pendingOrdersCount} order sedang antri`,
      icon: <Flame className="w-9 h-9" />,
      cardClass: 'bg-red-700 hover:bg-red-800 text-white border-red-800',
      iconBgClass: 'bg-white/20 text-white',
    },
  ];

  const visibleCards = simpleMode
    ? mainCards.filter((c) => c.id === 'attendance' || c.id === 'prep' || c.id === 'stock')
    : mainCards;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Top Header Summary Block */}
      <section className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-sm sm:text-base font-medium text-slate-600">
              {dayDateLabel} · {shift.name} ({shift.range})
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 font-mono tabular-nums">
                {timeLabel}
              </h1>
              <span className="text-base sm:text-lg font-semibold text-emerald-700">{config.name}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 pr-2">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border border-slate-200"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-800 font-bold text-base flex items-center justify-center">
                  {user.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <p className="text-base font-bold text-slate-900 leading-tight">{user.name}</p>
                <p className="text-sm text-slate-500">{ROLE_LABELS[user.role]}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Matikan suara alarm' : 'Nyalakan suara alarm'}
              className={`min-h-[46px] px-4 rounded-xl border font-semibold text-sm inline-flex items-center gap-2 transition whitespace-nowrap ${
                soundEnabled
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              <span>{soundEnabled ? 'Suara Aktif' : 'Suara Mati'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleSimpleMode}
              className={`min-h-[46px] px-4 rounded-xl border font-semibold text-sm inline-flex items-center gap-2 transition whitespace-nowrap ${
                simpleMode
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-5 h-5" />
              <span>{simpleMode ? 'Mode Lengkap' : 'Mode Sederhana'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Big 3 Status Numbers */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5" aria-label="Ringkasan Cepat">
        <button
          type="button"
          onClick={() => onNavigate('kds')}
          className="text-left bg-white hover:bg-red-50/40 rounded-3xl border border-slate-200 p-4 sm:p-5 transition flex items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm sm:text-base font-semibold text-slate-600">Order antri</p>
            <p className="mt-0.5 text-4xl font-extrabold text-red-700 tabular-nums">
              {pendingOrdersCount}
            </p>
            {overdueOrdersCount > 0 && (
              <p className="mt-0.5 text-sm font-bold text-red-700">
                {overdueOrdersCount} lewat 15 menit
              </p>
            )}
          </div>
          <Flame className="w-9 h-9 text-red-600 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('stock')}
          className="text-left bg-white hover:bg-amber-50/40 rounded-3xl border border-slate-200 p-4 sm:p-5 transition flex items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm sm:text-base font-semibold text-slate-600">Stok mau habis</p>
            <p className="mt-0.5 text-4xl font-extrabold text-amber-700 tabular-nums">
              {lowStockCount}
            </p>
            <p className="mt-0.5 text-sm text-slate-500">Perlu segera belanja</p>
          </div>
          <Package className="w-9 h-9 text-amber-600 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('stock')}
          className="text-left bg-white hover:bg-red-50/40 rounded-3xl border border-slate-200 p-4 sm:p-5 transition flex items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm sm:text-base font-semibold text-slate-600">Stok mau expired</p>
            <p className="mt-0.5 text-4xl font-extrabold text-red-700 tabular-nums">
              {expiringCount}
            </p>
            <p className="mt-0.5 text-sm text-slate-500">Batas H-2 dari hari ini</p>
          </div>
          <Clock className="w-9 h-9 text-red-600 shrink-0" />
        </button>
      </section>

      {/* Main 5 Large Kitchen Buttons (1 col mobile, 3 col laptop) */}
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
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${card.iconBgClass}`}>
                  {card.icon}
                </div>
                <span className="text-sm font-semibold text-white/90 text-right">
                  Buka →
                </span>
              </div>
              <div className="mt-4">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">{card.title}</h2>
                <p className="mt-0.5 text-sm sm:text-base text-white/90">{card.subtitle}</p>
                <p className="mt-1.5 text-sm font-semibold text-white/95 tabular-nums">
                  {card.stat}
                </p>
              </div>
            </button>
          ))}

          {!simpleMode && (
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-left rounded-3xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 p-5 min-h-[152px] flex flex-col justify-between transition active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-8 h-8" />
                </div>
                <span className="text-sm font-semibold text-slate-500">Buka →</span>
              </div>
              <div className="mt-4">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">LAPORAN OWNER</h2>
                <p className="mt-0.5 text-sm sm:text-base text-slate-600">
                  Total order, pengeluaran harian & rekap mingguan
                </p>
                <p className="mt-1.5 text-sm font-semibold text-emerald-700">Siap dibagikan ke WA</p>
              </div>
            </button>
          )}
        </div>
      </section>

      {/* Secondary Quick Actions */}
      <section className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
        <a
          href={waHeadChefHref}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[52px] px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base inline-flex items-center justify-center gap-2 transition"
        >
          <MessageCircle className="w-5 h-5" />
          <span>Hubungi Head Chef (WA)</span>
        </a>
        {!simpleMode && (
          <button
            type="button"
            onClick={() => onNavigate('waste')}
            className="min-h-[52px] px-5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-base inline-flex items-center justify-center gap-2 transition"
          >
            <Trash2 className="w-5 h-5 text-red-600" />
            <span>Catat Food Waste</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onNavigate('guide')}
          className="min-h-[52px] px-5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-base inline-flex items-center justify-center gap-2 transition"
        >
          <HelpCircle className="w-5 h-5 text-blue-600" />
          <span>Cara Pakai (3 Langkah)</span>
        </button>
        <div className="lg:hidden">
          <PWAInstallButton compact />
        </div>
      </section>
    </div>
  );
};
