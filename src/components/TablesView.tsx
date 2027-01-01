import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  LayoutGrid,
  Pencil,
  Plus,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  DiningTable,
  KitchenOrder,
  StaffProfile,
  TableStatus,
} from '../types/kitchen';
import { formatRupiah, resolveTableLiveStatus } from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';
import { SplitBillModal } from './SplitBillModal';

interface TablesViewProps {
  user: StaffProfile;
  tables: DiningTable[];
  orders: KitchenOrder[];
  brandingName: string;
  onAddTable: (table: Omit<DiningTable, 'id'>) => void;
  onUpdateTable: (table: DiningTable) => void;
  onDeleteTable: (id: string) => void;
  onSetTableManualStatus: (id: string, status: DiningTable['manualStatus']) => void;
  onOpenPosForTable: (tableLabel: string) => void;
  onGoKds: () => void;
  onOpenWaShare: (message: string, title?: string) => void;
}

const STATUS_META: Record<
  TableStatus,
  { label: string; cardClass: string; badgeClass: string }
> = {
  kosong: {
    label: 'Kosong',
    cardClass:
      'bg-gradient-to-br from-[#ddf8ee] to-[#c4f0df] dark:from-[#0e352b] dark:to-[#134639] border-[#a9e8cf] dark:border-[#1f6b56] text-[#064e3b] dark:text-[#c7f9e7]',
    badgeClass: 'bg-white/80 dark:bg-black/25 text-[#065f46] dark:text-[#6ee7b7]',
  },
  terisi: {
    label: 'Terisi',
    cardClass:
      'bg-gradient-to-br from-[#def0ff] to-[#c6e1ff] dark:from-[#162b47] dark:to-[#1d395e] border-[#93c5fd] dark:border-[#2c5282] text-[#0f3766] dark:text-[#d2e9ff]',
    badgeClass: 'bg-white/80 dark:bg-black/25 text-[#1d4ed8] dark:text-[#93c5fd]',
  },
  menunggu_bayar: {
    label: 'Menunggu Bayar',
    cardClass:
      'bg-gradient-to-br from-[#ffe8dc] to-[#ffd4be] dark:from-[#3d2116] dark:to-[#4d2a1b] border-[#f9c2a6] dark:border-[#703d27] text-[#63250b] dark:text-[#ffe0cf]',
    badgeClass: 'bg-white/80 dark:bg-black/25 text-[#c2410c] dark:text-[#fdba74]',
  },
  siap_dibersihkan: {
    label: 'Siap Dibersihkan',
    cardClass:
      'bg-gradient-to-br from-[#eee4ff] to-[#dcc8ff] dark:from-[#2b1d4a] dark:to-[#392663] border-[#cfb5fb] dark:border-[#523987] text-[#3d1c75] dark:text-[#e6dcff]',
    badgeClass: 'bg-white/80 dark:bg-black/25 text-[#5b2eff] dark:text-[#c4b5fd]',
  },
};

export const TablesView: React.FC<TablesViewProps> = ({
  user,
  tables,
  orders,
  brandingName,
  onAddTable,
  onUpdateTable,
  onDeleteTable,
  onSetTableManualStatus,
  onOpenPosForTable,
  onGoKds,
  onOpenWaShare,
}) => {
  const canManage = canManageKitchen(user.role);
  const [statusFilter, setStatusFilter] = useState<'semua' | TableStatus>('semua');
  const [splitTarget, setSplitTarget] = useState<{
    tableLabel: string;
    orders: KitchenOrder[];
  } | null>(null);

  // Add / Edit modal
  const [showEditor, setShowEditor] = useState(false);
  const [editingTable, setEditingTable] = useState<DiningTable | null>(null);
  const [formLabel, setFormLabel] = useState('');
  const [formArea, setFormArea] = useState('Indoor');
  const [formCapacity, setFormCapacity] = useState('4');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!showEditor) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowEditor(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showEditor]);

  const liveTables = useMemo(
    () => tables.map((t) => resolveTableLiveStatus(t, orders)),
    [tables, orders]
  );

  const counts = useMemo(() => {
    const acc: Record<TableStatus, number> = {
      kosong: 0,
      terisi: 0,
      menunggu_bayar: 0,
      siap_dibersihkan: 0,
    };
    for (const info of liveTables) acc[info.status] += 1;
    return acc;
  }, [liveTables]);

  const visibleTables = useMemo(() => {
    if (statusFilter === 'semua') return liveTables;
    return liveTables.filter((info) => info.status === statusFilter);
  }, [liveTables, statusFilter]);

  const openAdd = () => {
    setEditingTable(null);
    setFormLabel(`Meja ${String(tables.length + 1).padStart(2, '0')}`);
    setFormArea('Indoor');
    setFormCapacity('4');
    setShowEditor(true);
  };

  const openEdit = (t: DiningTable) => {
    setEditingTable(t);
    setFormLabel(t.label);
    setFormArea(t.area || 'Indoor');
    setFormCapacity(String(t.capacity));
    setShowEditor(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const label = formLabel.trim();
    if (!label) return;
    const capacity = Math.max(1, Math.min(30, parseInt(formCapacity, 10) || 4));
    const area = formArea.trim() || 'Indoor';
    if (editingTable) {
      onUpdateTable({ ...editingTable, label, area, capacity });
    } else {
      onAddTable({ label, area, capacity, manualStatus: 'kosong' });
    }
    setShowEditor(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight flex items-center gap-3">
            <LayoutGrid className="w-8 h-8 text-[#5b2eff] dark:text-[#c4b5fd] shrink-0" />
            <span>Status Meja & Split Bill</span>
          </h1>
          <p className="text-sm sm:text-base text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Tap meja kosong buat langsung input order ke kasir, atau tap meja terisi buat split bill.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openAdd}
            className="min-h-[48px] px-5 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow-md shadow-[#7c3aed]/25 shrink-0"
          >
            <Plus className="w-5 h-5" />
            Tambah Meja
          </button>
        )}
      </div>

      {/* KPI Status Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {(
          [
            { key: 'kosong', label: 'Meja Kosong', tone: 'text-[#059669] dark:text-[#6ee7b7]' },
            { key: 'terisi', label: 'Lagi Terisi', tone: 'text-[#2563eb] dark:text-[#93c5fd]' },
            { key: 'menunggu_bayar', label: 'Menunggu Bayar', tone: 'text-[#c2410c] dark:text-[#fdba74]' },
            { key: 'siap_dibersihkan', label: 'Siap Dibersihkan', tone: 'text-[#5b2eff] dark:text-[#c4b5fd]' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setStatusFilter((cur) => (cur === item.key ? 'semua' : item.key))}
            className={`text-left y2k-card p-4 transition ${
              statusFilter === item.key ? 'ring-2 ring-[#5b2eff] dark:ring-[#a78bfa]' : ''
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-wide text-[#5e527a] dark:text-[#b9afd4]">
              {item.label}
            </p>
            <p className={`mt-1 font-mono text-3xl font-extrabold tabular-nums ${item.tone}`}>
              {counts[item.key]}
            </p>
          </button>
        ))}
      </section>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white/85 dark:bg-[#1a142d] p-1.5 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] w-fit max-w-full">
        {(
          [
            { id: 'semua', label: `Semua (${liveTables.length})` },
            { id: 'kosong', label: `Kosong (${counts.kosong})` },
            { id: 'terisi', label: `Terisi (${counts.terisi})` },
            { id: 'menunggu_bayar', label: `Menunggu Bayar (${counts.menunggu_bayar})` },
            { id: 'siap_dibersihkan', label: `Perlu Bersih (${counts.siap_dibersihkan})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`min-h-[40px] px-3.5 rounded-xl text-sm font-bold transition whitespace-nowrap ${
              statusFilter === tab.id
                ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                : 'text-[#5e527a] dark:text-[#b9afd4] hover:bg-[#f2ecff] dark:hover:bg-[#261f40]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tables Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {visibleTables.map((info) => {
          const { table, status, activeOrders, totalBill, guestNames } = info;
          const meta = STATUS_META[status];
          const isConfirming = confirmDeleteId === table.id;

          return (
            <article
              key={table.id}
              data-testid={`table-card-${table.id}`}
              className={`rounded-3xl border p-5 flex flex-col justify-between gap-4 transition ${meta.cardClass}`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold leading-tight">
                      {table.label}
                    </h2>
                    <p className="text-xs font-semibold opacity-80 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="whitespace-nowrap">{table.area || 'Indoor'}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5 tabular-nums whitespace-nowrap">
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        {table.capacity} kursi
                      </span>
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold whitespace-nowrap ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                </div>

                {activeOrders.length > 0 ? (
                  <div className="mt-4 pt-3 border-t border-black/10 dark:border-white/15 space-y-1.5">
                    <p className="text-xs font-bold opacity-85 truncate">
                      Tamu: {guestNames.join(', ') || 'Tamu'}
                    </p>
                    <p className="text-xs opacity-80 tabular-nums">
                      {activeOrders.length} order aktif ({activeOrders.map((o) => o.orderCode).join(', ')})
                    </p>
                    <p className="font-mono text-xl font-extrabold tabular-nums">
                      {formatRupiah(totalBill)}
                    </p>
                  </div>
                ) : status === 'siap_dibersihkan' ? (
                  <p className="mt-4 pt-3 border-t border-black/10 dark:border-white/15 text-xs font-semibold opacity-85">
                    Tamu udah selesai. Yuk lap & rapihin meja biar siap dipakai lagi.
                  </p>
                ) : (
                  <p className="mt-4 pt-3 border-t border-black/10 dark:border-white/15 text-xs font-semibold opacity-80">
                    Siap terima tamu baru.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                {status === 'kosong' && (
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenPosForTable(table.label)}
                      className="w-full min-h-[46px] rounded-2xl bg-[#059669] hover:brightness-105 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      Buat Order
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetTableManualStatus(table.id, 'siap_dibersihkan')}
                      className="w-full min-h-[38px] rounded-xl bg-white/75 dark:bg-black/20 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Tandai Perlu Bersih
                    </button>
                  </div>
                )}

                {(status === 'terisi' || status === 'menunggu_bayar') && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSplitTarget({ tableLabel: table.label, orders: activeOrders })
                      }
                      className="w-full min-h-[46px] rounded-2xl bg-[#1f1735] dark:bg-[#f5f2ff] hover:opacity-90 text-white dark:text-[#1f1735] font-bold text-sm inline-flex items-center justify-center gap-2 transition"
                    >
                      <ReceiptText className="w-4 h-4" />
                      Split Bill
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenPosForTable(table.label)}
                        className="min-h-[38px] rounded-xl bg-white/80 dark:bg-black/25 text-xs font-bold inline-flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah
                      </button>
                      <button
                        type="button"
                        onClick={onGoKds}
                        className="min-h-[38px] rounded-xl bg-white/80 dark:bg-black/25 text-xs font-bold inline-flex items-center justify-center gap-1"
                      >
                        <Flame className="w-3.5 h-3.5" />
                        Lihat KDS
                      </button>
                    </div>
                  </div>
                )}

                {status === 'siap_dibersihkan' && (
                  <button
                    type="button"
                    onClick={() => onSetTableManualStatus(table.id, 'kosong')}
                    className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Tandai Kosong/Bersih
                  </button>
                )}

                {canManage && (
                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-black/10 dark:border-white/15">
                    <button
                      type="button"
                      aria-label={`Edit ${table.label}`}
                      onClick={() => openEdit(table)}
                      className="min-h-[34px] px-2.5 rounded-xl bg-white/75 dark:bg-black/20 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteTable(table.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[34px] px-2.5 rounded-xl bg-[#be123c] text-white text-xs font-bold"
                        >
                          Hapus!
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[34px] px-2 rounded-xl bg-white/75 dark:bg-black/20 text-xs font-bold"
                        >
                          Batal
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Hapus ${table.label}`}
                        onClick={() => setConfirmDeleteId(table.id)}
                        className="min-h-[34px] px-2.5 rounded-xl bg-white/75 dark:bg-black/20 text-[#be123c] dark:text-[#fda4af] text-xs font-bold inline-flex items-center gap-1"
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
        })}

        {visibleTables.length === 0 && (
          <div className="col-span-full y2k-card p-10 text-center">
            <LayoutGrid className="w-10 h-10 text-[#a79bc4] dark:text-[#615486] mx-auto" />
            <p className="mt-2 font-display text-lg font-bold text-[#1f1735] dark:text-[#f5f2ff]">
              Belum ada meja di filter ini
            </p>
          </div>
        )}
      </section>

      {/* Split Bill Modal */}
      <SplitBillModal
        open={Boolean(splitTarget)}
        tableLabel={splitTarget?.tableLabel || ''}
        orders={splitTarget?.orders || []}
        brandingName={brandingName}
        onShareWa={(msg) => onOpenWaShare(msg, `Kirim Split Bill ${splitTarget?.tableLabel || ''}`)}
        onClose={() => setSplitTarget(null)}
      />

      {/* Add / Edit Table Modal */}
      {showEditor && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowEditor(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                {editingTable ? 'Edit Meja' : 'Tambah Meja Baru'}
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
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="tbl-label"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Nama / Nomor Meja
                </label>
                <input
                  id="tbl-label"
                  required
                  value={formLabel}
                  onChange={(e) => setFormLabel(e.target.value)}
                  placeholder="Contoh: Meja 09 / VIP 1"
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="tbl-area"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Area
                  </label>
                  <select
                    id="tbl-area"
                    value={formArea}
                    onChange={(e) => setFormArea(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-base"
                  >
                    <option value="Indoor">Indoor</option>
                    <option value="Outdoor">Outdoor</option>
                    <option value="VIP">VIP</option>
                    <option value="Lantai 2">Lantai 2</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="tbl-cap"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Kapasitas (Kursi)
                  </label>
                  <input
                    id="tbl-cap"
                    type="number"
                    min="1"
                    max="30"
                    value={formCapacity}
                    onChange={(e) => setFormCapacity(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-mono"
                  />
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
                  Simpan Meja
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
