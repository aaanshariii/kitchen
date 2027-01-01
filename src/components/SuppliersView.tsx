import React, { useMemo, useState } from 'react';
import {
  Edit3,
  MessageCircle,
  Plus,
  ShoppingCart,
  Star,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type {
  PurchaseLog,
  StaffProfile,
  StockItem,
  StockUnit,
  Supplier,
} from '../types/kitchen';
import { getTodayStr } from '../data/seedData';
import {
  buildShoppingListText,
  formatRupiah,
  normalizeIndonesianPhone,
} from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';

interface SuppliersViewProps {
  user: StaffProfile;
  suppliers: Supplier[];
  purchaseLogs: PurchaseLog[];
  stockItems: StockItem[];
  onAddSupplier: (supplier: Omit<Supplier, 'id'>) => void;
  onUpdateSupplier: (supplier: Supplier) => void;
  onDeleteSupplier: (id: string) => void;
  onAddPurchase: (purchase: Omit<PurchaseLog, 'id'>, autoRestock: boolean, autoExpense: boolean) => void;
  onDeletePurchase: (id: string) => void;
  onOpenWaShare: (msg: string, defaultPhone?: string, title?: string) => void;
}

const STOCK_UNITS: StockUnit[] = ['Kg', 'Gram', 'Liter', 'Ml', 'Pcs', 'Ikat', 'Pack'];

export const SuppliersView: React.FC<SuppliersViewProps> = ({
  user,
  suppliers,
  purchaseLogs,
  stockItems,
  onAddSupplier,
  onUpdateSupplier,
  onDeleteSupplier,
  onAddPurchase,
  onDeletePurchase,
  onOpenWaShare,
}) => {
  const isManager = canManageKitchen(user.role);
  const [subTab, setSubTab] = useState<'suppliers' | 'history'>('suppliers');
  const [showFavOnly, setShowFavOnly] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Supplier form modal
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [editingSup, setEditingSup] = useState<Supplier | null>(null);
  const [supName, setSupName] = useState('');
  const [supCategory, setSupCategory] = useState('Sayur & Bumbu');
  const [supPhone, setSupPhone] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supNote, setSupNote] = useState('');
  const [supFavorite, setSupFavorite] = useState(true);

  // Purchase form modal
  const [purModalOpen, setPurModalOpen] = useState(false);
  const [purDate, setPurDate] = useState(getTodayStr());
  const [purSupplierId, setPurSupplierId] = useState(suppliers[0]?.id || '');
  const [purStockId, setPurStockId] = useState(stockItems[0]?.id || '');
  const [purItemName, setPurItemName] = useState('');
  const [purQty, setPurQty] = useState('1');
  const [purUnit, setPurUnit] = useState<StockUnit>('Kg');
  const [purCost, setPurCost] = useState('50000');
  const [purNote, setPurNote] = useState('');
  const [autoRestock, setAutoRestock] = useState(true);
  const [autoExpense, setAutoExpense] = useState(true);

  const visibleSuppliers = useMemo(() => {
    const list = showFavOnly ? suppliers.filter((s) => s.favorite) : suppliers;
    return [...list].sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0));
  }, [suppliers, showFavOnly]);

  const totalPurchaseSpend = useMemo(
    () => purchaseLogs.reduce((acc, p) => acc + p.totalCost, 0),
    [purchaseLogs]
  );

  const openAddSupplier = () => {
    setEditingSup(null);
    setSupName('');
    setSupCategory('Sayur & Bumbu');
    setSupPhone('');
    setSupAddress('');
    setSupNote('');
    setSupFavorite(true);
    setSupModalOpen(true);
  };

  const openEditSupplier = (sup: Supplier) => {
    setEditingSup(sup);
    setSupName(sup.name);
    setSupCategory(sup.category);
    setSupPhone(sup.phone);
    setSupAddress(sup.address || '');
    setSupNote(sup.note || '');
    setSupFavorite(Boolean(sup.favorite));
    setSupModalOpen(true);
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager || !supName.trim()) return;
    const normalized = normalizeIndonesianPhone(supPhone);
    if (editingSup) {
      onUpdateSupplier({
        ...editingSup,
        name: supName.trim(),
        category: supCategory.trim() || 'Umum',
        phone: normalized || supPhone.trim(),
        address: supAddress.trim() || undefined,
        note: supNote.trim() || undefined,
        favorite: supFavorite,
      });
    } else {
      onAddSupplier({
        name: supName.trim(),
        category: supCategory.trim() || 'Umum',
        phone: normalized || supPhone.trim(),
        address: supAddress.trim() || undefined,
        note: supNote.trim() || undefined,
        favorite: supFavorite,
      });
    }
    setSupModalOpen(false);
  };

  const openAddPurchase = (supplierId?: string) => {
    const matchedStock = stockItems[0];
    setPurDate(getTodayStr());
    setPurSupplierId(supplierId || suppliers[0]?.id || '');
    setPurStockId(matchedStock?.id || '');
    setPurItemName(matchedStock?.name || '');
    setPurUnit(matchedStock?.unit || 'Kg');
    setPurQty('2');
    setPurCost('100000');
    setPurNote('');
    setAutoRestock(true);
    setAutoExpense(true);
    setPurModalOpen(true);
  };

  const handleSavePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager) return;
    const supplier = suppliers.find((s) => s.id === purSupplierId);
    const stock = stockItems.find((s) => s.id === purStockId);
    const finalName = purItemName.trim() || stock?.name || 'Bahan Belanja';
    const qty = Math.max(0.01, parseFloat(purQty) || 1);
    const cost = Math.max(0, parseInt(purCost.replace(/\D/g, ''), 10) || 0);
    onAddPurchase(
      {
        date: purDate || getTodayStr(),
        supplierId: supplier?.id || 'manual',
        supplierName: supplier?.name || 'Supplier Umum',
        itemName: finalName,
        stockItemId: stock?.id,
        quantity: qty,
        unit: purUnit,
        totalCost: cost,
        note: purNote.trim() || undefined,
      },
      Boolean(stock && autoRestock),
      autoExpense
    );
    setPurModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight">
            Supplier &amp; Belanja
          </h1>
          <p className="text-sm text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Simpan supplier favorit, kirim list belanja via WA, dan catat restock otomatis ke stok &amp; laporan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openAddPurchase()}
            disabled={!isManager}
            className="min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-45"
          >
            <ShoppingCart className="w-4 h-4" />
            Catat Belanja
          </button>
          {isManager && (
            <button
              type="button"
              onClick={openAddSupplier}
              className="min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Tambah Supplier
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl p-1 bg-white/80 dark:bg-[#1a142d] border border-[#e3dbf5] dark:border-[#342a54]">
          <button
            type="button"
            onClick={() => setSubTab('suppliers')}
            className={`min-h-[40px] px-4 rounded-xl text-sm font-bold transition ${
              subTab === 'suppliers'
                ? 'bg-[#5b2eff] text-white'
                : 'text-[#4c3e6b] dark:text-[#c7bce0]'
            }`}
          >
            Daftar Supplier ({suppliers.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`min-h-[40px] px-4 rounded-xl text-sm font-bold transition ${
              subTab === 'history'
                ? 'bg-[#5b2eff] text-white'
                : 'text-[#4c3e6b] dark:text-[#c7bce0]'
            }`}
          >
            Riwayat Belanja ({purchaseLogs.length})
          </button>
        </div>

        {subTab === 'suppliers' ? (
          <button
            type="button"
            onClick={() => setShowFavOnly((v) => !v)}
            className={`min-h-[40px] px-3.5 rounded-2xl border text-xs font-bold inline-flex items-center gap-1.5 transition ${
              showFavOnly
                ? 'bg-[#fff2c6] dark:bg-[#3d2d0a] border-[#f4c95d] text-[#6b4700] dark:text-[#fde68a]'
                : 'bg-white dark:bg-[#1a142d] border-[#e3dbf5] dark:border-[#342a54] text-[#4c3e6b] dark:text-[#c7bce0]'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${showFavOnly ? 'fill-current' : ''}`} />
            Favorit Saja
          </button>
        ) : (
          <div className="text-sm font-bold text-[#1f1735] dark:text-[#f5f2ff] font-mono tabular-nums">
            Total Belanja: {formatRupiah(totalPurchaseSpend)}
          </div>
        )}
      </div>

      {/* Suppliers List */}
      {subTab === 'suppliers' ? (
        visibleSuppliers.length === 0 ? (
          <div className="y2k-card rounded-3xl p-10 text-center space-y-3">
            <Truck className="w-10 h-10 text-[#9c8fbe] mx-auto" />
            <p className="font-bold text-[#1f1735] dark:text-[#f5f2ff]">Belum ada supplier tersimpan</p>
            {isManager && (
              <button
                type="button"
                onClick={openAddSupplier}
                className="min-h-[44px] px-5 rounded-2xl bg-[#5b2eff] text-white text-sm font-bold inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Tambah Supplier Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleSuppliers.map((sup) => (
              <article key={sup.id} className="y2k-card rounded-3xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#5b2eff] dark:text-[#c4b5fd]">
                        {sup.category}
                      </p>
                      <h3 className="font-display text-lg font-extrabold text-[#1f1735] dark:text-[#f5f2ff] truncate">
                        {sup.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      aria-label={sup.favorite ? `Hapus favorit ${sup.name}` : `Favoritkan ${sup.name}`}
                      disabled={!isManager}
                      onClick={() => onUpdateSupplier({ ...sup, favorite: !sup.favorite })}
                      className={`p-2 rounded-xl transition ${
                        sup.favorite
                          ? 'text-[#d97706] bg-[#fff2c6] dark:bg-[#3d2d0a]'
                          : 'text-[#9c8fbe] hover:bg-[#f2edff] dark:hover:bg-[#231b3d]'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${sup.favorite ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <p className="font-mono text-xs font-bold text-[#059669] dark:text-[#6ee7b7]">
                    +{normalizeIndonesianPhone(sup.phone)}
                  </p>
                  {sup.address && (
                    <p className="text-xs text-[#5e527a] dark:text-[#b9afd4]">{sup.address}</p>
                  )}
                  {sup.note && (
                    <p className="text-xs text-[#6b5f87] dark:text-[#a89bc7] italic">{sup.note}</p>
                  )}
                </div>

                <div className="space-y-2 pt-3 border-t border-[#eae5f5] dark:border-[#2b2246]">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenWaShare(
                          buildShoppingListText(stockItems, getTodayStr()),
                          sup.phone,
                          `Order ke ${sup.name}`
                        )
                      }
                      className="min-h-[40px] rounded-xl bg-[#ddf8ee] dark:bg-[#0e352b] text-[#0b4a37] dark:text-[#c7f9e7] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Chat WA
                    </button>
                    <button
                      type="button"
                      disabled={!isManager}
                      onClick={() => openAddPurchase(sup.id)}
                      className="min-h-[40px] rounded-xl bg-[#eee4ff] dark:bg-[#2a1d4a] text-[#452291] dark:text-[#dfd0ff] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      Belanja
                    </button>
                  </div>

                  {isManager && (
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditSupplier(sup)}
                        className="text-xs font-bold text-[#4c3e6b] dark:text-[#c7bce0] inline-flex items-center gap-1 hover:underline"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      {confirmDeleteId === sup.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteSupplier(sup.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#e11d48] text-white text-xs font-bold"
                        >
                          Yakin Hapus?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(sup.id)}
                          className="text-xs font-bold text-[#be123c] dark:text-[#fda4af] inline-flex items-center gap-1 hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )
      ) : (
        /* Purchase History Table */
        <div className="y2k-card rounded-3xl overflow-hidden">
          {purchaseLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6b5f87] dark:text-[#a89bc7]">
              Belum ada riwayat belanja dicatat.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#f7f4ff] dark:bg-[#140f24] text-xs uppercase text-[#5e527a] dark:text-[#b9afd4]">
                  <tr>
                    <th className="py-3 px-4 font-bold">Tanggal</th>
                    <th className="py-3 px-4 font-bold">Supplier</th>
                    <th className="py-3 px-4 font-bold">Barang</th>
                    <th className="py-3 px-4 font-bold text-right">Qty</th>
                    <th className="py-3 px-4 font-bold text-right">Total</th>
                    <th className="py-3 px-4 font-bold">Sinkron</th>
                    {isManager && <th className="py-3 px-4 font-bold text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eae5f5] dark:divide-[#2b2246]">
                  {purchaseLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#faf8ff] dark:hover:bg-[#231b3d]/50">
                      <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        {log.date}
                      </td>
                      <td className="py-3 px-4 font-semibold">{log.supplierName}</td>
                      <td className="py-3 px-4">
                        <p className="font-bold">{log.itemName}</p>
                        {log.note && (
                          <p className="text-xs text-[#6b5f87] dark:text-[#a89bc7]">{log.note}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {log.quantity} {log.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap text-[#5b2eff] dark:text-[#c4b5fd]">
                        {formatRupiah(log.totalCost)}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5e527a] dark:text-[#b9afd4]">
                        {[
                          log.autoRestocked ? 'Stok+' : null,
                          log.autoExpensed ? 'Laporan+' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Manual'}
                      </td>
                      {isManager && (
                        <td className="py-3 px-4 text-right">
                          {confirmDeleteId === log.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeletePurchase(log.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#e11d48] text-white text-xs font-bold"
                            >
                              Hapus?
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Hapus transaksi ${log.itemName}`}
                              onClick={() => setConfirmDeleteId(log.id)}
                              className="p-2 rounded-lg text-[#be123c] dark:text-[#fda4af] hover:bg-[#ffe2ea] dark:hover:bg-[#401528]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Supplier Add/Edit Modal */}
      {supModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingSup ? 'Edit Supplier' : 'Tambah Supplier'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSupModalOpen(false);
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#140d26]/60 backdrop-blur-sm p-4"
        >
          <form
            onSubmit={handleSaveSupplier}
            className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold">
                {editingSup ? 'Edit Supplier' : 'Tambah Supplier'}
              </h2>
              <button
                type="button"
                aria-label="Tutup form supplier"
                onClick={() => setSupModalOpen(false)}
                className="p-2 rounded-xl hover:bg-[#f2edff] dark:hover:bg-[#231b3d]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label htmlFor="sup-name" className="block text-xs font-bold mb-1">Nama Supplier</label>
              <input
                id="sup-name"
                required
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder="Contoh: Toko Bahan Kue Jaya"
                className="w-full min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sup-cat" className="block text-xs font-bold mb-1">Kategori</label>
                <input
                  id="sup-cat"
                  value={supCategory}
                  onChange={(e) => setSupCategory(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sup-phone" className="block text-xs font-bold mb-1">No. WA (08xx)</label>
                <input
                  id="sup-phone"
                  required
                  type="tel"
                  value={supPhone}
                  onChange={(e) => setSupPhone(e.target.value)}
                  placeholder="0812-3456-7890"
                  className="w-full min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-3 text-sm font-mono"
                />
              </div>
            </div>
            <div>
              <label htmlFor="sup-addr" className="block text-xs font-bold mb-1">Alamat (Opsional)</label>
              <input
                id="sup-addr"
                value={supAddress}
                onChange={(e) => setSupAddress(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="sup-note" className="block text-xs font-bold mb-1">Catatan (Opsional)</label>
              <input
                id="sup-note"
                value={supNote}
                onChange={(e) => setSupNote(e.target.value)}
                placeholder="Min order, jadwal kirim, dll"
                className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-3 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={supFavorite}
                onChange={(e) => setSupFavorite(e.target.checked)}
                className="w-4 h-4 accent-[#d97706]"
              />
              Tandai sebagai supplier favorit
            </label>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSupModalOpen(false)}
                className="flex-1 min-h-[46px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[46px] rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold text-sm"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Purchase Log Modal */}
      {purModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Catat Transaksi Belanja"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPurModalOpen(false);
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#140d26]/60 backdrop-blur-sm p-4"
        >
          <form
            onSubmit={handleSavePurchase}
            className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold">Catat Belanja Masuk</h2>
              <button
                type="button"
                aria-label="Tutup form belanja"
                onClick={() => setPurModalOpen(false)}
                className="p-2 rounded-xl hover:bg-[#f2edff] dark:hover:bg-[#231b3d]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pur-date" className="block text-xs font-bold mb-1">Tanggal</label>
                <input
                  id="pur-date"
                  type="date"
                  value={purDate}
                  onChange={(e) => setPurDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-3 text-xs font-mono"
                />
              </div>
              <div>
                <label htmlFor="pur-sup" className="block text-xs font-bold mb-1">Supplier</label>
                <select
                  id="pur-sup"
                  value={purSupplierId}
                  onChange={(e) => setPurSupplierId(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-2.5 text-xs font-bold"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                  <option value="manual">Lainnya</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="pur-stock" className="block text-xs font-bold mb-1">Hubungkan ke Item Stok</label>
              <select
                id="pur-stock"
                value={purStockId}
                onChange={(e) => {
                  const id = e.target.value;
                  setPurStockId(id);
                  const found = stockItems.find((s) => s.id === id);
                  if (found) {
                    setPurItemName(found.name);
                    setPurUnit(found.unit);
                  }
                }}
                className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-2.5 text-sm"
              >
                <option value="">-- Barang di luar daftar stok --</option>
                {stockItems.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (sisa {s.quantity} {s.unit})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pur-name" className="block text-xs font-bold mb-1">Nama Barang</label>
              <input
                id="pur-name"
                required
                value={purItemName}
                onChange={(e) => setPurItemName(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="pur-qty" className="block text-xs font-bold mb-1">Qty</label>
                <input
                  id="pur-qty"
                  type="number"
                  step="0.1"
                  min="0.01"
                  required
                  value={purQty}
                  onChange={(e) => setPurQty(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-3 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="pur-unit" className="block text-xs font-bold mb-1">Satuan</label>
                <select
                  id="pur-unit"
                  value={purUnit}
                  onChange={(e) => setPurUnit(e.target.value as StockUnit)}
                  className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-2 text-sm"
                >
                  {STOCK_UNITS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="pur-cost" className="block text-xs font-bold mb-1">Total (Rp)</label>
                <input
                  id="pur-cost"
                  type="number"
                  min="0"
                  required
                  value={purCost}
                  onChange={(e) => setPurCost(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-3 text-sm font-mono tabular-nums"
                />
              </div>
            </div>
            <div className="space-y-2 rounded-2xl bg-[#faf8ff] dark:bg-[#140f24] p-3 border border-[#eae5f5] dark:border-[#2b2246]">
              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!purStockId}
                  checked={Boolean(purStockId && autoRestock)}
                  onChange={(e) => setAutoRestock(e.target.checked)}
                  className="w-4 h-4 accent-[#059669]"
                />
                Otomatis tambah kuantitas ke Stok Dapur
              </label>
              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoExpense}
                  onChange={(e) => setAutoExpense(e.target.checked)}
                  className="w-4 h-4 accent-[#5b2eff]"
                />
                Otomatis catat sebagai pengeluaran di Laporan Cuan
              </label>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPurModalOpen(false)}
                className="flex-1 min-h-[46px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[46px] rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] text-white font-bold text-sm"
              >
                Simpan Belanja
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
