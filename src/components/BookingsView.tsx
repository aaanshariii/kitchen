import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Flame,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  DiningTable,
  OrderItem,
  PreOrder,
  PreOrderStatus,
  Recipe,
  ReservationStatus,
  StaffProfile,
  TableReservation,
} from '../types/kitchen';
import {
  formatRupiah,
  hasReservationConflict,
  isValidWaPhone,
  normalizeIndonesianPhone,
} from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';
import { getTodayStr } from '../data/seedData';

interface BookingsViewProps {
  user: StaffProfile;
  brandingName: string;
  tables: DiningTable[];
  recipes: Recipe[];
  reservations: TableReservation[];
  preOrders: PreOrder[];
  onAddReservation: (res: TableReservation) => void;
  onUpdateReservation: (res: TableReservation) => void;
  onDeleteReservation: (id: string) => void;
  onCheckInReservationToPos: (res: TableReservation) => void;
  onAddPreOrder: (po: PreOrder) => void;
  onUpdatePreOrder: (po: PreOrder) => void;
  onDeletePreOrder: (id: string) => void;
  onSendPreOrderToKds: (po: PreOrder) => void;
  onOpenUnitShopping: () => void;
  onOpenWaShare: (message: string, defaultPhone?: string, title?: string) => void;
}

const RES_STATUS_META: Record<ReservationStatus, { label: string; cls: string }> = {
  dipesan: {
    label: 'Dipesan',
    cls: 'text-[#1d5ca8] dark:text-[#91c9ff] bg-[#def0ff]/75 dark:bg-[#162b47]/80',
  },
  checkin: {
    label: 'Check-in',
    cls: 'text-[#0b664b] dark:text-[#7ef2c9] bg-[#ddf8ee]/80 dark:bg-[#0e352b]/80',
  },
  selesai: {
    label: 'Selesai',
    cls: 'text-[#4c3e6b] dark:text-[#c7bce0] bg-[#f2ecff]/80 dark:bg-[#221b38]/80',
  },
  batal: {
    label: 'Batal',
    cls: 'text-[#be123c] dark:text-[#fda4af] bg-[#ffe2ea]/80 dark:bg-[#401528]/80',
  },
};

const PO_STATUS_META: Record<PreOrderStatus, { label: string; cls: string }> = {
  menunggu_dp: {
    label: 'Menunggu DP',
    cls: 'text-[#b45309] dark:text-[#fdba74] bg-[#ffe8dc]/80 dark:bg-[#3d2116]/80',
  },
  confirmed: {
    label: 'Confirmed',
    cls: 'text-[#1d5ca8] dark:text-[#91c9ff] bg-[#def0ff]/80 dark:bg-[#162b47]/80',
  },
  disiapkan: {
    label: 'Disiapkan',
    cls: 'text-[#5b2eff] dark:text-[#c4b5fd] bg-[#eee4ff]/80 dark:bg-[#2b1d4a]/80',
  },
  terkirim: {
    label: 'Terkirim',
    cls: 'text-[#0b664b] dark:text-[#7ef2c9] bg-[#ddf8ee]/80 dark:bg-[#0e352b]/80',
  },
  batal: {
    label: 'Batal',
    cls: 'text-[#be123c] dark:text-[#fda4af] bg-[#ffe2ea]/80 dark:bg-[#401528]/80',
  },
};

type ResFilter = 'semua' | 'hari_ini' | ReservationStatus;
type PoFilter = 'semua' | 'aktif' | PreOrderStatus;

export const BookingsView: React.FC<BookingsViewProps> = ({
  user,
  brandingName,
  tables,
  recipes,
  reservations,
  preOrders,
  onAddReservation,
  onUpdateReservation,
  onDeleteReservation,
  onCheckInReservationToPos,
  onAddPreOrder,
  onUpdatePreOrder,
  onDeletePreOrder,
  onSendPreOrderToKds,
  onOpenUnitShopping,
  onOpenWaShare,
}) => {
  const today = getTodayStr();
  const canManage = canManageKitchen(user.role);
  const selectableTables = useMemo(
    () => tables.filter((t) => t.label.toLowerCase() !== 'bungkus'),
    [tables]
  );

  const [activeSubTab, setActiveSubTab] = useState<'reservasi' | 'po'>('reservasi');
  const [search, setSearch] = useState('');
  const [resFilter, setResFilter] = useState<ResFilter>('semua');
  const [poFilter, setPoFilter] = useState<PoFilter>('semua');
  const [confirmDeleteResId, setConfirmDeleteResId] = useState<string | null>(null);
  const [confirmDeletePoId, setConfirmDeletePoId] = useState<string | null>(null);

  // Reservation modal state
  const [resModalOpen, setResModalOpen] = useState(false);
  const [editingResId, setEditingResId] = useState<string | null>(null);
  const [resGuest, setResGuest] = useState('');
  const [resPhone, setResPhone] = useState('');
  const [resDate, setResDate] = useState(today);
  const [resTime, setResTime] = useState('19:00');
  const [resParty, setResParty] = useState('4');
  const [resTable, setResTable] = useState(selectableTables[0]?.label || 'Meja 01');
  const [resDeposit, setResDeposit] = useState('0');
  const [resStatus, setResStatus] = useState<ReservationStatus>('dipesan');
  const [resNotes, setResNotes] = useState('');
  const [resError, setResError] = useState('');

  // Pre-Order modal state
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [editingPoId, setEditingPoId] = useState<string | null>(null);
  const [poCustomer, setPoCustomer] = useState('');
  const [poPhone, setPoPhone] = useState('');
  const [poTitle, setPoTitle] = useState('');
  const [poDate, setPoDate] = useState(today);
  const [poTime, setPoTime] = useState('11:30');
  const [poDeposit, setPoDeposit] = useState('0');
  const [poStatus, setPoStatus] = useState<PreOrderStatus>('menunggu_dp');
  const [poNotes, setPoNotes] = useState('');
  const [poItems, setPoItems] = useState<OrderItem[]>([]);
  const [poError, setPoError] = useState('');

  useEffect(() => {
    if (!resModalOpen && !poModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setResModalOpen(false);
        setPoModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resModalOpen, poModalOpen]);

  const conflictWarning = useMemo(() => {
    if (!resModalOpen) return null;
    return hasReservationConflict(reservations, {
      id: editingResId || undefined,
      date: resDate,
      time: resTime,
      tableLabel: resTable,
      status: resStatus,
    });
  }, [resModalOpen, reservations, editingResId, resDate, resTime, resTable, resStatus]);

  const filteredReservations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reservations
      .filter((r) => {
        if (resFilter === 'hari_ini' && r.date !== today) return false;
        if (resFilter !== 'semua' && resFilter !== 'hari_ini' && r.status !== resFilter) return false;
        if (
          q &&
          !r.guestName.toLowerCase().includes(q) &&
          !r.tableLabel.toLowerCase().includes(q) &&
          !r.phone.includes(q) &&
          !r.date.includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [reservations, search, resFilter, today]);

  const filteredPreOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return preOrders
      .filter((po) => {
        if (poFilter === 'aktif' && (po.status === 'terkirim' || po.status === 'batal')) return false;
        if (poFilter !== 'semua' && poFilter !== 'aktif' && po.status !== poFilter) return false;
        if (
          q &&
          !po.customerName.toLowerCase().includes(q) &&
          !po.eventTitle.toLowerCase().includes(q) &&
          !po.poCode.toLowerCase().includes(q) &&
          !po.eventDate.includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => `${a.eventDate} ${a.eventTime}`.localeCompare(`${b.eventDate} ${b.eventTime}`));
  }, [preOrders, search, poFilter]);

  const todayActiveResCount = useMemo(
    () =>
      reservations.filter(
        (r) => r.date === today && (r.status === 'dipesan' || r.status === 'checkin')
      ).length,
    [reservations, today]
  );

  const activePoCount = useMemo(
    () => preOrders.filter((p) => p.status !== 'terkirim' && p.status !== 'batal').length,
    [preOrders]
  );

  const totalRemainingPoBalance = useMemo(
    () =>
      preOrders
        .filter((p) => p.status !== 'terkirim' && p.status !== 'batal')
        .reduce((sum, p) => sum + Math.max(0, p.subtotal - p.depositPaid), 0),
    [preOrders]
  );

  const openAddRes = () => {
    setEditingResId(null);
    setResGuest('');
    setResPhone('');
    setResDate(today);
    setResTime('19:00');
    setResParty('4');
    setResTable(selectableTables[0]?.label || 'Meja 01');
    setResDeposit('0');
    setResStatus('dipesan');
    setResNotes('');
    setResError('');
    setResModalOpen(true);
  };

  const openEditRes = (res: TableReservation) => {
    setEditingResId(res.id);
    setResGuest(res.guestName);
    setResPhone(res.phone);
    setResDate(res.date);
    setResTime(res.time);
    setResParty(String(res.partySize));
    setResTable(res.tableLabel);
    setResDeposit(String(res.depositAmount));
    setResStatus(res.status);
    setResNotes(res.notes || '');
    setResError('');
    setResModalOpen(true);
  };

  const handleSaveReservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resGuest.trim()) {
      setResError('Nama tamu wajib diisi.');
      return;
    }
    const normalized = normalizeIndonesianPhone(resPhone);
    if (resPhone.trim() && !isValidWaPhone(normalized)) {
      setResError('Nomor WhatsApp kurang valid (contoh: 081234567890).');
      return;
    }
    if (conflictWarning) {
      setResError(
        `Jadwal bentrok dengan ${conflictWarning.guestName} di ${conflictWarning.tableLabel} jam ${conflictWarning.time}.`
      );
      return;
    }

    const payload: TableReservation = {
      id: editingResId || `res-${Date.now()}`,
      guestName: resGuest.trim(),
      phone: normalized,
      date: resDate || today,
      time: resTime || '19:00',
      partySize: Math.max(1, parseInt(resParty, 10) || 1),
      tableLabel: resTable || 'Meja 01',
      depositAmount: Math.max(0, parseInt(resDeposit, 10) || 0),
      status: resStatus,
      notes: resNotes.trim() || undefined,
      createdAtMs: editingResId
        ? reservations.find((r) => r.id === editingResId)?.createdAtMs || Date.now()
        : Date.now(),
    };
    if (editingResId) {
      onUpdateReservation(payload);
    } else {
      onAddReservation(payload);
    }
    setResModalOpen(false);
  };

  const openAddPo = () => {
    const first = recipes[0];
    setEditingPoId(null);
    setPoCustomer('');
    setPoPhone('');
    setPoTitle('');
    setPoDate(today);
    setPoTime('11:30');
    setPoDeposit('0');
    setPoStatus('menunggu_dp');
    setPoNotes('');
    setPoItems(
      first
        ? [{ recipeId: first.id, name: first.name, quantity: 10, unitPrice: first.price }]
        : []
    );
    setPoError('');
    setPoModalOpen(true);
  };

  const openEditPo = (po: PreOrder) => {
    setEditingPoId(po.id);
    setPoCustomer(po.customerName);
    setPoPhone(po.phone);
    setPoTitle(po.eventTitle);
    setPoDate(po.eventDate);
    setPoTime(po.eventTime);
    setPoDeposit(String(po.depositPaid));
    setPoStatus(po.status);
    setPoNotes(po.notes || '');
    setPoItems(po.items.map((i) => ({ ...i })));
    setPoError('');
    setPoModalOpen(true);
  };

  const poSubtotalPreview = useMemo(
    () => poItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [poItems]
  );

  const handleSavePreOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!poCustomer.trim() || !poTitle.trim()) {
      setPoError('Nama pelanggan dan nama acara/paket wajib diisi.');
      return;
    }
    const validItems = poItems.filter((i) => i.recipeId && i.quantity > 0);
    if (validItems.length === 0) {
      setPoError('Pilih minimal 1 menu untuk Pre-Order.');
      return;
    }
    const normalized = normalizeIndonesianPhone(poPhone);
    if (poPhone.trim() && !isValidWaPhone(normalized)) {
      setPoError('Nomor WhatsApp kurang valid (contoh: 081234567890).');
      return;
    }
    const existing = editingPoId ? preOrders.find((p) => p.id === editingPoId) : undefined;
    const maxCode = preOrders.reduce((max, p) => {
      const m = p.poCode.match(/(\d+)/);
      return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 0);
    const subtotal = validItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const deposit = Math.max(0, Math.min(subtotal, parseInt(poDeposit, 10) || 0));

    const payload: PreOrder = {
      id: editingPoId || `po-${Date.now()}`,
      poCode: existing?.poCode || `#PO-${String(maxCode + 1).padStart(3, '0')}`,
      customerName: poCustomer.trim(),
      phone: normalized,
      eventTitle: poTitle.trim(),
      eventDate: poDate || today,
      eventTime: poTime || '11:30',
      items: validItems,
      subtotal,
      depositPaid: deposit,
      status: poStatus,
      sentToKdsOrderId: existing?.sentToKdsOrderId,
      notes: poNotes.trim() || undefined,
      createdAtMs: existing?.createdAtMs || Date.now(),
    };
    if (editingPoId) {
      onUpdatePreOrder(payload);
    } else {
      onAddPreOrder(payload);
    }
    setPoModalOpen(false);
  };

  const buildResWaMessage = (res: TableReservation) => {
    const dpText = res.depositAmount > 0 ? `\nDP Tercatat: ${formatRupiah(res.depositAmount)}` : '';
    const noteText = res.notes ? `\nCatatan: ${res.notes}` : '';
    return `*KONFIRMASI RESERVASI ${brandingName.toUpperCase()}*\n\nHalo Kak ${res.guestName}! Meja sudah kami siapkan:\nTanggal: ${res.date}\nJam: ${res.time}\nMeja: ${res.tableLabel} (${res.partySize} orang)${dpText}${noteText}\n\nDitunggu kedatangannya ya!`;
  };

  const buildPoWaMessage = (po: PreOrder) => {
    const remaining = Math.max(0, po.subtotal - po.depositPaid);
    const lines = po.items
      .map((i) => `• ${i.quantity}x ${i.name} (${formatRupiah(i.unitPrice * i.quantity)})`)
      .join('\n');
    return `*RINGKASAN PRE-ORDER ${brandingName.toUpperCase()}*\nKode: ${po.poCode} · ${po.eventTitle}\nPemesan: ${po.customerName}\nJadwal: ${po.eventDate} jam ${po.eventTime}\n\n${lines}\n\nSubtotal: ${formatRupiah(po.subtotal)}\nDP Dibayar: ${formatRupiah(po.depositPaid)}\nSisa Tagihan: ${formatRupiah(remaining)}${po.notes ? `\nCatatan: ${po.notes}` : ''}\n\nTerima kasih sudah order di ${brandingName}!`;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight">
            Reservasi &amp; Pre-Order
          </h1>
          <p className="text-base text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Atur booking meja tamu, pesanan catering/event, DP, dan langsung kirim ke kasir atau KDS.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenUnitShopping}
            className="min-h-[46px] px-4 rounded-2xl bg-white/90 dark:bg-[#221b38] border border-[#e3dbf5] dark:border-[#342a54] hover:border-[#7c3aed]/50 font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff] inline-flex items-center gap-2 transition whitespace-nowrap"
          >
            <Calculator className="w-4 h-4 text-[#5b2eff] dark:text-[#c4b5fd]" />
            <span>Belanja dari PO</span>
          </button>
          <button
            type="button"
            onClick={activeSubTab === 'reservasi' ? openAddRes : openAddPo}
            className="min-h-[46px] px-5 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center gap-2 shadow-md shadow-[#7c3aed]/20 transition whitespace-nowrap"
          >
            <Plus className="w-5 h-5" />
            <span>{activeSubTab === 'reservasi' ? 'Tambah Reservasi' : 'Buat Pre-Order'}</span>
          </button>
        </div>
      </div>

      {/* Headline KPI Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5" aria-label="Ringkasan Booking">
        <div className="rounded-3xl bg-gradient-to-br from-[#def0ff] to-[#c6e1ff] dark:from-[#162b47] dark:to-[#1d395e] border border-[#aed2fc] dark:border-[#2c5282] p-4 sm:p-5">
          <p className="text-xs font-bold text-[#14447d] dark:text-[#add6ff]">
            Reservasi Hari Ini
          </p>
          <p className="mt-1 font-mono text-3xl font-extrabold text-[#0f3766] dark:text-[#e6f2ff] tabular-nums">
            {todayActiveResCount}
          </p>
          <p className="mt-0.5 text-xs text-[#14447d]/85 dark:text-[#add6ff]/85">
            Tamu dijadwalkan hari ini
          </p>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-[#eee4ff] to-[#dcc8ff] dark:from-[#2b1d4a] dark:to-[#392663] border border-[#cfb5fb] dark:border-[#523987] p-4 sm:p-5">
          <p className="text-xs font-bold text-[#4c2294] dark:text-[#dacdff]">
            Pre-Order Aktif
          </p>
          <p className="mt-1 font-mono text-3xl font-extrabold text-[#3d1c75] dark:text-[#efeaff] tabular-nums">
            {activePoCount}
          </p>
          <p className="mt-0.5 text-xs text-[#4c2294]/85 dark:text-[#dacdff]/85">
            Catering / event menunggu kirim
          </p>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-[#ffe8dc] to-[#ffd4be] dark:from-[#3d2116] dark:to-[#4d2a1b] border border-[#f9c2a6] dark:border-[#6e3e27] p-4 sm:p-5">
          <p className="text-xs font-bold text-[#7c2e0e] dark:text-[#ffcbb2]">
            Sisa Tagihan PO
          </p>
          <p className="mt-1 font-mono text-2xl sm:text-3xl font-extrabold text-[#63250b] dark:text-[#ffe0cf] tabular-nums">
            {formatRupiah(totalRemainingPoBalance)}
          </p>
          <p className="mt-0.5 text-xs text-[#7c2e0e]/85 dark:text-[#ffcbb2]/85">
            Total pelunasan belum masuk
          </p>
        </div>
      </section>

      {/* Main Sub-Tab Switch & Search */}
      <section className="y2k-card rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex gap-1.5 bg-[#f2ecff] dark:bg-[#221b38] p-1 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] w-fit">
            <button
              type="button"
              onClick={() => setActiveSubTab('reservasi')}
              className={`min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition whitespace-nowrap ${
                activeSubTab === 'reservasi'
                  ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                  : 'text-[#5e527a] dark:text-[#b9afd4]'
              }`}
            >
              <CalendarClock className="w-4 h-4" />
              <span>Reservasi Meja ({reservations.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('po')}
              className={`min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition whitespace-nowrap ${
                activeSubTab === 'po'
                  ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                  : 'text-[#5e527a] dark:text-[#b9afd4]'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>Pre-Order ({preOrders.length})</span>
            </button>
          </div>

          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7d709e] dark:text-[#9f93be] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Cari reservasi atau pre-order"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeSubTab === 'reservasi'
                  ? 'Cari nama tamu, meja, atau tanggal...'
                  : 'Cari kode PO, acara, atau pemesan...'
              }
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] text-sm"
            />
          </div>
        </div>

        {/* Status filter bar */}
        {activeSubTab === 'reservasi' ? (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['semua', 'Semua'],
                ['hari_ini', 'Hari Ini'],
                ['dipesan', 'Dipesan'],
                ['checkin', 'Check-in'],
                ['selesai', 'Selesai'],
                ['batal', 'Batal'],
              ] as [ResFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setResFilter(key)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border transition whitespace-nowrap ${
                  resFilter === key
                    ? 'bg-[#1f1735] dark:bg-[#f5f2ff] text-white dark:text-[#1f1735] border-[#1f1735] dark:border-[#f5f2ff]'
                    : 'bg-white dark:bg-[#1a142d] text-[#4c3e6b] dark:text-[#c7bce0] border-[#e3dbf5] dark:border-[#342a54]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['semua', 'Semua'],
                ['aktif', 'Aktif'],
                ['menunggu_dp', 'Menunggu DP'],
                ['confirmed', 'Confirmed'],
                ['disiapkan', 'Disiapkan'],
                ['terkirim', 'Terkirim'],
                ['batal', 'Batal'],
              ] as [PoFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPoFilter(key)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border transition whitespace-nowrap ${
                  poFilter === key
                    ? 'bg-[#1f1735] dark:bg-[#f5f2ff] text-white dark:text-[#1f1735] border-[#1f1735] dark:border-[#f5f2ff]'
                    : 'bg-white dark:bg-[#1a142d] text-[#4c3e6b] dark:text-[#c7bce0] border-[#e3dbf5] dark:border-[#342a54]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Tab Content */}
      {activeSubTab === 'reservasi' ? (
        filteredReservations.length === 0 ? (
          <div className="y2k-card rounded-3xl p-10 text-center space-y-3">
            <CalendarClock className="w-10 h-10 mx-auto text-[#7c3aed] opacity-75" />
            <p className="text-base font-bold text-[#1f1735] dark:text-[#f5f2ff]">
              Belum ada reservasi meja di filter ini
            </p>
            <p className="text-sm text-[#6b5f87] dark:text-[#9f93be]">
              Tambahkan jadwal booking tamu biar meja nggak bentrok pas jam ramai.
            </p>
            <button
              type="button"
              onClick={openAddRes}
              className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold text-sm inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Reservasi</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredReservations.map((res) => {
              const meta = RES_STATUS_META[res.status];
              const isConfirming = confirmDeleteResId === res.id;
              return (
                <article key={res.id} className="y2k-card rounded-3xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-display text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] truncate">
                          {res.guestName}
                        </h2>
                        <p className="text-xs font-medium text-[#5e527a] dark:text-[#b9afd4] mt-0.5 tabular-nums">
                          {res.date === today ? 'Hari Ini' : res.date} · {res.time} · {res.tableLabel}
                        </p>
                      </div>
                      <span className={`px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#3b3054] dark:text-[#d5cdee] tabular-nums">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Users className="w-4 h-4 text-[#5b2eff] dark:text-[#c4b5fd]" />
                        {res.partySize} orang
                      </span>
                      {res.depositAmount > 0 && (
                        <>
                          <span aria-hidden="true" className="opacity-40">·</span>
                          <span className="font-mono font-bold text-[#059669] dark:text-[#6ee7b7]">
                            DP {formatRupiah(res.depositAmount)}
                          </span>
                        </>
                      )}
                    </div>

                    {res.notes && (
                      <p className="text-xs text-[#5e527a] dark:text-[#b9afd4] leading-relaxed">
                        {res.notes}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#f2ecff] dark:border-[#2a2146] space-y-2">
                    <div className="flex flex-wrap gap-2">
                      {(res.status === 'dipesan' || res.status === 'checkin') && (
                        <button
                          type="button"
                          onClick={() => onCheckInReservationToPos(res)}
                          className="flex-1 min-h-[44px] px-3.5 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <ShoppingBag className="w-4 h-4" />
                          <span>Check-in &amp; Order</span>
                        </button>
                      )}
                      {res.status === 'checkin' && (
                        <button
                          type="button"
                          onClick={() => onUpdateReservation({ ...res, status: 'selesai' })}
                          className="min-h-[44px] px-3.5 rounded-2xl bg-[#ddf8ee] dark:bg-[#0e352b] text-[#0b4a37] dark:text-[#c7f9e7] font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Selesai</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onOpenWaShare(
                            buildResWaMessage(res),
                            res.phone,
                            `Konfirmasi Reservasi — ${res.guestName}`
                          )
                        }
                        className="min-h-[44px] px-3.5 rounded-2xl bg-[#ddf8ee] dark:bg-[#10382e] text-[#0b4a37] dark:text-[#b7f4df] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>WA</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        aria-label={`Edit reservasi ${res.guestName}`}
                        onClick={() => openEditRes(res)}
                        className="min-h-[40px] min-w-[40px] rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] flex items-center justify-center"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {canManage &&
                        (isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteReservation(res.id);
                                setConfirmDeleteResId(null);
                              }}
                              className="min-h-[40px] px-3 rounded-xl bg-[#be123c] text-white text-xs font-bold"
                            >
                              Yakin Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteResId(null)}
                              className="min-h-[40px] px-2.5 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#5e527a] dark:text-[#b9afd4]"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Hapus reservasi ${res.guestName}`}
                            onClick={() => setConfirmDeleteResId(res.id)}
                            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : filteredPreOrders.length === 0 ? (
        <div className="y2k-card rounded-3xl p-10 text-center space-y-3">
          <ClipboardList className="w-10 h-10 mx-auto text-[#7c3aed] opacity-75" />
          <p className="text-base font-bold text-[#1f1735] dark:text-[#f5f2ff]">
            Belum ada Pre-Order di filter ini
          </p>
          <p className="text-sm text-[#6b5f87] dark:text-[#9f93be]">
            Catat pesanan catering, nasi box, atau event lengkap dengan DP dan sisa tagihan.
          </p>
          <button
            type="button"
            onClick={openAddPo}
            className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold text-sm inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Pre-Order</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredPreOrders.map((po) => {
            const meta = PO_STATUS_META[po.status];
            const remaining = Math.max(0, po.subtotal - po.depositPaid);
            const isConfirming = confirmDeletePoId === po.id;
            const canSendToKds =
              !po.sentToKdsOrderId && po.status !== 'batal' && po.status !== 'terkirim';
            return (
              <article key={po.id} className="y2k-card rounded-3xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-[#5b2eff] dark:text-[#c4b5fd] tabular-nums">
                        {po.poCode} · {po.eventDate} · {po.eventTime}
                      </p>
                      <h2 className="font-display text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] truncate mt-0.5">
                        {po.eventTitle}
                      </h2>
                      <p className="text-sm text-[#5e527a] dark:text-[#b9afd4]">
                        {po.customerName}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${meta.cls}`}>
                      {meta.label}
                    </span>
                  </div>

                  <ul className="divide-y divide-[#f2ecff] dark:divide-[#261f40] text-sm">
                    {po.items.map((item, idx) => (
                      <li key={`${po.id}-${item.recipeId}-${idx}`} className="py-1.5 flex items-center justify-between gap-2">
                        <span className="text-[#1f1735] dark:text-[#f5f2ff] font-medium truncate">
                          <span className="font-mono font-bold mr-1.5">{item.quantity}x</span>
                          {item.name}
                        </span>
                        <span className="font-mono text-xs font-bold text-[#4c3e6b] dark:text-[#c7bce0] tabular-nums shrink-0">
                          {formatRupiah(item.unitPrice * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-2 border-t border-[#f2ecff] dark:border-[#2a2146] grid grid-cols-3 gap-2 text-xs tabular-nums">
                    <div>
                      <p className="text-[#6b5f87] dark:text-[#9f93be]">Subtotal</p>
                      <p className="font-mono font-extrabold text-[#1f1735] dark:text-[#f5f2ff] mt-0.5">
                        {formatRupiah(po.subtotal)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#6b5f87] dark:text-[#9f93be]">DP Masuk</p>
                      <p className="font-mono font-extrabold text-[#059669] dark:text-[#6ee7b7] mt-0.5">
                        {formatRupiah(po.depositPaid)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#6b5f87] dark:text-[#9f93be]">Sisa Bayar</p>
                      <p className={`font-mono font-extrabold mt-0.5 ${remaining > 0 ? 'text-[#c2410c] dark:text-[#fdba74]' : 'text-[#059669] dark:text-[#6ee7b7]'}`}>
                        {remaining > 0 ? formatRupiah(remaining) : 'Lunas'}
                      </p>
                    </div>
                  </div>

                  {po.notes && (
                    <p className="text-xs text-[#5e527a] dark:text-[#b9afd4]">{po.notes}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#f2ecff] dark:border-[#2a2146] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    {canSendToKds ? (
                      <button
                        type="button"
                        onClick={() => onSendPreOrderToKds(po)}
                        className="min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-[#e11d48] to-[#f43f5e] hover:brightness-105 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Flame className="w-4 h-4" />
                        <span>Kirim ke KDS</span>
                      </button>
                    ) : po.sentToKdsOrderId ? (
                      <span className="min-h-[44px] px-3.5 rounded-2xl bg-[#ddf8ee] dark:bg-[#0e352b] text-[#0b4a37] dark:text-[#c7f9e7] font-bold text-xs inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Sudah Masuk KDS</span>
                      </span>
                    ) : null}

                    <button
                      type="button"
                      onClick={() =>
                        onOpenWaShare(
                          buildPoWaMessage(po),
                          po.phone,
                          `Ringkasan PO ${po.poCode} — ${po.customerName}`
                        )
                      }
                      className="min-h-[44px] px-3.5 rounded-2xl bg-[#ddf8ee] dark:bg-[#10382e] text-[#0b4a37] dark:text-[#b7f4df] font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Ringkasan WA</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Edit pre-order ${po.poCode}`}
                      onClick={() => openEditPo(po)}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] flex items-center justify-center"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {canManage &&
                      (isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeletePreOrder(po.id);
                              setConfirmDeletePoId(null);
                            }}
                            className="min-h-[40px] px-3 rounded-xl bg-[#be123c] text-white text-xs font-bold"
                          >
                            Yakin Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePoId(null)}
                            className="min-h-[40px] px-2.5 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#5e527a] dark:text-[#b9afd4]"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Hapus pre-order ${po.poCode}`}
                          onClick={() => setConfirmDeletePoId(po.id)}
                          className="min-h-[40px] min-w-[40px] rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Reservation Add/Edit Modal */}
      {resModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingResId ? 'Edit Reservasi Meja' : 'Tambah Reservasi Meja'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setResModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#140d26]/60 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                {editingResId ? 'Edit Reservasi' : 'Tambah Reservasi Meja'}
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setResModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f2edff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveReservation} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="res-guest" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Nama Tamu
                  </label>
                  <input
                    id="res-guest"
                    required
                    value={resGuest}
                    onChange={(e) => {
                      setResGuest(e.target.value);
                      setResError('');
                    }}
                    placeholder="Contoh: Nadya Putri"
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="res-phone" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    No. WhatsApp
                  </label>
                  <input
                    id="res-phone"
                    value={resPhone}
                    onChange={(e) => {
                      setResPhone(e.target.value);
                      setResError('');
                    }}
                    placeholder="0812-3456-7890"
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="res-date" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Tanggal
                  </label>
                  <input
                    id="res-date"
                    type="date"
                    value={resDate}
                    onChange={(e) => setResDate(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="res-time" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Jam
                  </label>
                  <input
                    id="res-time"
                    type="time"
                    value={resTime}
                    onChange={(e) => setResTime(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm font-mono"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="res-party" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Jumlah Tamu
                  </label>
                  <input
                    id="res-party"
                    type="number"
                    min="1"
                    max="40"
                    value={resParty}
                    onChange={(e) => setResParty(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="res-table" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Pilih Meja
                  </label>
                  <select
                    id="res-table"
                    value={resTable}
                    onChange={(e) => setResTable(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  >
                    {selectableTables.map((t) => (
                      <option key={t.id} value={t.label}>
                        {t.label} ({t.capacity} kursi)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="res-dp" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    DP (Rp)
                  </label>
                  <input
                    id="res-dp"
                    type="number"
                    min="0"
                    step="10000"
                    value={resDeposit}
                    onChange={(e) => setResDeposit(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="res-status" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Status
                  </label>
                  <select
                    id="res-status"
                    value={resStatus}
                    onChange={(e) => setResStatus(e.target.value as ReservationStatus)}
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  >
                    <option value="dipesan">Dipesan</option>
                    <option value="checkin">Check-in</option>
                    <option value="selesai">Selesai</option>
                    <option value="batal">Batal</option>
                  </select>
                </div>
              </div>

              {conflictWarning && (
                <div className="rounded-2xl bg-[#ffe2ea] dark:bg-[#401528] border border-[#f9b1c6] dark:border-[#78294c] p-3 text-xs font-semibold text-[#6d122c] dark:text-[#ffd6e2] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Bentrok jadwal: {conflictWarning.tableLabel} sudah dipesan oleh{' '}
                    {conflictWarning.guestName} jam {conflictWarning.time} (±90 menit).
                  </span>
                </div>
              )}

              <div>
                <label htmlFor="res-notes" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                  Catatan Khusus
                </label>
                <input
                  id="res-notes"
                  value={resNotes}
                  onChange={(e) => setResNotes(e.target.value)}
                  placeholder="Kursi bayi, dekat jendela, ulang tahun, dll."
                  className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-sm"
                />
              </div>

              {resError && (
                <p className="text-xs font-bold text-[#be123c] dark:text-[#fda4af]">{resError}</p>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setResModalOpen(false)}
                  className="flex-1 min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold"
                >
                  {editingResId ? 'Simpan Perubahan' : 'Simpan Reservasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pre-Order Add/Edit Modal */}
      {poModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingPoId ? 'Edit Pre-Order' : 'Buat Pre-Order Baru'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPoModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#140d26]/60 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                {editingPoId ? 'Edit Pre-Order' : 'Buat Pre-Order Catering / Event'}
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setPoModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f2edff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePreOrder} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="po-title" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Judul Acara / Paket
                  </label>
                  <input
                    id="po-title"
                    required
                    value={poTitle}
                    onChange={(e) => {
                      setPoTitle(e.target.value);
                      setPoError('');
                    }}
                    placeholder="Contoh: Nasi Box Rapat Divisi"
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="po-customer" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Nama Pemesan
                  </label>
                  <input
                    id="po-customer"
                    required
                    value={poCustomer}
                    onChange={(e) => {
                      setPoCustomer(e.target.value);
                      setPoError('');
                    }}
                    placeholder="Contoh: Bu Laras"
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="po-phone" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    No. WhatsApp
                  </label>
                  <input
                    id="po-phone"
                    value={poPhone}
                    onChange={(e) => setPoPhone(e.target.value)}
                    placeholder="0812-3456-7890"
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="po-date" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Tanggal Ambil/Kirim
                  </label>
                  <input
                    id="po-date"
                    type="date"
                    value={poDate}
                    onChange={(e) => setPoDate(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="po-time" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Jam Siap
                  </label>
                  <input
                    id="po-time"
                    type="time"
                    value={poTime}
                    onChange={(e) => setPoTime(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm font-mono"
                  />
                </div>
              </div>

              {/* Linked Recipe Items */}
              <div className="space-y-2.5 pt-2 border-t border-[#f2ecff] dark:border-[#2a2146]">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                    Daftar Menu PO (terhubung ke Resep &amp; Stok)
                  </h3>
                  <button
                    type="button"
                    disabled={recipes.length === 0}
                    onClick={() => {
                      const first = recipes[0];
                      if (!first) return;
                      setPoItems((prev) => [
                        ...prev,
                        { recipeId: first.id, name: first.name, quantity: 5, unitPrice: first.price },
                      ]);
                    }}
                    className="min-h-[38px] px-3 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Menu
                  </button>
                </div>

                {poItems.map((item, idx) => (
                  <div key={`${item.recipeId}-${idx}`} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <select
                      aria-label={`Menu PO ke-${idx + 1}`}
                      value={item.recipeId}
                      onChange={(e) => {
                        const rec = recipes.find((r) => r.id === e.target.value);
                        if (!rec) return;
                        setPoItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, recipeId: rec.id, name: rec.name, unitPrice: rec.price }
                              : row
                          )
                        );
                      }}
                      className="flex-1 min-w-[160px] min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                    >
                      {recipes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({formatRupiah(r.price)})
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label={`Jumlah porsi menu ke-${idx + 1}`}
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) => {
                        const qty = Math.max(1, parseInt(e.target.value, 10) || 1);
                        setPoItems((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, quantity: qty } : row))
                        );
                      }}
                      className="w-24 min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-2.5 text-sm font-mono tabular-nums"
                    />
                    <span className="font-mono text-xs font-bold text-[#4c3e6b] dark:text-[#c7bce0] w-24 text-right tabular-nums">
                      {formatRupiah(item.unitPrice * item.quantity)}
                    </span>
                    <button
                      type="button"
                      aria-label="Hapus baris menu PO"
                      onClick={() => setPoItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-[#ffe2ea] dark:hover:bg-[#3a162a] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#f2ecff] dark:border-[#2a2146]">
                <div>
                  <p className="text-xs font-bold text-[#6b5f87] dark:text-[#9f93be]">Subtotal</p>
                  <p className="font-mono text-lg font-extrabold text-[#1f1735] dark:text-[#f5f2ff] mt-1 tabular-nums">
                    {formatRupiah(poSubtotalPreview)}
                  </p>
                </div>
                <div>
                  <label htmlFor="po-dp" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    DP Dibayar (Rp)
                  </label>
                  <input
                    id="po-dp"
                    type="number"
                    min="0"
                    step="10000"
                    value={poDeposit}
                    onChange={(e) => setPoDeposit(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="po-status" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Status
                  </label>
                  <select
                    id="po-status"
                    value={poStatus}
                    onChange={(e) => setPoStatus(e.target.value as PreOrderStatus)}
                    className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  >
                    <option value="menunggu_dp">Menunggu DP</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="disiapkan">Disiapkan</option>
                    <option value="terkirim">Terkirim</option>
                    <option value="batal">Batal</option>
                  </select>
                </div>
              </div>

              <div className="rounded-2xl bg-[#f4f0ff] dark:bg-[#221b38] px-4 py-2.5 flex items-center justify-between text-sm tabular-nums">
                <span className="font-semibold text-[#4c3e6b] dark:text-[#c7bce0]">Sisa Tagihan</span>
                <span className="font-mono font-extrabold text-[#c2410c] dark:text-[#fdba74]">
                  {formatRupiah(Math.max(0, poSubtotalPreview - (parseInt(poDeposit, 10) || 0)))}
                </span>
              </div>

              <div>
                <label htmlFor="po-notes" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                  Catatan Produksi / Pengiriman
                </label>
                <input
                  id="po-notes"
                  value={poNotes}
                  onChange={(e) => setPoNotes(e.target.value)}
                  placeholder="Sambal dipisah, box sticker logo, dll."
                  className="w-full min-h-[46px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-sm"
                />
              </div>

              {poError && (
                <p className="text-xs font-bold text-[#be123c] dark:text-[#fda4af]">{poError}</p>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setPoModalOpen(false)}
                  className="flex-1 min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold"
                >
                  {editingPoId ? 'Simpan Perubahan' : 'Simpan Pre-Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
