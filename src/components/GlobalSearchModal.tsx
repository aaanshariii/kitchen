import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  Compass,
  Flame,
  Package,
  Search,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type {
  ActiveTab,
  KitchenOrder,
  PreOrder,
  PrepTask,
  Recipe,
  StaffMember,
  StockItem,
  Supplier,
  TableReservation,
} from '../types/kitchen';
import { type GlobalSearchResult, searchGlobalEntities } from '../utils/kitchenLogic';

interface GlobalSearchModalProps {
  open: boolean;
  recipes: Recipe[];
  stockItems: StockItem[];
  orders: KitchenOrder[];
  prepTasks: PrepTask[];
  staffMembers: StaffMember[];
  suppliers: Supplier[];
  reservations?: TableReservation[];
  preOrders?: PreOrder[];
  navItems: { id: ActiveTab; label: string }[];
  onSelectTab: (tab: ActiveTab) => void;
  onClose: () => void;
}

const GROUP_ICON: Record<GlobalSearchResult['group'], React.ReactNode> = {
  Navigasi: <Compass className="w-4 h-4" />,
  Menu: <UtensilsCrossed className="w-4 h-4" />,
  Stok: <Package className="w-4 h-4" />,
  Order: <Flame className="w-4 h-4" />,
  Reservasi: <CalendarClock className="w-4 h-4" />,
  'Pre-Order': <ClipboardList className="w-4 h-4" />,
  Prep: <ClipboardCheck className="w-4 h-4" />,
  Tim: <Users className="w-4 h-4" />,
  Supplier: <Truck className="w-4 h-4" />,
};

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  recipes,
  stockItems,
  orders,
  prepTasks,
  staffMembers,
  suppliers,
  reservations = [],
  preOrders = [],
  navItems,
  onSelectTab,
  onClose,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 30);
  }, [open]);

  const results = useMemo(
    () =>
      searchGlobalEntities(query, {
        recipes,
        stockItems,
        orders,
        prepTasks,
        staffMembers,
        suppliers,
        reservations,
        preOrders,
        navItems,
      }),
    [query, recipes, stockItems, orders, prepTasks, staffMembers, suppliers, reservations, preOrders, navItems]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        onSelectTab(results[activeIndex].tab);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIndex, onSelectTab, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian Cepat Global"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[80] flex items-start justify-center bg-[#140d26]/60 backdrop-blur-sm p-4 pt-16 sm:pt-24"
    >
      <div className="w-full max-w-xl bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#eae5f5] dark:border-[#2b2246]">
          <Search className="w-5 h-5 text-[#5b2eff] dark:text-[#c4b5fd] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari menu, stok, order, prep, kru, supplier, atau halaman..."
            className="flex-1 bg-transparent text-sm sm:text-base text-[#1f1735] dark:text-[#f5f2ff] placeholder:text-[#8c7fb0] focus:outline-none"
          />
          <button
            type="button"
            aria-label="Tutup pencarian"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] rounded-xl hover:bg-[#f2edff] dark:hover:bg-[#231b3d] text-[#4c3e6b] dark:text-[#c7bce0] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#6b5f87] dark:text-[#9f93be]">
              Nggak nemu hasil untuk &ldquo;{query}&rdquo;. Coba kata kunci lain!
            </div>
          ) : (
            results.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelectTab(item.tab);
                    onClose();
                  }}
                  className={`w-full px-3.5 py-3 rounded-2xl flex items-center justify-between gap-3 text-left transition ${
                    selected
                      ? 'bg-[#eee4ff] dark:bg-[#2a1d4a] text-[#1f1735] dark:text-white'
                      : 'text-[#3b3054] dark:text-[#d5cdee] hover:bg-[#f7f4ff] dark:hover:bg-[#231b3d]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#5b2eff] text-white'
                          : 'bg-[#f4f0ff] dark:bg-[#221b38] text-[#5b2eff] dark:text-[#c4b5fd]'
                      }`}
                    >
                      {GROUP_ICON[item.group]}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{item.title}</p>
                      <p className="text-xs text-[#6b5f87] dark:text-[#a89bc7] truncate">
                        {item.group} · {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 shrink-0 opacity-60" />
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[#eae5f5] dark:border-[#2b2246] bg-[#faf8ff] dark:bg-[#140f24] flex items-center justify-between text-[11px] text-[#6b5f87] dark:text-[#9f93be]">
          <span>↑↓ pilih · Enter buka · Esc tutup</span>
          <span className="font-mono font-bold">Ctrl+K</span>
        </div>
      </div>
    </div>
  );
};
