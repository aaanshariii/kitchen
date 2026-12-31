import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingCart,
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
import { addDaysStr, getTodayStr } from '../data/seedData';

interface StockViewProps {
  user: StaffProfile;
  items: StockItem[];
  headChefPhone: string;
  onAddItem: (item: StockItem) => void;
  onAdjustQty: (id: string, delta: number) => void;
}

export const StockView: React.FC<StockViewProps> = ({
  user,
  items,
  headChefPhone,
  onAddItem,
  onAdjustQty,
}) => {
  const today = getTodayStr();
  const [search, setSearch] = useState('');
  const [storageFilter, setStorageFilter] = useState<'Semua' | StorageLocation>('Semua');
  const [sortBy, setSortBy] = useState<'status' | 'name' | 'expiry'>('status');
  const [showAdd, setShowAdd] = useState(false);
  const [showShopping, setShowShopping] = useState(false);
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState('');
  const [qty, setQty] = useState('5');
  const [minQty, setMinQty] = useState('2');
  const [unit, setUnit] = useState<StockUnit>('Kg');
  const [expiryDate, setExpiryDate] = useState(addDaysStr(today, 7));
  const [storage, setStorage] = useState<StorageLocation>('Chiller');
  const [unitCost, setUnitCost] = useState('25000');

  const canEdit = user.role === 'head_chef' || user.role === 'owner' || user.role === 'cook';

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
  const waHref = `https://wa.me/${headChefPhone.replace(/\D/g, '')}?text=${encodeURIComponent(shoppingText)}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddItem({
      id: `st-${Date.now()}`,
      name: name.trim(),
      quantity: Math.max(0, parseFloat(qty) || 0),
      minQuantity: Math.max(0, parseFloat(minQty) || 0),
      unit,
      expiryDate,
      storage,
      unitCost: Math.max(0, parseInt(unitCost, 10) || 0),
      updatedAt: today,
    });
    setName('');
    setQty('5');
    setShowAdd(false);
  };

  const statusTextClass = (status: ReturnType<typeof getStockStatus>) => {
    if (status === 'habis' || status === 'expired' || status === 'mau_expired') {
      return 'text-red-700 font-bold';
    }
    if (status === 'menipis') return 'text-amber-700 font-bold';
    return 'text-emerald-700 font-bold';
  };

  const rowBgClass = (status: ReturnType<typeof getStockStatus>) => {
    if (status === 'habis' || status === 'expired') return 'bg-red-50/70';
    if (status === 'mau_expired') return 'bg-red-50/40';
    if (status === 'menipis') return 'bg-amber-50/60';
    return '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Stok Dapur & Expired</h1>
          <p className="text-base text-slate-600 mt-1">
            Otomatis berkurang saat order diterima · Peringatan H-2 sebelum expired
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setCopied(false);
              setShowShopping(true);
            }}
            className="min-h-[50px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-base inline-flex items-center gap-2 transition"
          >
            <ShoppingCart className="w-5 h-5" />
            <span>BUAT LIST BELANJA</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="min-h-[50px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-base inline-flex items-center gap-2 transition"
            >
              <Plus className="w-5 h-5" />
              <span>Tambah Bahan</span>
            </button>
          )}
        </div>
      </div>

      {/* Big Search + Filter Controls */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="relative">
          <Search className="w-6 h-6 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Cari bahan dapur"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama bahan (contoh: Ayam, Beras, Telur)..."
            className="w-full min-h-[54px] pl-12 pr-4 rounded-2xl border border-slate-300 text-base sm:text-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl">
            {(['Semua', 'Freezer', 'Chiller', 'Dry Store'] as const).map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setStorageFilter(loc)}
                className={`min-h-[40px] px-3.5 rounded-lg text-sm font-bold transition whitespace-nowrap ${
                  storageFilter === loc
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {loc}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="sort-stock" className="text-sm font-semibold text-slate-600">
              Urutkan:
            </label>
            <select
              id="sort-stock"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'status' | 'name' | 'expiry')}
              className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm font-semibold bg-white"
            >
              <option value="status">Prioritas Peringatan</option>
              <option value="name">Nama A-Z</option>
              <option value="expiry">Tanggal Expired</option>
            </select>
          </div>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-white rounded-3xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-sm text-slate-600">
                <th className="py-3.5 px-5 font-bold">Nama Bahan</th>
                <th className="py-3.5 px-4 font-bold">Simpan</th>
                <th className="py-3.5 px-4 font-bold text-right">Sisa Stok</th>
                <th className="py-3.5 px-4 font-bold">Expired</th>
                <th className="py-3.5 px-4 font-bold">Status</th>
                <th className="py-3.5 px-5 font-bold text-right">Ubah Cepat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-base">
              {filtered.map((item) => {
                const st = getStockStatus(item, today);
                const daysLeft = getDaysUntilExpiry(item.expiryDate, today);
                return (
                  <tr key={item.id} className={rowBgClass(st)}>
                    <td className="py-4 px-5">
                      <p className="font-bold text-slate-900">{item.name}</p>
                      <p className="text-sm text-slate-500 tabular-nums">
                        Min {item.minQuantity} {item.unit} · {formatRupiah(item.unitCost)}/{item.unit}
                      </p>
                    </td>
                    <td className="py-4 px-4 text-slate-700">{item.storage}</td>
                    <td className="py-4 px-4 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-4 px-4 tabular-nums">
                      <p className="text-slate-800">{item.expiryDate}</p>
                      <p className="text-xs text-slate-500">
                        {daysLeft < 0 ? `Lewat ${Math.abs(daysLeft)} hari` : `${daysLeft} hari lagi`}
                      </p>
                    </td>
                    <td className="py-4 px-4">
                      <span className={`inline-flex items-center gap-1.5 ${statusTextClass(st)}`}>
                        {(st === 'habis' || st === 'expired' || st === 'mau_expired' || st === 'menipis') && (
                          <AlertTriangle className="w-4 h-4" />
                        )}
                        {getStockStatusLabel(st)}
                      </span>
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          aria-label={`Kurangi ${item.name}`}
                          onClick={() => onAdjustQty(item.id, -1)}
                          className="w-11 h-11 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center"
                        >
                          <Minus className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Tambah ${item.name}`}
                          onClick={() => onAdjustQty(item.id, 1)}
                          className="w-11 h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center"
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Tidak ada bahan yang cocok dengan pencarian Anda.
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
          return (
            <div
              key={item.id}
              className={`rounded-3xl border border-slate-200 p-5 bg-white ${rowBgClass(st)}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">{item.name}</h3>
                  <p className="text-sm text-slate-600 mt-0.5">
                    {item.storage} · Exp {item.expiryDate}
                  </p>
                </div>
                <span className={`text-sm ${statusTextClass(st)}`}>
                  {getStockStatusLabel(st)}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">Sisa Stok</p>
                  <p className="text-3xl font-extrabold font-mono text-slate-900 tabular-nums">
                    {item.quantity} <span className="text-lg font-semibold">{item.unit}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Kurangi ${item.name}`}
                    onClick={() => onAdjustQty(item.id, -1)}
                    className="w-12 h-12 rounded-2xl border border-slate-300 bg-white flex items-center justify-center"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Tambah ${item.name}`}
                    onClick={() => onAdjustQty(item.id, 1)}
                    className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Stock Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-extrabold text-slate-900">Tambah Bahan Baku</h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowAdd(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="st-name" className="block text-sm font-bold text-slate-700 mb-1">
                  Nama Bahan
                </label>
                <input
                  id="st-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Minyak Goreng"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="st-qty" className="block text-sm font-bold text-slate-700 mb-1">
                    Jumlah Awal
                  </label>
                  <input
                    id="st-qty"
                    type="number"
                    step="0.1"
                    min="0"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
                <div>
                  <label htmlFor="st-unit" className="block text-sm font-bold text-slate-700 mb-1">
                    Satuan
                  </label>
                  <select
                    id="st-unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as StockUnit)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base bg-white"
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
                  <label htmlFor="st-min" className="block text-sm font-bold text-slate-700 mb-1">
                    Batas Peringatan Menipis
                  </label>
                  <input
                    id="st-min"
                    type="number"
                    step="0.1"
                    min="0"
                    value={minQty}
                    onChange={(e) => setMinQty(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
                <div>
                  <label htmlFor="st-cost" className="block text-sm font-bold text-slate-700 mb-1">
                    Harga per Satuan (Rp)
                  </label>
                  <input
                    id="st-cost"
                    type="number"
                    min="0"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="st-exp" className="block text-sm font-bold text-slate-700 mb-1">
                    Tanggal Expired
                  </label>
                  <input
                    id="st-exp"
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
                <div>
                  <label htmlFor="st-loc" className="block text-sm font-bold text-slate-700 mb-1">
                    Lokasi Simpan
                  </label>
                  <select
                    id="st-loc"
                    value={storage}
                    onChange={(e) => setStorage(e.target.value as StorageLocation)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base bg-white"
                  >
                    <option value="Freezer">Freezer</option>
                    <option value="Chiller">Chiller</option>
                    <option value="Dry Store">Dry Store</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-slate-300 font-bold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold"
                >
                  Simpan Bahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Shopping List Modal */}
      {showShopping && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-extrabold text-slate-900">List Belanja Otomatis</h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowShopping(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <pre className="whitespace-pre-wrap rounded-2xl bg-slate-50 border border-slate-200 p-4 text-base text-slate-800 font-sans leading-relaxed">
              {shoppingText}
            </pre>
            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[52px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-base inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-5 h-5" />
                BAGIKAN KE WA
              </a>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(shoppingText);
                  setCopied(true);
                }}
                className="flex-1 min-h-[52px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-base inline-flex items-center justify-center gap-2"
              >
                <Copy className="w-5 h-5" />
                {copied ? 'Tersalin!' : 'COPY TEKS'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
