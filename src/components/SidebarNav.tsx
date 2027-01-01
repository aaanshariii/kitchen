import React from 'react';
import {
  BarChart3,
  BookOpen,
  ChefHat,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Flame,
  HelpCircle,
  Home,
  LogOut,
  Package,
  Settings,
  Trash2,
  Users,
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
  owner: 'Admin / Owner',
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
  const allItems: {
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeColor?: string;
  }[] = [
    { id: 'dashboard', label: 'Beranda', icon: <Home className="w-5 h-5" /> },
    { id: 'attendance', label: 'Absen Shift', icon: <Clock className="w-5 h-5" /> },
    { id: 'prep', label: 'Prep List', icon: <ClipboardCheck className="w-5 h-5" /> },
    { id: 'handover', label: 'Serah Terima', icon: <ClipboardList className="w-5 h-5" /> },
    {
      id: 'stock',
      label: 'Stok Dapur',
      icon: <Package className="w-5 h-5" />,
      badge: lowStockCount,
      badgeColor: 'bg-[#f59e0b]',
    },
    {
      id: 'kds',
      label: 'Order Masuk',
      icon: <Flame className="w-5 h-5" />,
      badge: pendingOrdersCount,
      badgeColor: 'bg-[#e11d48]',
    },
    { id: 'recipes', label: 'Resep & HPP', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'waste', label: 'Food Waste', icon: <Trash2 className="w-5 h-5" /> },
    { id: 'reports', label: 'Laporan Cuan', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'team', label: 'Tim & Shift', icon: <Users className="w-5 h-5" /> },
    { id: 'guide', label: 'Cara Pakai', icon: <HelpCircle className="w-5 h-5" /> },
    { id: 'settings', label: 'Pengaturan', icon: <Settings className="w-5 h-5" /> },
  ];

  const items = simpleMode
    ? allItems.filter((i) => ['dashboard', 'attendance', 'prep', 'handover', 'stock', 'settings'].includes(i.id))
    : allItems;

  const mobileTabs = simpleMode
    ? items.slice(0, 5)
    : [
        allItems[0], // Beranda
        allItems[1], // Absen
        allItems[5], // Order
        allItems[4], // Stok
        allItems[11], // Pengaturan
      ];

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white/85 dark:bg-[#151026]/90 backdrop-blur-md border-r border-[#eae5f5] dark:border-[#2b2246] z-30 no-print">
        <div className="px-6 py-5 border-b border-[#eae5f5] dark:border-[#2b2246] flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#5b2eff] to-[#8b5cf6] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#7c3aed]/25">
            <ChefHat className="w-6 h-6" />
          </div>
          <span className="font-display text-xl font-extrabold tracking-tight text-[#1f1735] dark:text-[#f5f2ff] whitespace-nowrap">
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
                className={`w-full min-h-[44px] px-4 rounded-2xl flex items-center justify-between gap-2 text-sm sm:text-[15px] font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm shadow-[#7c3aed]/20'
                    : 'text-[#4c3e6b] dark:text-[#c7bce0] hover:bg-[#f2edff] dark:hover:bg-[#231b3d] hover:text-[#1f1735] dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`min-w-[26px] h-6 px-2 rounded-full text-xs font-bold flex items-center justify-center tabular-nums ${
                      active ? 'bg-white text-[#5b2eff]' : `${item.badgeColor} text-white`
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#eae5f5] dark:border-[#2b2246] space-y-3">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => onSelect('settings')}
            className="w-full flex items-center gap-3 p-2 -m-1 rounded-2xl hover:bg-[#f2edff] dark:hover:bg-[#231b3d] text-left transition"
            title="Tap buat ganti peran (PIN) atau tema"
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-cover border border-[#e3dbf5] dark:border-[#342a54] shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#e2d4ff] to-[#cde7ff] dark:from-[#35235c] dark:to-[#1d3961] text-[#3d1c75] dark:text-[#dfd0ff] font-extrabold flex items-center justify-center shrink-0">
                {user.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#1f1735] dark:text-[#f5f2ff] truncate">
                {user.name}
              </p>
              <p className="text-xs text-[#5b2eff] dark:text-[#c4b5fd] font-semibold truncate">
                {ROLE_LABELS[user.role]} · Ganti
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[44px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] hover:bg-[#f2edff] dark:hover:bg-[#231b3d] text-[#3b3054] dark:text-[#d5cdee] font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar / Ganti Akun</span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Navigasi Bawah"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/92 dark:bg-[#151026]/95 backdrop-blur-md border-t border-[#eae5f5] dark:border-[#2b2246] no-print pb-safe"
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
                  active
                    ? 'text-[#5b2eff] dark:text-[#c4b5fd] font-bold'
                    : 'text-[#6c5f8a] dark:text-[#9c8fbe] font-medium'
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
