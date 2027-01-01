import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Copy,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import type {
  StaffProfile,
  StockItem,
  StockUnit,
  StorageLocation,
} from '../types/kitchen';
import {
  buildShoppingListText,
  formatRupiah,
  getDaysUntilExpiry,
  getStockStatus,
  getStockStatusLabel,
} from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';
import { addDaysStr, getTodayStr } from '../data/seedData';
import { copyTextSafe } from '../utils/clipboard';

interface StockViewProps {
  user: StaffProfile;
  items: StockItem[];
  storageCategories?: string[];
  headChefPhone: string;
  onAddItem: (item: StockItem) => void;
  onUpdateItem: (item: StockItem) => void;
  onDeleteItem: (id: string) => void;
  onBulkDeleteItems?: (ids: string[]) => void;
  onBulkAdjustQty?: (ids: string[], delta: number) => void;
  onAdjustQty: (id: string, delta: number) => void;
  onOpenUnitShopping?: (initialTab?: 'converter' | 'shopping') => void;
  onOpenWaShare: (message: string, defaultPhone?: string, title?: string) => void;
}

const DEFAULT_STORAGE = ['Freezer', 'Chiller', 'Dry Store'];

export const StockView: React.FC<StockViewProps> = ({
  user,
  items,
  storageCategories = DEFAULT_STORAGE,
  headChefPhone,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onBulkDeleteItems,
  onBulkAdjustQty,
  onAdjustQty,
  onOpenUnitShopping,
  onOpenWaShare,
}) => {
  const storageOptions = useMemo(
    () => Array.from(new Set([...storageCategories, ...items.map((i) => i.storage)])),
    [storageCategories, items]
  );
  const today = getTodayStr();
  const [search, setSearch] = useState('');
  const [storageFilter, setStorageFilter] = useState<'Semua' | StorageLocation>('Semua');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [sortBy, setSortBy] = useState<'status' | 'name' | 'expiry'>('status');
  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showShopping, setShowShopping] = useState(false);
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState('');
  const [qty, setQty] = useState('5');
  const [minQty, setMinQty] = useState('2');
  const [unit, setUnit] = useState<StockUnit>('Kg');
  const [expiryDate, setExpiryDate] = useState(addDaysStr(today, 7));
  const [storage, setStorage] = useState<StorageLocation>('Chiller');
  const [unitCost, setUnitCost] = useState('25000');

  const canManage = canManageKitchen(user.role);
  const canAdd = canManage || user.role === 'cook';

  useEffect(() => {
    if (!showEditor && !showShopping) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowEditor(false);
        setShowShopping(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showEditor, showShopping]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (storageFilter !== 'Semua' && item.storage !== storageFilter) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });

    const rank = { habis: 0, expired: 1, mau_expired: 2, menipis: 3, aman: 4 };
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'expiry') return a.expiryDate.localeCompare(b.expiryDate);
      return rank[getStockStatus(a, today)] - rank[getStockStatus(b, today)];
    });
  }, [items, search, storageFilter, sortBy, today]);

  const shoppingText = useMemo(() => buildShoppingListText(items, today), [items, today]);

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setQty('5');
    setMinQty('2');
    setUnit('Kg');
    setExpiryDate(addDaysStr(today, 7));
    setStorage(storageCategories[0] || 'Chiller');
    setUnitCost('25000');
    setShowEditor(true);
  };

  const openEditModal = (item: StockItem) => {
    setEditingId(item.id);
    setName(item.name);
    setQty(String(item.quantity));
    setMinQty(String(item.minQuantity));
    setUnit(item.unit);
    setExpiryDate(item.expiryDate);
    setStorage(item.storage);
    setUnitCost(String(item.unitCost));
    setShowEditor(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload: StockItem = {
      id: editingId || `st-${Date.now()}`,
      name: name.trim(),
      quantity: Math.max(0, parseFloat(qty) || 0),
      minQuantity: Math.max(0, parseFloat(minQty) || 0),
      unit,
      expiryDate,
      storage,
      unitCost: Math.max(0, parseInt(unitCost, 10) || 0),
      updatedAt: today,
    };
    if (editingId) {
      onUpdateItem(payload);
    } else {
      onAddItem(payload);
    }
    setShowEditor(false);
  };

  const statusTextClass = (status: ReturnType<typeof getStockStatus>) => {
    if (status === 'habis' || status === 'expired' || status === 'mau_expired') {
      return 'text-[#be123c] dark:text-[#fda4af] font-bold';
    }
    if (status === 'menipis') return 'text-[#c2410c] dark:text-[#fdba74] font-bold';
    return 'text-[#059669] dark:text-[#6ee7b7] font-bold';
  };

  const rowBgClass = (status: ReturnType<typeof getStockStatus>) => {
    if (status === 'habis' || status === 'expired') {
      return 'bg-[#ffe9f0]/75 dark:bg-[#3a1626]/70';
    }
    if (status === 'mau_expired') {
      return 'bg-[#fff0f4]/60 dark:bg-[#301321]/60';
    }
    if (status === 'menipis') {
      return 'bg-[#fff2e6]/70 dark:bg-[#361e14]/65';
    }
    return '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight">
            Stok Dapur & Expired
          </h1>
          <p className="text-base text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Stok auto kepotong pas order masuk · Warning muncul H-2 sebelum basi
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onOpenUnitShopping && (
            <button
              type="button"
              onClick={() => onOpenUnitShopping('shopping')}
              className="min-h-[48px] px-4 rounded-2xl bg-white/90 dark:bg-[#221b38] border border-[#e3dbf5] dark:border-[#342a54] hover:border-[#7c3aed]/50 font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff] inline-flex items-center gap-2 transition whitespace-nowrap"
            >
              <Calculator className="w-5 h-5 text-[#5b2eff] dark:text-[#c4b5fd]" />
              <span>Konverter &amp; Belanja</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setCopied(false);
              setShowShopping(true);
            }}
            className="min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-[#ea580c] to-[#f97316] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center gap-2 transition shadow-md shadow-[#f97316]/20"
          >
            <ShoppingCart className="w-5 h-5" />
            <span>Bikin List Belanja</span>
          </button>
          {canAdd && (
            <button
              type="button"
              onClick={openAddModal}
              className="min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center gap-2 transition shadow-md shadow-[#7c3aed]/20"
            >
              <Plus className="w-5 h-5" />
              <span>Tambah Bahan</span>
            </button>
          )}
        </div>
      </div>

      {/* Big Search + Filter Controls */}
      <div className="y2k-card p-4 sm:p-5 space-y-4">
        <div className="relative">
          <Search className="w-5 h-5 text-[#7d709e] dark:text-[#9f93be] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Cari bahan dapur"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari bahan dapur (contoh: Ayam, Beras, Telur)..."
            className="w-full min-h-[52px] pl-12 pr-4 rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] placeholder:text-[#8c80aa] text-base focus:outline-none focus:ring-2 focus:ring-[#7c3aed]"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 bg-[#f2ecff] dark:bg-[#221b38] p-1 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54]">
            {(['Semua', ...storageOptions] as const).map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setStorageFilter(loc)}
                className={`min-h-[40px] px-3.5 rounded-xl text-sm font-bold transition whitespace-nowrap ${
                  storageFilter === loc
                    ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                    : 'text-[#5e527a] dark:text-[#b9afd4] hover:text-[#1f1735] dark:hover:text-[#f5f2ff]'
                }`}
              >
                {loc}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label
              htmlFor="sort-stock"
              className="text-sm font-semibold text-[#5e527a] dark:text-[#b9afd4]"
            >
              Urutkan:
            </label>
            <select
              id="sort-stock"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'status' | 'name' | 'expiry')}
              className="min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] px-3 text-sm font-semibold bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff]"
            >
              <option value="status">Prioritas Warning</option>
              <option value="name">Nama A-Z</option>
              <option value="expiry">Tanggal Expired</option>
            </select>
          </div>
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <div className="y2k-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 border-[#5b2eff]/50 bg-[#eee4ff]/70 dark:bg-[#2a1d4a]/80">
          <p className="text-sm font-bold text-[#1f1735] dark:text-[#f5f2ff]">
            {selectedIds.length} bahan dipilih
          </p>
          <div className="flex flex-wrap gap-2">
            {onBulkAdjustQty && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onBulkAdjustQty(selectedIds, 1);
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-[#059669] text-white text-xs font-bold"
                >
                  Restock +1
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBulkAdjustQty(selectedIds, 5);
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-[#047857] text-white text-xs font-bold"
                >
                  Restock +5
                </button>
              </>
            )}
            {canManage && onBulkDeleteItems && (
              confirmBulkDelete ? (
                <button
                  type="button"
                  onClick={() => {
                    onBulkDeleteItems(selectedIds);
                    setSelectedIds([]);
                    setConfirmBulkDelete(false);
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-[#e11d48] text-white text-xs font-bold"
                >
                  Yakin Hapus {selectedIds.length}?
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmBulkDelete(true)}
                  className="min-h-[38px] px-3 rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] text-xs font-bold"
                >
                  Hapus Terpilih
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                setConfirmBulkDelete(false);
              }}
              className="min-h-[38px] px-3 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] text-xs font-bold"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Desktop Table */}
      <div className="hidden md:block y2k-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e5def5] dark:border-[#2e254c] bg-gradient-to-r from-[#def0ff]/70 to-[#eee4ff]/70 dark:from-[#162b47]/60 dark:to-[#2b1d4a]/60 text-xs uppercase tracking-wide text-[#473b66] dark:text-[#c9bfe2]">
                <th className="py-3.5 pl-4 pr-2 w-10">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua bahan"
                    checked={filtered.length > 0 && filtered.every((f) => selectedIds.includes(f.id))}
                    onChange={(e) => {
                      if (e.target.checked) setSelectedIds(filtered.map((f) => f.id));
                      else setSelectedIds([]);
                      setConfirmBulkDelete(false);
                    }}
                    className="w-4 h-4 accent-[#5b2eff]"
                  />
                </th>
                <th className="py-3.5 px-4 font-bold">Nama Bahan</th>
                <th className="py-3.5 px-4 font-bold">Simpan</th>
                <th className="py-3.5 px-4 font-bold text-right">Sisa Stok</th>
                <th className="py-3.5 px-4 font-bold">Expired</th>
                <th className="py-3.5 px-4 font-bold">Status</th>
                <th className="py-3.5 px-5 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2ecff] dark:divide-[#261f40] text-sm sm:text-base">
              {filtered.map((item) => {
                const st = getStockStatus(item, today);
                const daysLeft = getDaysUntilExpiry(item.expiryDate, today);
                const isConfirming = confirmDeleteId === item.id;
                const isChecked = selectedIds.includes(item.id);
                return (
                  <tr key={item.id} className={rowBgClass(st)}>
                    <td className="py-4 pl-4 pr-2">
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${item.name}`}
                        checked={isChecked}
                        onChange={(e) => {
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? [...prev, item.id]
                              : prev.filter((id) => id !== item.id)
                          );
                          setConfirmBulkDelete(false);
                        }}
                        className="w-4 h-4 accent-[#5b2eff]"
                      />
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-bold text-[#1f1735] dark:text-[#f5f2ff]">{item.name}</p>
                      <p className="text-xs sm:text-sm text-[#6b5f87] dark:text-[#9f93be] tabular-nums">
                        Min {item.minQuantity} {item.unit} · {formatRupiah(item.unitCost)}/
                        {item.unit}
                      </p>
                    </td>
                    <td className="py-4 px-4 text-[#473b66] dark:text-[#c9bfe2]">{item.storage}</td>
                    <td className="py-4 px-4 text-right font-mono font-bold text-[#1f1735] dark:text-[#f5f2ff] tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-4 px-4 tabular-nums">
                      <p className="text-[#1f1735] dark:text-[#f5f2ff]">{item.expiryDate}</p>
                      <p className="text-xs text-[#6b5f87] dark:text-[#9f93be]">
                        {daysLeft < 0 ? `Lewat ${Math.abs(daysLeft)} hari` : `${daysLeft} hari lagi`}
                      </p>
                    </td>
                    <td className="py-4 px-4">
                      <span className={`inline-flex items-center gap-1.5 ${statusTextClass(st)}`}>
                        {(st === 'habis' ||
                          st === 'expired' ||
                          st === 'mau_expired' ||
                          st === 'menipis') && <AlertTriangle className="w-4 h-4 shrink-0" />}
                        {getStockStatusLabel(st)}
                      </span>
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          aria-label={`Kurangi ${item.name}`}
                          onClick={() => onAdjustQty(item.id, -1)}
                          className="w-10 h-10 rounded-xl border border-[#dfd7f2] dark:border-[#3a2f5c] bg-white dark:bg-[#221b38] hover:border-[#7c3aed]/50 text-[#1f1735] dark:text-[#f5f2ff] flex items-center justify-center transition"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Tambah ${item.name}`}
                          onClick={() => onAdjustQty(item.id, 1)}
                          className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#059669] to-[#10b981] hover:brightness-105 text-white flex items-center justify-center transition"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              aria-label={`Edit ${item.name}`}
                              onClick={() => openEditModal(item)}
                              className="w-10 h-10 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] flex items-center justify-center"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {isConfirming ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteItem(item.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="min-h-[38px] px-2.5 rounded-xl bg-[#be123c] text-white text-xs font-bold whitespace-nowrap"
                                >
                                  Hapus!
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="min-h-[38px] px-2 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#5e527a] dark:text-[#b9afd4]"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Hapus ${item.name}`}
                                onClick={() => setConfirmDeleteId(item.id)}
                                className="w-10 h-10 rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-[#6b5f87] dark:text-[#9f93be]"
                  >
                    Nggak ketemu bahan yang cocok nih, coba kata kunci lain.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Large Cards */}
      <div className="md:hidden grid grid-cols-1 gap-3">
        {filtered.map((item) => {
          const st = getStockStatus(item, today);
          const isConfirming = confirmDeleteId === item.id;
          return (
            <div key={item.id} className={`y2k-card p-5 space-y-4 ${rowBgClass(st)}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                    {item.name}
                  </h3>
                  <p className="text-sm text-[#5e527a] dark:text-[#b9afd4] mt-0.5 tabular-nums">
                    {item.storage} · Exp {item.expiryDate}
                  </p>
                </div>
                <span className={`text-sm ${statusTextClass(st)}`}>{getStockStatusLabel(st)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#6b5f87] dark:text-[#9f93be]">Sisa Stok</p>
                  <p className="text-3xl font-extrabold font-mono text-[#1f1735] dark:text-[#f5f2ff] tabular-nums">
                    {item.quantity} <span className="text-lg font-semibold">{item.unit}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Kurangi ${item.name}`}
                    onClick={() => onAdjustQty(item.id, -1)}
                    className="w-12 h-12 rounded-2xl border border-[#dfd7f2] dark:border-[#3a2f5c] bg-white dark:bg-[#221b38] text-[#1f1735] dark:text-[#f5f2ff] flex items-center justify-center"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Tambah ${item.name}`}
                    onClick={() => onAdjustQty(item.id, 1)}
                    className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#059669] to-[#10b981] text-white flex items-center justify-center"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
              {canManage && (
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1f1735]/10 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteItem(item.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-[#be123c] text-white text-xs font-bold"
                      >
                        Yakin Hapus?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[40px] px-3 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#5e527a] dark:text-[#b9afd4]"
                      >
                        Batal
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add / Edit Stock Modal */}
      {showEditor && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowEditor(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                {editingId ? 'Edit Bahan Dapur' : 'Tambah Bahan Baru'}
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowEditor(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="st-name"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Nama Bahan
                </label>
                <input
                  id="st-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Minyak Goreng"
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="st-qty"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Jumlah Stok
                  </label>
                  <input
                    id="st-qty"
                    type="number"
                    step="0.1"
                    min="0"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="st-unit"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Satuan
                  </label>
                  <select
                    id="st-unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as StockUnit)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  >
                    <option value="Kg">Kg</option>
                    <option value="Gram">Gram</option>
                    <option value="Liter">Liter</option>
                    <option value="Ml">Ml</option>
                    <option value="Pcs">Pcs</option>
                    <option value="Ikat">Ikat</option>
                    <option value="Pack">Pack</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="st-min"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Batas Warning Menipis
                  </label>
                  <input
                    id="st-min"
                    type="number"
                    step="0.1"
                    min="0"
                    value={minQty}
                    onChange={(e) => setMinQty(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="st-cost"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Harga / Satuan (Rp)
                  </label>
                  <input
                    id="st-cost"
                    type="number"
                    min="0"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="st-exp"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Tanggal Expired
                  </label>
                  <input
                    id="st-exp"
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="st-loc"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Tempat Simpan
                  </label>
                  <select
                    id="st-loc"
                    value={storage}
                    onChange={(e) => setStorage(e.target.value as StorageLocation)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  >
                    {storageOptions.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold"
                >
                  {editingId ? 'Simpan Perubahan' : 'Simpan Bahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Shopping List Modal */}
      {showShopping && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowShopping(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                List Belanja Auto
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowShopping(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <pre className="whitespace-pre-wrap rounded-2xl bg-[#f7f4ff] dark:bg-[#140f24] border border-[#e3dbf5] dark:border-[#342a54] p-4 text-sm sm:text-base text-[#1f1735] dark:text-[#f5f2ff] font-sans leading-relaxed max-h-80 overflow-y-auto">
              {shoppingText}
            </pre>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowShopping(false);
                  onOpenWaShare(shoppingText, headChefPhone, 'Kirim List Belanja ke WhatsApp');
                }}
                className="flex-1 min-h-[52px] rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-5 h-5" />
                Kirim ke WA
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextSafe(shoppingText);
                  if (ok) {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2500);
                  }
                }}
                className="flex-1 min-h-[52px] rounded-2xl bg-[#1f1735] dark:bg-[#f5f2ff] hover:opacity-90 text-white dark:text-[#1f1735] font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2"
              >
                <Copy className="w-5 h-5" />
                {copied ? 'Udah Ke-copy!' : 'Copy Teks'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
