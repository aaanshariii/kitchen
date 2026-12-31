import React from 'react';
import {
  BarChart3,
  BookOpen,
  ChefHat,
  ClipboardCheck,
  Clock,
  Flame,
  HelpCircle,
  Home,
  LogOut,
  Package,
  Trash2,
} from 'lucide-react';
import type { ActiveTab, StaffProfile } from '../types/kitchen';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarNavProps {
  activeTab: ActiveTab;
  onSelect: (tab: ActiveTab) => void;
  user: StaffProfile;
  onLogout: () => void;
  pendingOrdersCount: number;
  lowStockCount: number;
  simpleMode: boolean;
}

const ROLE_LABELS: Record<StaffProfile['role'], string> = {
  head_chef: 'Head Chef',
  cook: 'Cook / Commis',
  helper: 'Helper / Steward',
  owner: 'Owner / Manager',
};

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  onSelect,
  user,
  onLogout,
  pendingOrdersCount,
  lowStockCount,
  simpleMode,
}) => {
  const allItems: { id: ActiveTab; label: string; icon: React.ReactNode; badge?: number; badgeColor?: string }[] = [
    { id: 'dashboard', label: 'Beranda', icon: <Home className="w-5 h-5" /> },
    { id: 'attendance', label: 'Absen Shift', icon: <Clock className="w-5 h-5" /> },
    { id: 'prep', label: 'Prep List', icon: <ClipboardCheck className="w-5 h-5" /> },
    { id: 'stock', label: 'Stok Dapur', icon: <Package className="w-5 h-5" />, badge: lowStockCount, badgeColor: 'bg-amber-600' },
    { id: 'kds', label: 'Order Masuk', icon: <Flame className="w-5 h-5" />, badge: pendingOrdersCount, badgeColor: 'bg-red-600' },
    { id: 'recipes', label: 'Resep SOP', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'waste', label: 'Food Waste', icon: <Trash2 className="w-5 h-5" /> },
    { id: 'reports', label: 'Laporan Owner', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'guide', label: 'Cara Pakai', icon: <HelpCircle className="w-5 h-5" /> },
  ];

  const items = simpleMode
    ? allItems.filter((i) => ['dashboard', 'attendance', 'prep', 'stock'].includes(i.id))
    : allItems;

  const mobileTabs = simpleMode
    ? items
    : [
        allItems[0], // Beranda
        allItems[1], // Absen
        allItems[4], // Order
        allItems[3], // Stok
        allItems[7], // Laporan
      ];

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-slate-200 z-30 no-print">
        <div className="px-6 py-5 border-b border-slate-200 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <ChefHat className="w-6 h-6" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
            Kitchen Helper
          </span>
        </div>

        <nav aria-label="Menu Utama" className="flex-1 overflow-y-auto p-3 space-y-1">
          {items.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`w-full min-h-[48px] px-4 rounded-xl flex items-center justify-between gap-2 text-base font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`min-w-[26px] h-6 px-2 rounded-full text-xs font-bold flex items-center justify-center tabular-nums ${
                      active ? 'bg-white text-emerald-800' : `${item.badgeColor} text-white`
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <PWAInstallButton />
          <div className="flex items-center gap-3">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center shrink-0">
                {user.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900 truncate">{user.name}</p>
              <p className="text-xs text-slate-500 truncate">{ROLE_LABELS[user.role]}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Nav (compact <= 68px for 15% sticky cap) */}
      <nav
        aria-label="Navigasi Bawah"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 no-print pb-safe"
      >
        <div
          className={`grid items-center h-16 ${
            mobileTabs.length === 4 ? 'grid-cols-4' : 'grid-cols-5'
          }`}
        >
          {mobileTabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelect(tab.id)}
                className={`relative flex flex-col items-center justify-center h-full min-w-[44px] transition ${
                  active ? 'text-emerald-700 font-bold' : 'text-slate-500 font-medium'
                }`}
              >
                <span className="relative">
                  {tab.icon}
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center tabular-nums ${tab.badgeColor}`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </span>
                <span className="text-[11px] leading-tight mt-1 whitespace-nowrap truncate max-w-[72px]">
                  {tab.label.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
