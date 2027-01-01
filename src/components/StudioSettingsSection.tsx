import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  DatabaseBackup,
  Download,
  Eye,
  EyeOff,
  FileJson,
  LayoutList,
  Lock,
  MessageSquareText,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Tags,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ActiveTab,
  BrandingConfig,
  CustomCategories,
  NavPreferences,
  WaTemplateKey,
  WaTemplates,
} from '../types/kitchen';
import {
  LOCKED_VISIBLE_TABS,
  sanitizeNavPrefs,
  validateBackupPayload,
  type BackupValidationResult,
} from '../utils/kitchenLogic';
import { ALL_NAV_TABS, DEFAULT_WA_TEMPLATES } from '../data/seedData';
import { NAV_LABELS } from './SidebarNav';
import { ImagePickerField } from './ImagePickerField';

interface StudioSettingsSectionProps {
  branding: BrandingConfig;
  categories: CustomCategories;
  navPrefs: NavPreferences;
  waTemplates: WaTemplates;
  onUpdateBranding: (next: BrandingConfig) => void;
  onUpdateCategories: (next: CustomCategories) => void;
  onUpdateNavPrefs: (next: NavPreferences) => void;
  onUpdateWaTemplates: (next: WaTemplates) => void;
  onExportBackup: () => void;
  onRestoreBackup: (dataObj: Record<string, unknown>, keepCurrentPins: boolean) => void;
  onSavedNotice: (msg: string) => void;
}

const TEMPLATE_META: Record<
  WaTemplateKey,
  { label: string; placeholders: string }
> = {
  shopping: {
    label: 'List Belanja',
    placeholders: '{{nama_resto}}, {{tanggal}}, {{isi}}, {{nama_user}}',
  },
  report: {
    label: 'Laporan Harian',
    placeholders: '{{nama_resto}}, {{tanggal}}, {{isi}}, {{nama_user}}',
  },
  handover: {
    label: 'Serah Terima Shift',
    placeholders: '{{nama_resto}}, {{tanggal}}, {{shift}}, {{isi}}, {{nama_user}}',
  },
  receipt: {
    label: 'Struk Kasir',
    placeholders: '{{nama_resto}}, {{slogan}}, {{kode_order}}, {{meja}}, {{tamu}}, {{tanggal}}, {{isi}}, {{footer}}',
  },
  crew: {
    label: 'Pesan ke Kru',
    placeholders: '{{nama_kru}}, {{nama_resto}}, {{tanggal}}, {{isi}}, {{nama_user}}',
  },
};

export const StudioSettingsSection: React.FC<StudioSettingsSectionProps> = ({
  branding,
  categories,
  navPrefs,
  waTemplates,
  onUpdateBranding,
  onUpdateCategories,
  onUpdateNavPrefs,
  onUpdateWaTemplates,
  onExportBackup,
  onRestoreBackup,
  onSavedNotice,
}) => {
  // Branding state
  const [appName, setAppName] = useState(branding.appName);
  const [slogan, setSlogan] = useState(branding.slogan);
  const [receiptFooter, setReceiptFooter] = useState(branding.receiptFooter || '');
  const [logoDataUrl, setLogoDataUrl] = useState(branding.logoDataUrl || '');

  // Categories state
  const [newMenuCat, setNewMenuCat] = useState('');
  const [newStorageCat, setNewStorageCat] = useState('');
  const [newExpenseCat, setNewExpenseCat] = useState('');

  // WA templates state
  const [activeTemplateKey, setActiveTemplateKey] = useState<WaTemplateKey>('shopping');
  const [templateDraft, setTemplateDraft] = useState(waTemplates.shopping);

  // Backup / Restore state
  const [restorePreview, setRestorePreview] = useState<BackupValidationResult | null>(null);
  const [keepPinsOnRestore, setKeepPinsOnRestore] = useState(true);
  const [restoreFilename, setRestoreFilename] = useState('');

  useEffect(() => {
    setAppName(branding.appName);
    setSlogan(branding.slogan);
    setReceiptFooter(branding.receiptFooter || '');
    setLogoDataUrl(branding.logoDataUrl || '');
  }, [branding]);

  useEffect(() => {
    setTemplateDraft(waTemplates[activeTemplateKey]);
  }, [activeTemplateKey, waTemplates]);

  const sanitizedNav = sanitizeNavPrefs(navPrefs, ALL_NAV_TABS);

  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    const next: BrandingConfig = {
      appName: appName.trim() || 'Kitchen Helper',
      slogan: slogan.trim() || 'Ops dapur rapi, cuan makin slay!',
      receiptFooter: (receiptFooter || '').trim() || 'Makasih udah order!',
      logoDataUrl: logoDataUrl.trim() || undefined,
    };
    onUpdateBranding(next);
    onSavedNotice(`Branding "${next.appName}" udah aktif di beranda, sidebar & struk!`);
  };

  const handleAddCategory = (group: keyof CustomCategories, rawValue: string, clear: () => void) => {
    const val = rawValue.trim();
    if (!val) return;
    if (categories[group].some((c) => c.toLowerCase() === val.toLowerCase())) {
      clear();
      return;
    }
    onUpdateCategories({ ...categories, [group]: [...categories[group], val] });
    clear();
    onSavedNotice(`Kategori "${val}" ditambahkan.`);
  };

  const handleRemoveCategory = (group: keyof CustomCategories, target: string) => {
    if (categories[group].length <= 1) return;
    onUpdateCategories({
      ...categories,
      [group]: categories[group].filter((c) => c !== target),
    });
  };

  const moveNavTab = (tab: ActiveTab, direction: -1 | 1) => {
    const order = [...sanitizedNav.order];
    const idx = order.indexOf(tab);
    const nextIdx = idx + direction;
    if (idx < 0 || nextIdx < 0 || nextIdx >= order.length) return;
    [order[idx], order[nextIdx]] = [order[nextIdx], order[idx]];
    onUpdateNavPrefs(sanitizeNavPrefs({ ...sanitizedNav, order }, ALL_NAV_TABS));
  };

  const toggleHideNavTab = (tab: ActiveTab) => {
    if (LOCKED_VISIBLE_TABS.includes(tab)) return;
    const isHidden = sanitizedNav.hidden.includes(tab);
    const nextHidden = isHidden
      ? sanitizedNav.hidden.filter((t) => t !== tab)
      : [...sanitizedNav.hidden, tab];
    onUpdateNavPrefs(sanitizeNavPrefs({ ...sanitizedNav, hidden: nextHidden }, ALL_NAV_TABS));
  };

  const handleSaveTemplate = () => {
    const next = { ...waTemplates, [activeTemplateKey]: templateDraft };
    onUpdateWaTemplates(next);
    onSavedNotice(`Template WA "${TEMPLATE_META[activeTemplateKey].label}" udah kesimpen.`);
  };

  const handleResetTemplate = () => {
    const def = DEFAULT_WA_TEMPLATES[activeTemplateKey];
    setTemplateDraft(def);
    onUpdateWaTemplates({ ...waTemplates, [activeTemplateKey]: def });
    onSavedNotice(`Template WA "${TEMPLATE_META[activeTemplateKey].label}" dibalikkin ke default.`);
  };

  const handlePickBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRestorePreview(validateBackupPayload(text));
    };
    reader.onerror = () => {
      setRestorePreview({ valid: false, error: 'Gagal membaca file backup dari perangkat.' });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-[#eee4ff] via-[#ffe2ea] to-[#def0ff] dark:from-[#2b1d4a] dark:via-[#3a162a] dark:to-[#162b47] border border-[#d6c2fc] dark:border-[#4b3582] p-5 sm:p-6">
        <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] flex items-center gap-2.5">
          <Palette className="w-6 h-6 text-[#5b2eff] dark:text-[#c4b5fd]" />
          <span>Studio Bebas Edit & Backup Data</span>
        </h2>
        <p className="text-sm text-[#473b66] dark:text-[#d5cdee] mt-1">
          Khusus Owner & Head Chef: atur nama/logo resto, kategori custom, urutan sidebar, template WA, plus backup/restore JSON.
        </p>
      </div>

      {/* A. Branding & Logo */}
      <section className="y2k-card rounded-3xl p-6 space-y-4">
        <h3 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
          A. Branding, Slogan & Logo Resto
        </h3>
        <form onSubmit={handleSaveBranding} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="studio-app-name"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Nama Brand / Resto
                </label>
                <input
                  id="studio-app-name"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="Contoh: Dapur Gen Z"
                  className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base font-semibold"
                />
              </div>
              <div>
                <label
                  htmlFor="studio-slogan"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Slogan Beranda & Struk
                </label>
                <input
                  id="studio-slogan"
                  value={slogan}
                  onChange={(e) => setSlogan(e.target.value)}
                  placeholder="Ops dapur rapi, cuan makin slay!"
                  className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                />
              </div>
              <div>
                <label
                  htmlFor="studio-footer"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Catatan Kaki Struk Kasir
                </label>
                <input
                  id="studio-footer"
                  value={receiptFooter}
                  onChange={(e) => setReceiptFooter(e.target.value)}
                  placeholder="Makasih udah order!"
                  className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-sm"
                />
              </div>
            </div>
            <div>
              <ImagePickerField
                label="Logo Brand (Galeri / Kamera / URL)"
                value={logoDataUrl}
                onChange={(nextUrl) => setLogoDataUrl(nextUrl || '')}
              />
            </div>
          </div>
          <button
            type="submit"
            className="min-h-[48px] px-6 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold text-sm inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            Simpan Branding
          </button>
        </form>
      </section>

      {/* B. Custom Categories */}
      <section className="y2k-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Tags className="w-5 h-5 text-[#059669] dark:text-[#6ee7b7]" />
          <h3 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
            B. Kategori Custom (Menu, Stok & Pengeluaran)
          </h3>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {(
            [
              {
                key: 'menu' as const,
                title: 'Kategori Menu',
                val: newMenuCat,
                setVal: setNewMenuCat,
                placeholder: 'Misal: Kopi Susu',
              },
              {
                key: 'storage' as const,
                title: 'Lokasi Simpan Stok',
                val: newStorageCat,
                setVal: setNewStorageCat,
                placeholder: 'Misal: Rak Bumbu',
              },
              {
                key: 'expense' as const,
                title: 'Kategori Pengeluaran',
                val: newExpenseCat,
                setVal: setNewExpenseCat,
                placeholder: 'Misal: Operasional',
              },
            ]
          ).map((col) => (
            <div
              key={col.key}
              className="rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] bg-[#faf8ff] dark:bg-[#140f24] p-4 space-y-3"
            >
              <p className="font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff]">{col.title}</p>
              <div className="flex gap-2">
                <input
                  value={col.val}
                  onChange={(e) => col.setVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCategory(col.key, col.val, () => col.setVal(''));
                    }
                  }}
                  placeholder={col.placeholder}
                  className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1b1530] px-3 text-sm text-[#1f1735] dark:text-[#f5f2ff]"
                />
                <button
                  type="button"
                  aria-label={`Tambah ${col.title}`}
                  onClick={() => handleAddCategory(col.key, col.val, () => col.setVal(''))}
                  className="min-h-[40px] px-3 rounded-xl bg-gradient-to-r from-[#059669] to-[#10b981] text-white font-bold text-xs inline-flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Tambah
                </button>
              </div>
              <ul className="space-y-1.5 max-h-52 overflow-y-auto">
                {categories[col.key].map((item) => (
                  <li
                    key={item}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-[#1d1633] border border-[#ece6f8] dark:border-[#2e254c] px-3 py-2 text-sm"
                  >
                    <span className="truncate font-semibold text-[#2c2047] dark:text-[#f1ecff]">
                      {item}
                    </span>
                    <button
                      type="button"
                      disabled={categories[col.key].length <= 1}
                      aria-label={`Hapus kategori ${item}`}
                      onClick={() => handleRemoveCategory(col.key, item)}
                      className="p-1.5 rounded-lg text-[#be123c] dark:text-[#fda4af] hover:bg-[#ffe2ea] dark:hover:bg-[#401528] disabled:opacity-30 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* C. Sidebar Reorder & Hide */}
      <section className="y2k-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <LayoutList className="w-5 h-5 text-[#5b2eff] dark:text-[#c4b5fd]" />
            <div>
              <h3 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                C. Urutan & Sembunyikan Menu Sidebar
              </h3>
              <p className="text-xs text-[#6b5f87] dark:text-[#9f93be]">
                Beranda dan Pengaturan selalu dikunci tampil agar navigasi tetap aman.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onUpdateNavPrefs({ order: [...ALL_NAV_TABS], hidden: [] });
              onSavedNotice('Urutan & visibilitas sidebar balik ke default.');
            }}
            className="min-h-[38px] px-3 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Urutan
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {sanitizedNav.order.map((tab, idx) => {
            const locked = LOCKED_VISIBLE_TABS.includes(tab);
            const hidden = sanitizedNav.hidden.includes(tab);
            return (
              <div
                key={tab}
                className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                  hidden
                    ? 'bg-[#f6f4fa]/70 dark:bg-[#140f24]/60 border-[#e7e2f2] dark:border-[#2a2146] opacity-70'
                    : 'bg-[#faf8ff] dark:bg-[#161029] border-[#dfd7f2] dark:border-[#342a54]'
                }`}
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="font-mono text-xs text-[#6b5f87] dark:text-[#9f93be] w-5">
                    {idx + 1}.
                  </span>
                  <span className={`font-bold text-sm truncate ${hidden ? 'line-through text-[#6b5f87]' : 'text-[#1f1735] dark:text-[#f5f2ff]'}`}>
                    {NAV_LABELS[tab]}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Naikkan ${NAV_LABELS[tab]}`}
                    disabled={idx === 0}
                    onClick={() => moveNavTab(tab, -1)}
                    className="w-8 h-8 rounded-lg hover:bg-[#eee4ff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center disabled:opacity-30"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Turunkan ${NAV_LABELS[tab]}`}
                    disabled={idx === sanitizedNav.order.length - 1}
                    onClick={() => moveNavTab(tab, 1)}
                    className="w-8 h-8 rounded-lg hover:bg-[#eee4ff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center disabled:opacity-30"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  {locked ? (
                    <span
                      title="Menu wajib tampil"
                      className="w-8 h-8 rounded-lg bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] flex items-center justify-center"
                    >
                      <Lock className="w-3.5 h-3.5" />
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label={hidden ? `Tampilkan ${NAV_LABELS[tab]}` : `Sembunyikan ${NAV_LABELS[tab]}`}
                      onClick={() => toggleHideNavTab(tab)}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        hidden
                          ? 'bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af]'
                          : 'bg-[#ddf8ee] dark:bg-[#0e352b] text-[#059669] dark:text-[#6ee7b7]'
                      }`}
                    >
                      {hidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* D. WA Message Templates */}
      <section className="y2k-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <MessageSquareText className="w-5 h-5 text-[#059669] dark:text-[#6ee7b7]" />
          <h3 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
            D. Template Pesan WhatsApp Otomatis
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(TEMPLATE_META) as WaTemplateKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTemplateKey(key)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border transition ${
                activeTemplateKey === key
                  ? 'bg-gradient-to-r from-[#059669] to-[#10b981] text-white border-[#059669]'
                  : 'bg-[#f6f3fc] dark:bg-[#221b38] border-[#e2daf3] dark:border-[#342a54] text-[#473b66] dark:text-[#c9bfe2]'
              }`}
            >
              {TEMPLATE_META[key].label}
            </button>
          ))}
        </div>
        <p className="text-xs text-[#5e527a] dark:text-[#b9afd4]">
          Placeholder tersedia:{' '}
          <span className="font-mono font-bold text-[#5b2eff] dark:text-[#c4b5fd]">
            {TEMPLATE_META[activeTemplateKey].placeholders}
          </span>
        </p>
        <textarea
          aria-label={`Isi template ${TEMPLATE_META[activeTemplateKey].label}`}
          rows={7}
          value={templateDraft}
          onChange={(e) => setTemplateDraft(e.target.value)}
          className="w-full rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] p-3.5 text-sm font-mono"
        />
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleSaveTemplate}
            className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] text-white font-bold text-sm inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            Simpan Template
          </button>
          <button
            type="button"
            onClick={handleResetTemplate}
            className="min-h-[44px] px-4 rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] inline-flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Default
          </button>
        </div>
      </section>

      {/* E. Backup & Restore JSON */}
      <section className="y2k-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <DatabaseBackup className="w-5 h-5 text-[#5b2eff] dark:text-[#c4b5fd]" />
          <div>
            <h3 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
              E. Backup & Restore Semua Data (JSON)
            </h3>
            <p className="text-xs text-[#6b5f87] dark:text-[#9f93be]">
              Simpan cadangan menu, stok, order, supplier, kategori, branding, dan pengaturan ke file JSON.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onExportBackup}
            className="min-h-[48px] px-5 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold text-sm inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Export Backup JSON
          </button>
          <label className="min-h-[48px] px-5 rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-[#faf8ff] dark:bg-[#221b38] hover:bg-[#eee4ff] dark:hover:bg-[#2b1d4a] text-[#1f1735] dark:text-[#f5f2ff] font-bold text-sm inline-flex items-center gap-2 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>Pilih File Restore (.json)</span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handlePickBackupFile}
            />
          </label>
        </div>

        {restorePreview && (
          <div
            className={`rounded-2xl border p-4 space-y-3 ${
              restorePreview.valid
                ? 'bg-[#ddf8ee]/70 dark:bg-[#0e352b]/70 border-[#a9e8cf] dark:border-[#1f6b56]'
                : 'bg-[#ffe2ea]/80 dark:bg-[#401528]/80 border-[#f9b6cb] dark:border-[#732f4f]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileJson className="w-5 h-5 shrink-0" />
                <p className="font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff]">
                  {restorePreview.valid
                    ? `File siap dipulihkan: ${restoreFilename || 'backup.json'}`
                    : `Backup ditolak: ${restorePreview.error}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRestorePreview(null)}
                className="text-xs font-bold underline"
              >
                Tutup
              </button>
            </div>

            {restorePreview.valid && restorePreview.summary && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-[#0b4a37] dark:text-[#c7f9e7]">
                  <span>Menu: <strong>{restorePreview.summary.recipes}</strong></span>
                  <span>Stok: <strong>{restorePreview.summary.stockItems}</strong></span>
                  <span>Order: <strong>{restorePreview.summary.orders}</strong></span>
                  <span>Prep: <strong>{restorePreview.summary.prepTasks}</strong></span>
                  <span>Supplier: <strong>{restorePreview.summary.suppliers}</strong></span>
                  <span>Belanja: <strong>{restorePreview.summary.purchaseLogs}</strong></span>
                  <span>Tim: <strong>{restorePreview.summary.staffMembers}</strong></span>
                  <span>Waste: <strong>{restorePreview.summary.wastes}</strong></span>
                </div>
                <label className="flex items-center gap-2 text-sm font-bold text-[#0b4a37] dark:text-[#c7f9e7] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keepPinsOnRestore}
                    onChange={(e) => setKeepPinsOnRestore(e.target.checked)}
                    className="w-4 h-4 accent-[#059669] rounded"
                  />
                  <span>Pertahankan PIN peran saat ini (disarankan)</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (restorePreview.data) {
                      onRestoreBackup(restorePreview.data, keepPinsOnRestore);
                      setRestorePreview(null);
                    }
                  }}
                  className="min-h-[44px] px-5 rounded-xl bg-[#059669] text-white font-bold text-sm inline-flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Pulihkan Data Sekarang
                </button>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
