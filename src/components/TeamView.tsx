import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { ShiftLabel, StaffMember, StaffProfile, UserRole } from '../types/kitchen';
import { normalizeIndonesianPhone } from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';

interface TeamViewProps {
  user: StaffProfile;
  members: StaffMember[];
  onAddMember: (member: Omit<StaffMember, 'id'>) => void;
  onUpdateMember: (member: StaffMember) => void;
  onDeleteMember: (id: string) => void;
  onOpenWa: (phone: string, defaultMessage: string) => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Admin / Owner',
  head_chef: 'Head Chef',
  cook: 'Cook / Commis',
  helper: 'Helper / Steward',
};

const SHIFT_COLORS: Record<ShiftLabel, string> = {
  Pagi: 'bg-[#ddf8ee] text-[#065f46] border-[#a9e8cf] dark:bg-[#0e352b] dark:text-[#6ee7b7] dark:border-[#1f6b56]',
  Sore: 'bg-[#ffe8dc] text-[#9a3412] border-[#f9c6aa] dark:bg-[#3d2116] dark:text-[#fdba74] dark:border-[#703d27]',
  Malam: 'bg-[#eee4ff] text-[#4c1d95] border-[#d6c2fc] dark:bg-[#2b1d4a] dark:text-[#c4b5fd] dark:border-[#4b3582]',
  Libur: 'bg-[#f1f5f9] text-[#475569] border-[#cbd5e1] dark:bg-[#221b38] dark:text-[#9f93be] dark:border-[#342a54]',
};

export const TeamView: React.FC<TeamViewProps> = ({
  user,
  members,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onOpenWa,
}) => {
  const canEdit = canManageKitchen(user.role);
  const [shiftFilter, setShiftFilter] = useState<'Semua' | ShiftLabel>('Semua');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('cook');
  const [phone, setPhone] = useState('');
  const [shift, setShift] = useState<ShiftLabel>('Pagi');
  const [shiftHours, setShiftHours] = useState('07:00 - 15:00');
  const [workDays, setWorkDays] = useState('Sen - Sab');
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModal]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setRole('cook');
    setPhone('');
    setShift('Pagi');
    setShiftHours('07:00 - 15:00');
    setWorkDays('Sen - Sab');
    setActive(true);
    setShowModal(true);
  };

  const openEdit = (m: StaffMember) => {
    setEditing(m);
    setName(m.name);
    setRole(m.role);
    setPhone(m.phone);
    setShift(m.shift);
    setShiftHours(m.shiftHours);
    setWorkDays(m.workDays);
    setActive(m.active);
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload: Omit<StaffMember, 'id'> = {
      name: name.trim(),
      role,
      phone: normalizeIndonesianPhone(phone) || phone.trim(),
      shift,
      shiftHours: shiftHours.trim() || '07:00 - 15:00',
      workDays: workDays.trim() || 'Sen - Sab',
      active,
    };
    if (editing) {
      onUpdateMember({ ...editing, ...payload });
    } else {
      onAddMember(payload);
    }
    setShowModal(false);
  };

  const filtered =
    shiftFilter === 'Semua' ? members : members.filter((m) => m.shift === shiftFilter);

  const activeCount = members.filter((m) => m.active && m.shift !== 'Libur').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight flex items-center gap-3">
            <Users className="w-8 h-8 text-[#5b2eff] dark:text-[#c4b5fd] shrink-0" />
            <span>Tim & Jadwal Shift</span>
          </h1>
          <p className="text-base text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Atur kru dapur, shift harian, dan nomor WA langsung siap dihubungi
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openAdd}
            className="min-h-[48px] px-5 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center gap-2 shadow-md shadow-[#7c3aed]/25"
          >
            <Plus className="w-5 h-5" />
            Tambah Kru
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="y2k-card p-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-[#5e527a] dark:text-[#b9afd4]">Total Kru</p>
            <p className="font-display text-3xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tabular-nums">
              {members.length} orang
            </p>
          </div>
          <Users className="w-8 h-8 text-[#5b2eff] dark:text-[#c4b5fd]" />
        </div>
        <div className="y2k-card p-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-[#5e527a] dark:text-[#b9afd4]">Aktif Bertugas</p>
            <p className="font-display text-3xl font-extrabold text-[#059669] dark:text-[#6ee7b7] tabular-nums">
              {activeCount} orang
            </p>
          </div>
          <UserCheck className="w-8 h-8 text-[#059669] dark:text-[#6ee7b7]" />
        </div>
        <div className="y2k-card p-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-[#5e527a] dark:text-[#b9afd4]">Shift Libur</p>
            <p className="font-display text-3xl font-extrabold text-[#c2410c] dark:text-[#fdba74] tabular-nums">
              {members.filter((m) => m.shift === 'Libur' || !m.active).length} orang
            </p>
          </div>
          <CalendarClock className="w-8 h-8 text-[#ea580c] dark:text-[#fdba74]" />
        </div>
      </section>

      {/* Shift Filter */}
      <div className="flex flex-wrap gap-1.5 bg-[#f2ecff] dark:bg-[#221b38] p-1 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] w-fit">
        {(['Semua', 'Pagi', 'Sore', 'Malam', 'Libur'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setShiftFilter(s)}
            className={`min-h-[40px] px-4 rounded-xl text-sm font-bold transition whitespace-nowrap ${
              shiftFilter === s
                ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                : 'text-[#5e527a] dark:text-[#b9afd4] hover:text-[#1f1735] dark:hover:text-[#f5f2ff]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Team Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((m) => (
          <article key={m.id} className="y2k-card p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#eee4ff] to-[#def0ff] dark:from-[#2b1d4a] dark:to-[#162b47] text-[#4c1d95] dark:text-[#ddd6fe] font-display font-extrabold text-lg flex items-center justify-center shrink-0">
                    {m.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-extrabold text-[#1f1735] dark:text-[#f5f2ff] truncate">
                      {m.name}
                    </h2>
                    <p className="text-xs font-bold text-[#5b2eff] dark:text-[#c4b5fd]">
                      {ROLE_LABELS[m.role]}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-xl border shrink-0 ${SHIFT_COLORS[m.shift]}`}
                >
                  {m.shift}
                </span>
              </div>

              <div className="mt-4 space-y-1.5 text-sm text-[#473b66] dark:text-[#c9bfe2]">
                <p className="tabular-nums">
                  Jam: <strong className="text-[#1f1735] dark:text-[#f5f2ff]">{m.shiftHours}</strong>
                </p>
                <p>
                  Hari: <strong className="text-[#1f1735] dark:text-[#f5f2ff]">{m.workDays}</strong>
                </p>
                <p className="font-mono text-xs text-[#6b5f87] dark:text-[#9f93be]">
                  WA: {m.phone ? `+${normalizeIndonesianPhone(m.phone)}` : 'Belum diisi'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#f2ecff] dark:border-[#2a2146]">
              {m.phone && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenWa(m.phone, `Halo ${m.name}, cek jadwal shift ${m.shift} (${m.shiftHours}) ya!`)
                  }
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-gradient-to-r from-[#059669] to-[#10b981] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  Chat WA
                </button>
              )}
              {canEdit && (
                <>
                  <button
                    type="button"
                    aria-label={`Edit ${m.name}`}
                    onClick={() => openEdit(m)}
                    className="min-h-[42px] px-3 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#221b38] text-[#473b66] dark:text-[#c9bfe2] font-bold text-xs inline-flex items-center gap-1"
                  >
                    <Pencil className="w-4 h-4" />
                    Edit
                  </button>
                  {confirmDeleteId === m.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteMember(m.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[42px] px-3 rounded-xl bg-[#e11d48] text-white font-bold text-xs"
                      >
                        Yakin?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[42px] px-2.5 rounded-xl bg-[#f2ecff] dark:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] font-bold text-xs"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Hapus ${m.name}`}
                      onClick={() => setConfirmDeleteId(m.id)}
                      className="min-h-[42px] min-w-[42px] rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
            </div>
          </article>
        ))}
      </div>

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                {editing ? 'Edit Data Kru' : 'Tambah Kru Baru'}
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowModal(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="tm-name" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                  Nama Kru
                </label>
                <input
                  id="tm-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Dika Pratama"
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tm-role" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Peran
                  </label>
                  <select
                    id="tm-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  >
                    <option value="owner">Admin / Owner</option>
                    <option value="head_chef">Head Chef</option>
                    <option value="cook">Cook / Commis</option>
                    <option value="helper">Helper / Steward</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="tm-shift" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Shift
                  </label>
                  <select
                    id="tm-shift"
                    value={shift}
                    onChange={(e) => {
                      const v = e.target.value as ShiftLabel;
                      setShift(v);
                      if (v === 'Pagi') setShiftHours('07:00 - 15:00');
                      else if (v === 'Sore') setShiftHours('15:00 - 23:00');
                      else if (v === 'Malam') setShiftHours('23:00 - 07:00');
                      else setShiftHours('Off');
                    }}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  >
                    <option value="Pagi">Pagi</option>
                    <option value="Sore">Sore</option>
                    <option value="Malam">Malam</option>
                    <option value="Libur">Libur</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="tm-phone" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                  Nomor WA (Boleh 08xx, auto jadi 62)
                </label>
                <input
                  id="tm-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812-3456-7890"
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tm-hours" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Jam Kerja
                  </label>
                  <input
                    id="tm-hours"
                    value={shiftHours}
                    onChange={(e) => setShiftHours(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="tm-days" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Hari Kerja
                  </label>
                  <input
                    id="tm-days"
                    value={workDays}
                    onChange={(e) => setWorkDays(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-sm"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2.5 text-sm font-semibold text-[#473b66] dark:text-[#c9bfe2]">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="w-4 h-4 accent-[#7c3aed]"
                />
                Status Aktif di Jadwal
              </label>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold"
                >
                  Simpan Kru
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
