import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  ClipboardList,
  History,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  TrendingUp,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ActivityLog,
  BrandingConfig,
  CustomCategories,
  KitchenConfig,
  NavPreferences,
  PushPreferences,
  RolePinMap,
  StaffProfile,
  UserRole,
  WaContact,
  WaContactCategory,
  WaTemplates,
} from '../types/kitchen';
import { playKitchenBell, speakIndonesian } from '../utils/sound';
import { canManageKitchen, isValidPinFormat } from '../utils/pinAuth';
import { isValidWaPhone, normalizeIndonesianPhone } from '../utils/kitchenLogic';
import { PinGateModal } from './PinGateModal';
import { PushSettingsCard } from './PushSettingsCard';
import { StudioSettingsSection } from './StudioSettingsSection';

interface SettingsViewProps {
  user: StaffProfile;
  config: KitchenConfig;
  branding: BrandingConfig;
  categories: CustomCategories;
  navPrefs: NavPreferences;
  waTemplates: WaTemplates;
  rolePins: RolePinMap;
  waContacts: WaContact[];
  activityLogs: ActivityLog[];
  theme: 'light' | 'dark';
  onChangeTheme: (next: 'light' | 'dark') => void;
  pushPrefs: PushPreferences;
  onUpdatePushPrefs: (next: PushPreferences) => void;
  onSendDailySummaryNow: () => void;
  simpleMode: boolean;
  soundEnabled: boolean;
  onChangeRole: (role: UserRole) => void;
  onUpdateRolePin: (role: UserRole, newPin: string) => Promise<void>;
  onUpdateProfileName: (name: string) => void;
  onUpdateConfig: (next: KitchenConfig) => void;
  onUpdateBranding: (next: BrandingConfig) => void;
  onUpdateCategories: (next: CustomCategories) => void;
  onUpdateNavPrefs: (next: NavPreferences) => void;
  onUpdateWaTemplates: (next: WaTemplates) => void;
  onExportBackup: () => void;
  onRestoreBackup: (dataObj: Record<string, unknown>, keepCurrentPins: boolean) => void;
  onAddWaContact: (contact: Omit<WaContact, 'id'>) => void;
  onUpdateWaContact: (contact: WaContact) => void;
  onDeleteWaContact: (id: string) => void;
  onClearActivityLogs: () => void;
  onToggleSimpleMode: () => void;
  onToggleSound: () => void;
  onResetDemoData: () => void;
  onLogout: () => void;
}

const ROLE_OPTIONS: {
  role: UserRole;
  title: string;
  subtitle: string;
  access: string;
  icon: React.ReactNode;
  activeClass: string;
  idleClass: string;
}[] = [
  {
    role: 'owner',
    title: 'Admin / Owner / Manager',
    subtitle: 'Full access edit/hapus, laporan & PIN',
    access: 'Semua data, kontak WA, jadwal tim & audit log',
    icon: <TrendingUp className="w-7 h-7" />,
    activeClass:
      'bg-gradient-to-br from-[#5b2eff] to-[#7c3aed] text-white border-[#5b2eff] shadow-md shadow-[#7c3aed]/20',
    idleClass:
      'bg-gradient-to-br from-[#eee4ff] to-[#e1d1ff] text-[#3d1c75] border-[#d3bdfd] hover:from-[#e6d8ff] hover:to-[#d7c2ff] dark:from-[#2b1d4a] dark:to-[#35235c] dark:text-[#e6dcff] dark:border-[#4b347d]',
  },
  {
    role: 'head_chef',
    title: 'Head Chef',
    subtitle: 'Kapten dapur, full edit operasional & PIN',
    access: 'Resep/HPP, stok, order, prep, reservasi/PO, waste & tim',
    icon: <ChefHat className="w-7 h-7" />,
    activeClass:
      'bg-gradient-to-br from-[#059669] to-[#0d9488] text-white border-[#059669] shadow-md shadow-emerald-600/20',
    idleClass:
      'bg-gradient-to-br from-[#ddf8ee] to-[#c9f2e4] text-[#0b4a37] border-[#b3e8d6] hover:from-[#cff3e6] hover:to-[#bcebd9] dark:from-[#0e352b] dark:to-[#114236] dark:text-[#c7f9e7] dark:border-[#1e5c4c]',
  },
  {
    role: 'cook',
    title: 'Cook / Commis',
    subtitle: 'Fokus masak order & eksekusi resep',
    access: 'Layar order (KDS), resep SOP & update stok cepat',
    icon: <UtensilsCrossed className="w-7 h-7" />,
    activeClass:
      'bg-gradient-to-br from-[#ea580c] to-[#f97316] text-white border-[#ea580c] shadow-md shadow-orange-600/20',
    idleClass:
      'bg-gradient-to-br from-[#ffe8dc] to-[#ffd9c7] text-[#63250b] border-[#f9c9b1] hover:from-[#ffdfd0] hover:to-[#ffceb6] dark:from-[#3d2116] dark:to-[#4a291a] dark:text-[#ffe0cf] dark:border-[#693a24]',
  },
  {
    role: 'helper',
    title: 'Helper / Steward',
    subtitle: 'Tampilan simpel buat tugas harian sat-set',
    access: 'Reservasi & PO, ceklis prep, serah terima & waste',
    icon: <ClipboardList className="w-7 h-7" />,
    activeClass:
      'bg-gradient-to-br from-[#2563eb] to-[#0284c7] text-white border-[#2563eb] shadow-md shadow-blue-600/20',
    idleClass:
      'bg-gradient-to-br from-[#def0ff] to-[#cce5ff] text-[#0f3766] border-[#b6d8fb] hover:from-[#d1e9ff] hover:to-[#bddcff] dark:from-[#162b47] dark:to-[#1b3557] dark:text-[#d2e9ff] dark:border-[#294c78]',
  },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  config,
  branding,
  categories,
  navPrefs,
  waTemplates,
  rolePins,
  waContacts,
  activityLogs,
  theme,
  onChangeTheme,
  pushPrefs,
  onUpdatePushPrefs,
  onSendDailySummaryNow,
  simpleMode,
  soundEnabled,
  onChangeRole,
  onUpdateRolePin,
  onUpdateProfileName,
  onUpdateConfig,
  onUpdateBranding,
  onUpdateCategories,
  onUpdateNavPrefs,
  onUpdateWaTemplates,
  onExportBackup,
  onRestoreBackup,
  onAddWaContact,
  onUpdateWaContact,
  onDeleteWaContact,
  onClearActivityLogs,
  onToggleSimpleMode,
  onToggleSound,
  onResetDemoData,
  onLogout,
}) => {
  const canManage = canManageKitchen(user.role);
  const [nameInput, setNameInput] = useState(user.name);
  const [kitchenName, setKitchenName] = useState(config.name);
  const [shiftStart, setShiftStart] = useState(config.shiftStart);
  const [shiftEnd, setShiftEnd] = useState(config.shiftEnd);
  const [headChefPhone, setHeadChefPhone] = useState(config.headChefPhone);
  const [dailyRevenueTarget, setDailyRevenueTarget] = useState(
    config.dailyRevenueTarget || 1500000
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // PIN gate when switching roles
  const [pendingRole, setPendingRole] = useState<UserRole | null>(null);

  // PIN editor state (Owner / Head Chef)
  const [pinTargetRole, setPinTargetRole] = useState<UserRole>('owner');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');

  // WA Contact CRUD state
  const [showWaModal, setShowWaModal] = useState(false);
  const [editingWa, setEditingWa] = useState<WaContact | null>(null);
  const [waName, setWaName] = useState('');
  const [waPhone, setWaPhone] = useState('');
  const [waCat, setWaCat] = useState<WaContactCategory>('Supplier');
  const [waNote, setWaNote] = useState('');
  const [confirmDeleteWaId, setConfirmDeleteWaId] = useState<string | null>(null);

  // Activity log filter
  const [logFilter, setLogFilter] = useState<string>('Semua');
  const [confirmClearLog, setConfirmClearLog] = useState(false);

  useEffect(() => {
    setNameInput(user.name);
  }, [user.name]);

  useEffect(() => {
    setKitchenName(config.name);
    setShiftStart(config.shiftStart);
    setShiftEnd(config.shiftEnd);
    setHeadChefPhone(config.headChefPhone);
    setDailyRevenueTarget(config.dailyRevenueTarget || 1500000);
  }, [config]);

  useEffect(() => {
    if (!showWaModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowWaModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showWaModal]);

  const showSaved = (msg: string) => {
    setSavedMsg(msg);
    window.setTimeout(() => {
      setSavedMsg((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  const handleSaveKitchen = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = kitchenName.trim() || config.name;
    const cleanedPhone = normalizeIndonesianPhone(headChefPhone) || config.headChefPhone;
    const safeTarget = Math.max(50000, Math.round(Number(dailyRevenueTarget) || 1500000));
    onUpdateConfig({
      ...config,
      name: cleanedName,
      shiftStart: shiftStart || '07:00',
      shiftEnd: shiftEnd || '15:00',
      headChefPhone: cleanedPhone,
      dailyRevenueTarget: safeTarget,
    });
    setDailyRevenueTarget(safeTarget);
    setHeadChefPhone(cleanedPhone);
    showSaved(`Mantap! Setting dapur & WA (+${cleanedPhone}) udah kesimpen.`);
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    onUpdateProfileName(trimmed);
    showSaved(`Sip! Namamu sekarang "${trimmed}".`);
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPinFormat(newPin)) {
      setPinError('PIN wajib 4 sampai 6 angka ya!');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('Konfirmasi PIN belum sama nih.');
      return;
    }
    setPinError('');
    await onUpdateRolePin(pinTargetRole, newPin);
    const label = ROLE_OPTIONS.find((r) => r.role === pinTargetRole)?.title || pinTargetRole;
    setNewPin('');
    setConfirmPin('');
    showSaved(`PIN baru buat ${label} udah aktif & terenkripsi!`);
  };

  const handleWaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!waName.trim() || !isValidWaPhone(waPhone)) return;
    const payload = {
      name: waName.trim(),
      phone: normalizeIndonesianPhone(waPhone),
      category: waCat,
      note: waNote.trim() || undefined,
    };
    if (editingWa) {
      onUpdateWaContact({ ...editingWa, ...payload });
      showSaved(`Kontak WA "${payload.name}" diperbarui!`);
    } else {
      onAddWaContact(payload);
      showSaved(`Kontak WA "${payload.name}" ditambahkan!`);
    }
    setShowWaModal(false);
  };

  const activeRoleInfo = ROLE_OPTIONS.find((r) => r.role === user.role) || ROLE_OPTIONS[1];
  const pendingRoleInfo = ROLE_OPTIONS.find((r) => r.role === pendingRole);
  const logModules = ['Semua', ...Array.from(new Set(activityLogs.map((l) => l.module)))];
  const visibleLogs =
    logFilter === 'Semua'
      ? activityLogs
      : activityLogs.filter((l) => l.module === logFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] flex items-center gap-3">
            <Settings className="w-8 h-8 text-[#5b2eff] dark:text-[#c4b5fd] shrink-0" />
            <span>Pengaturan, PIN & Kontak WA</span>
          </h1>
          <p className="text-base text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Ganti tema, pindah peran pakai PIN, kelola buku kontak WA, dan pantau riwayat aktivitas.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="min-h-[48px] px-5 rounded-2xl y2k-card hover:bg-[#ffe2ea] dark:hover:bg-[#3a162a] text-[#2c2047] dark:text-[#f1ecff] font-bold text-base inline-flex items-center justify-center gap-2 shrink-0 transition"
        >
          <LogOut className="w-5 h-5" />
          <span>Keluar / Ganti Akun</span>
        </button>
      </div>

      {savedMsg && (
        <div
          role="status"
          className="rounded-2xl bg-[#ddf8ee] dark:bg-[#10382e] border border-[#ace3ce] dark:border-[#1f5c4c] p-4 text-base font-bold text-[#0b4a37] dark:text-[#b7f4df] flex items-center gap-3"
        >
          <CheckCircle2 className="w-6 h-6 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* 1. Role Switcher (PIN Protected) */}
      <section className="y2k-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
              1. Ganti Peran / Mode Akses (Pakai PIN)
            </h2>
            <p className="text-sm sm:text-base text-[#5e527a] dark:text-[#b9afd4] mt-0.5">
              Lagi aktif sebagai:{' '}
              <strong className="text-[#5b2eff] dark:text-[#c4b5fd]">{activeRoleInfo.title}</strong>
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0b664b] dark:text-[#7ef2c9]">
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <span>{user.authMode === 'google' ? 'Akun Google' : 'Mode Lokal · PIN Aktif'}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {ROLE_OPTIONS.map((opt) => {
            const isActive = user.role === opt.role;
            return (
              <button
                key={opt.role}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  if (isActive) return;
                  setPendingRole(opt.role);
                }}
                className={`text-left rounded-2xl border p-5 transition active:scale-[0.99] flex items-start gap-4 min-h-[104px] ${
                  isActive ? opt.activeClass : opt.idleClass
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                    isActive ? 'bg-white/20 text-white' : 'bg-white/75 dark:bg-black/20'
                  }`}
                >
                  {opt.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-display text-lg font-extrabold leading-snug">{opt.title}</p>
                    {isActive ? (
                      <span className="text-xs font-extrabold uppercase tracking-wide underline underline-offset-4">
                        Aktif
                      </span>
                    ) : (
                      <Lock className="w-4 h-4 opacity-70" />
                    )}
                  </div>
                  <p className={`text-sm font-semibold mt-0.5 ${isActive ? 'text-white/95' : 'opacity-90'}`}>
                    {opt.subtitle}
                  </p>
                  <p className={`text-xs mt-1 ${isActive ? 'text-white/85' : 'opacity-75'}`}>
                    {opt.access}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Manage Role PINs (Owner & Head Chef Only) */}
      {canManage && (
        <section className="y2k-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#eee4ff] to-[#def0ff] dark:from-[#2b1d4a] dark:to-[#162b47] text-[#5b2eff] dark:text-[#c4b5fd] flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                Atur PIN Tiap Peran
              </h2>
              <p className="text-sm text-[#5e527a] dark:text-[#b9afd4]">
                Khusus Owner & Head Chef. Ganti PIN 4–6 angka kapan saja (disimpan terenkripsi).
              </p>
            </div>
          </div>

          <form onSubmit={handleSavePin} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label htmlFor="pin-role-sel" className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                Pilih Peran
              </label>
              <select
                id="pin-role-sel"
                value={pinTargetRole}
                onChange={(e) => {
                  setPinTargetRole(e.target.value as UserRole);
                  setPinError('');
                }}
                className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm font-bold"
              >
                <option value="owner">Admin / Owner</option>
                <option value="head_chef">Head Chef</option>
                <option value="cook">Cook / Commis</option>
                <option value="helper">Helper / Steward</option>
              </select>
            </div>
            <div>
              <label htmlFor="pin-new" className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                PIN Baru (4–6 angka)
              </label>
              <input
                id="pin-new"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={newPin}
                onChange={(e) => {
                  setNewPin(e.target.value.replace(/\D/g, ''));
                  setPinError('');
                }}
                placeholder="Contoh: 2580"
                className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-mono"
              />
            </div>
            <div>
              <label htmlFor="pin-confirm" className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                Ulangi PIN Baru
              </label>
              <input
                id="pin-confirm"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={confirmPin}
                onChange={(e) => {
                  setConfirmPin(e.target.value.replace(/\D/g, ''));
                  setPinError('');
                }}
                placeholder="Ketik ulang PIN"
                className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-mono"
              />
            </div>
            <button
              type="submit"
              className="min-h-[48px] px-5 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              Simpan PIN
            </button>
          </form>
          {pinError && (
            <p className="text-sm font-bold text-[#be123c] dark:text-[#fda4af]">{pinError}</p>
          )}
          <div className="flex flex-wrap gap-3 text-xs text-[#6b5f87] dark:text-[#9f93be]">
            {ROLE_OPTIONS.map((opt) => (
              <span key={opt.role}>
                {opt.title}:{' '}
                <strong className={rolePins[opt.role].isCustom ? 'text-[#059669] dark:text-[#6ee7b7]' : 'text-[#c2410c] dark:text-[#fdba74]'}>
                  {rolePins[opt.role].isCustom ? 'PIN Kustom' : 'PIN Awal'}
                </strong>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* 3. Multi-Contact WA Book */}
      <section className="y2k-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] flex items-center gap-2">
              <MessageCircle className="w-6 h-6 text-[#059669] dark:text-[#6ee7b7]" />
              Buku Kontak WhatsApp ({waContacts.length})
            </h2>
            <p className="text-sm text-[#5e527a] dark:text-[#b9afd4]">
              Input format bebas (08xx / +62xx) otomatis dirapihin jadi 628xx biar WA lancar!
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingWa(null);
              setWaName('');
              setWaPhone('');
              setWaCat('Supplier');
              setWaNote('');
              setShowWaModal(true);
            }}
            className="min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] text-white font-bold text-sm inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Tambah Kontak WA
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {waContacts.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] bg-[#faf8ff] dark:bg-[#140f24] p-4 flex items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff] truncate">
                  {c.name}
                </p>
                <p className="text-xs font-mono text-[#059669] dark:text-[#6ee7b7] mt-0.5">
                  +{normalizeIndonesianPhone(c.phone)}
                </p>
                <p className="text-xs text-[#6b5f87] dark:text-[#9f93be] mt-0.5">
                  {c.category} {c.note ? `· ${c.note}` : ''}
                </p>
              </div>
              {canManage && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Edit ${c.name}`}
                    onClick={() => {
                      setEditingWa(c);
                      setWaName(c.name);
                      setWaPhone(c.phone);
                      setWaCat(c.category);
                      setWaNote(c.note || '');
                      setShowWaModal(true);
                    }}
                    className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-[#eee4ff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {confirmDeleteWaId === c.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteWaContact(c.id);
                        setConfirmDeleteWaId(null);
                      }}
                      className="min-h-[34px] px-2 rounded-lg bg-[#e11d48] text-white text-xs font-bold"
                    >
                      Hapus
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Hapus ${c.name}`}
                      onClick={() => setConfirmDeleteWaId(c.id)}
                      className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-[#ffe2ea] dark:hover:bg-[#401528] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Account Profile */}
        <section className="y2k-card rounded-3xl p-6 space-y-4">
          <h2 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
            2. Profil Kamu
          </h2>
          <div className="flex items-center gap-4">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover border border-[#e3dbf5] dark:border-[#342a54] shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#e2d4ff] to-[#cde7ff] dark:from-[#35235c] dark:to-[#1d395e] text-[#3d1c75] dark:text-[#dfd0ff] font-extrabold text-xl flex items-center justify-center shrink-0">
                {user.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-lg font-extrabold text-[#1f1735] dark:text-[#f5f2ff] truncate">
                {user.name}
              </p>
              <p className="text-sm text-[#5e527a] dark:text-[#b9afd4] truncate">
                {user.email || 'Tanpa email'}
              </p>
              <p className="text-xs font-bold text-[#5b2eff] dark:text-[#c4b5fd] mt-0.5">
                Peran: {activeRoleInfo.title}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveName} className="space-y-3 pt-2">
            <label
              htmlFor="set-user-name"
              className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2]"
            >
              Nama Tampilan
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="set-user-name"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Nama keren kamu"
                className="flex-1 min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
              />
              <button
                type="submit"
                className="min-h-[48px] px-5 rounded-2xl bg-[#1f1735] dark:bg-[#f1ecff] hover:opacity-90 text-white dark:text-[#1f1735] font-bold text-base inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                Simpan Nama
              </button>
            </div>
          </form>
        </section>

        {/* Theme + Preferences + Audio */}
        <section className="y2k-card rounded-3xl p-6 space-y-4">
          <h2 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
            3. Tema Layar & Suara
          </h2>

          <div className="space-y-2">
            <p className="text-sm font-bold text-[#473b66] dark:text-[#c9bfe2]">
              Pilih Vibe Warna Layar
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={theme === 'light'}
                onClick={() => {
                  onChangeTheme('light');
                  showSaved('Mode Terang Pastel aktif!');
                }}
                className={`min-h-[52px] px-4 rounded-2xl border font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition ${
                  theme === 'light'
                    ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white border-[#5b2eff]'
                    : 'bg-[#f6f3fc] dark:bg-[#221b38] border-[#e2daf3] dark:border-[#342a54] text-[#3b3054] dark:text-[#d5cdee] hover:bg-[#eee8fb]'
                }`}
              >
                <Sun className="w-5 h-5" />
                <span>Terang</span>
              </button>
              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => {
                  onChangeTheme('dark');
                  showSaved('Mode Gelap Midnight Pastel aktif!');
                }}
                className={`min-h-[52px] px-4 rounded-2xl border font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition ${
                  theme === 'dark'
                    ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white border-[#5b2eff]'
                    : 'bg-[#f6f3fc] dark:bg-[#221b38] border-[#e2daf3] dark:border-[#342a54] text-[#3b3054] dark:text-[#d5cdee] hover:bg-[#eee8fb]'
                }`}
              >
                <Moon className="w-5 h-5" />
                <span>Gelap</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onToggleSound}
              className={`w-full min-h-[52px] px-4 rounded-2xl border font-bold text-base flex items-center justify-between gap-3 transition ${
                soundEnabled
                  ? 'bg-[#ddf8ee] dark:bg-[#10382e] border-[#ace3ce] dark:border-[#1f5c4c] text-[#0b4a37] dark:text-[#b7f4df]'
                  : 'bg-[#f4f1fb] dark:bg-[#221b38] border-[#e2daf3] dark:border-[#342a54] text-[#4c3e6b] dark:text-[#c9bfe2]'
              }`}
            >
              <span className="flex items-center gap-3">
                {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                <span>Alarm Order Masuk</span>
              </span>
              <span className="text-sm font-extrabold">{soundEnabled ? 'ON' : 'MUTE'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleSimpleMode}
              className={`w-full min-h-[52px] px-4 rounded-2xl border font-bold text-base flex items-center justify-between gap-3 transition ${
                simpleMode
                  ? 'bg-[#1f1735] dark:bg-[#f1ecff] border-[#1f1735] dark:border-[#f1ecff] text-white dark:text-[#1f1735]'
                  : 'bg-[#f4f1fb] dark:bg-[#221b38] border-[#e2daf3] dark:border-[#342a54] text-[#3b3054] dark:text-[#d5cdee]'
              }`}
            >
              <span className="flex items-center gap-3">
                <SlidersHorizontal className="w-5 h-5" />
                <span>Mode Simpel (Menu Ringkas)</span>
              </span>
              <span className="text-sm font-extrabold">{simpleMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playKitchenBell('new_order');
                speakIndonesian('Tes alarm dapur, gaspol masak!');
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl border border-[#b6d8fb] dark:border-[#294c78] bg-[#def0ff] dark:bg-[#162b47] hover:bg-[#cde6ff] dark:hover:bg-[#1d395e] text-[#0f3766] dark:text-[#d2e9ff] font-bold text-base inline-flex items-center justify-center gap-2 transition"
            >
              <Volume2 className="w-5 h-5" />
              <span>Tes Bunyi Alarm</span>
            </button>
          </div>
        </section>
      </div>

      {/* Web Push Notifications (Closed browser / Locked phone via Netlify VAPID) */}
      <PushSettingsCard
        role={user.role}
        pushPrefs={pushPrefs}
        onUpdatePushPrefs={onUpdatePushPrefs}
        onSendDailySummaryNow={onSendDailySummaryNow}
        onSavedNotice={showSaved}
      />

      {/* Kitchen & Shift Settings */}
      <section className="y2k-card rounded-3xl p-6 space-y-4">
        <h2 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
          4. Setting Dapur & Shift
        </h2>
        <form onSubmit={handleSaveKitchen} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="set-kitchen-name"
                className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
              >
                Nama Dapur / Restoran
              </label>
              <input
                id="set-kitchen-name"
                value={kitchenName}
                onChange={(e) => setKitchenName(e.target.value)}
                className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
              />
            </div>
            <div>
              <label
                htmlFor="set-wa-phone"
                className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
              >
                Nomor WA Utama (08xx auto jadi 62)
              </label>
              <input
                id="set-wa-phone"
                value={headChefPhone}
                onChange={(e) => setHeadChefPhone(e.target.value)}
                placeholder="0812-3456-7890"
                className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="set-shift-start" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                Jam Mulai Shift
              </label>
              <input
                id="set-shift-start"
                type="time"
                value={shiftStart}
                onChange={(e) => setShiftStart(e.target.value)}
                className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
              />
            </div>
            <div>
              <label htmlFor="set-shift-end" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                Jam Selesai Shift
              </label>
              <input
                id="set-shift-end"
                type="time"
                value={shiftEnd}
                onChange={(e) => setShiftEnd(e.target.value)}
                className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
              />
            </div>
            <div>
              <label htmlFor="set-target-omzet" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                Target Omzet Harian (Rp)
              </label>
              <input
                id="set-target-omzet"
                type="number"
                min={50000}
                step={50000}
                value={dailyRevenueTarget}
                onChange={(e) => setDailyRevenueTarget(Number(e.target.value))}
                className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              className="min-h-[52px] px-6 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:opacity-95 text-white font-bold text-base inline-flex items-center justify-center gap-2 transition"
            >
              <Save className="w-5 h-5" />
              <span>Simpan Setting Dapur</span>
            </button>

            {canManage && (!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[48px] px-5 rounded-2xl border border-[#f8b9cb] dark:border-rose-800 bg-[#ffe2ea] dark:bg-rose-950/50 hover:bg-[#ffd0dd] dark:hover:bg-rose-900/60 text-[#7a1230] dark:text-rose-100 font-bold text-sm inline-flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset Data Contoh</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#221b38] font-bold text-sm text-[#3b3054] dark:text-[#d5cdee]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetDemoData();
                    setConfirmReset(false);
                    showSaved('Sip, semua data udah balik fresh ke contoh awal!');
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#e11d48] hover:opacity-90 text-white font-bold text-sm"
                >
                  Ya, Reset Aja
                </button>
              </div>
            ))}
          </div>
        </form>
      </section>

      {/* Studio Bebas Edit & Backup JSON (Owner & Head Chef Only) */}
      {canManage && (
        <StudioSettingsSection
          branding={branding}
          categories={categories}
          navPrefs={navPrefs}
          waTemplates={waTemplates}
          onUpdateBranding={onUpdateBranding}
          onUpdateCategories={onUpdateCategories}
          onUpdateNavPrefs={onUpdateNavPrefs}
          onUpdateWaTemplates={onUpdateWaTemplates}
          onExportBackup={onExportBackup}
          onRestoreBackup={onRestoreBackup}
          onSavedNotice={showSaved}
        />
      )}

      {/* 5. Activity Log (Audit Trail) */}
      <section className="y2k-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] flex items-center gap-2">
              <History className="w-6 h-6 text-[#5b2eff] dark:text-[#c4b5fd]" />
              Riwayat Aktivitas Tim ({visibleLogs.length})
            </h2>
            <p className="text-sm text-[#5e527a] dark:text-[#b9afd4]">
              Mencatat otomatis siapa tambah, edit, hapus, ganti peran, atau kirim WA.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter modul log"
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-xs font-bold"
            >
              {logModules.map((mod) => (
                <option key={mod} value={mod}>
                  {mod}
                </option>
              ))}
            </select>
            {canManage && (!confirmClearLog ? (
              <button
                type="button"
                onClick={() => setConfirmClearLog(true)}
                className="min-h-[40px] px-3 rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] text-xs font-bold"
              >
                Bersihkan Log
              </button>
            ) : (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmClearLog(false)}
                  className="min-h-[40px] px-3 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearActivityLogs();
                    setConfirmClearLog(false);
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-[#e11d48] text-white text-xs font-bold"
                >
                  Ya, Hapus
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[#f2ecff] dark:divide-[#261f40]">
          {visibleLogs.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#6b5f87] dark:text-[#9f93be]">
              Belum ada aktivitas yang tercatat nih.
            </p>
          ) : (
            visibleLogs.slice(0, 40).map((log) => {
              const t = new Date(log.timestampMs).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              });
              const d = new Date(log.timestampMs).toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'short',
              });
              return (
                <div key={log.id} className="py-3 flex items-start justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-[#1f1735] dark:text-[#f5f2ff]">
                      <strong>{log.actorName}</strong>{' '}
                      <span className="text-xs font-bold text-[#5b2eff] dark:text-[#c4b5fd] uppercase">
                        [{log.module} · {log.action}]
                      </span>{' '}
                      {log.detail}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#6b5f87] dark:text-[#9f93be] shrink-0 tabular-nums">
                    {d} {t}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* PIN Gate for Role Switching */}
      {pendingRole && pendingRoleInfo && (
        <PinGateModal
          open={Boolean(pendingRole)}
          targetRole={pendingRole}
          targetLabel={pendingRoleInfo.title}
          pinRecord={rolePins[pendingRole]}
          title={`PIN Pindah ke ${pendingRoleInfo.title}`}
          subtitle="Masukkan PIN 4–6 angka peran tujuan untuk melanjutkan"
          onSuccess={() => {
            const role = pendingRole;
            setPendingRole(null);
            onChangeRole(role);
            showSaved(`Mantap! Mode kamu sekarang ${pendingRoleInfo.title}.`);
          }}
          onCancel={() => setPendingRole(null)}
        />
      )}

      {/* Add / Edit WA Contact Modal */}
      {showWaModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowWaModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                {editingWa ? 'Edit Kontak WA' : 'Tambah Kontak WA'}
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowWaModal(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleWaSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="wac-name" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                  Nama Kontak
                </label>
                <input
                  id="wac-name"
                  required
                  value={waName}
                  onChange={(e) => setWaName(e.target.value)}
                  placeholder="Contoh: Supplier Ayam Segar"
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                />
              </div>
              <div>
                <label htmlFor="wac-phone" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                  Nomor WA (08xx / +62xx)
                </label>
                <input
                  id="wac-phone"
                  required
                  type="tel"
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  placeholder="0812-3456-7890"
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-mono"
                />
                {waPhone && (
                  <p className={`text-xs mt-1 font-mono ${isValidWaPhone(waPhone) ? 'text-[#059669] dark:text-[#6ee7b7]' : 'text-[#be123c] dark:text-[#fda4af]'}`}>
                    {isValidWaPhone(waPhone)
                      ? `Format WA: +${normalizeIndonesianPhone(waPhone)} ✓`
                      : 'Nomor belum valid (min 9 digit)'}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wac-cat" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Kategori
                  </label>
                  <select
                    id="wac-cat"
                    value={waCat}
                    onChange={(e) => setWaCat(e.target.value as WaContactCategory)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  >
                    {(['Head Chef', 'Owner', 'Supplier', 'Kasir', 'Tim', 'Lainnya'] as const).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="wac-note" className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                    Catatan
                  </label>
                  <input
                    id="wac-note"
                    value={waNote}
                    onChange={(e) => setWaNote(e.target.value)}
                    placeholder="Opsional"
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWaModal(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!isValidWaPhone(waPhone)}
                  className="flex-1 min-h-[50px] rounded-xl bg-gradient-to-r from-[#059669] to-[#10b981] text-white font-bold disabled:opacity-40"
                >
                  Simpan Kontak
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
