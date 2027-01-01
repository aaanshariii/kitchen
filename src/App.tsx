import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { AlertTriangle, ArrowLeft, BellRing, CheckCircle2, Menu, Search, WifiOff, X } from 'lucide-react';
import { auth, googleProvider, isFirebaseReady, testConnection } from './lib/firebase';
import type {
  ActiveTab,
  ActivityAction,
  ActivityLog,
  BrandingConfig,
  ChecklistPhase,
  CustomCategories,
  DiningTable,
  ExpenseRecord,
  FoodWasteRecord,
  HandoverNote,
  KitchenAlertToast,
  KitchenConfig,
  KitchenOrder,
  NavPreferences,
  PrepTask,
  PreOrder,
  PurchaseLog,
  PushChannelKey,
  PushPreferences,
  Recipe,
  RolePinMap,
  SalesHistoryPoint,
  ShiftChecklistItem,
  StaffMember,
  StaffProfile,
  StockItem,
  Supplier,
  TableReservation,
  UserRole,
  WaContact,
  WaTemplates,
} from './types/kitchen';
import {
  ALL_NAV_TABS,
  CHEF_AVATAR_URL,
  DEFAULT_BRANDING,
  DEFAULT_CUSTOM_CATEGORIES,
  DEFAULT_NAV_PREFERENCES,
  DEFAULT_PUSH_PREFERENCES,
  DEFAULT_WA_TEMPLATES,
  INITIAL_CONFIG,
  createSeedActivityLogs,
  createSeedChecklists,
  createSeedExpenses,
  createSeedHandoverNotes,
  createSeedHistory,
  createSeedOrders,
  createSeedPreOrders,
  createSeedPrepTasks,
  createSeedPurchaseLogs,
  createSeedRecipes,
  createSeedReservations,
  createSeedStaffMembers,
  createSeedStock,
  createSeedSuppliers,
  createSeedTables,
  createSeedWaContacts,
  createSeedWaste,
  getTodayStr,
} from './data/seedData';
import {
  buildPushPayload,
  calculateMaxServablePortions,
  calculateNetProfitLoss,
  calculatePosTotals,
  deductStockForOrder,
  formatRupiah,
  getStockStatus,
  isOrderOverdue,
  normalizeIndonesianPhone,
  renderWaTemplate,
  sanitizeNavPrefs,
} from './utils/kitchenLogic';
import { canManageKitchen, createDefaultRolePins, createPinRecord } from './utils/pinAuth';
import { dispatchKitchenPush } from './utils/pushNotifications';
import { playKitchenBell, speakIndonesian, unlockKitchenAudio } from './utils/sound';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { NAV_LABELS, SidebarNav } from './components/SidebarNav';
import { DashboardView } from './components/DashboardView';
import { MenuPosView, type PosCheckoutPayload } from './components/MenuPosView';
import { TablesView } from './components/TablesView';
import { SuppliersView } from './components/SuppliersView';
import { BookingsView } from './components/BookingsView';
import { StockView } from './components/StockView';
import { PrepListView } from './components/PrepListView';
import { RecipesView } from './components/RecipesView';
import { KitchenDisplayView } from './components/KitchenDisplayView';
import { FoodWasteView } from './components/FoodWasteView';
import { ReportsView } from './components/ReportsView';
import { TeamView } from './components/TeamView';
import { HandoverView } from './components/HandoverView';
import { GuideView } from './components/GuideView';
import { SettingsView } from './components/SettingsView';
import { WaShareModal } from './components/WaShareModal';
import { ReceiptModal } from './components/ReceiptModal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { UnitShoppingModal } from './components/UnitShoppingModal';

const STORAGE_KEY = 'kitchen_helper_state_v1';
const USER_KEY = 'kitchen_helper_user_v1';
const LOGGED_OUT_KEY = 'kitchen_helper_logged_out_v1';
const THEME_KEY = 'kitchen_helper_theme_v1';

const VALID_TABS: ReadonlySet<ActiveTab> = new Set<ActiveTab>([
  'dashboard',
  'pos',
  'tables',
  'bookings',
  'prep',
  'stock',
  'recipes',
  'kds',
  'waste',
  'reports',
  'team',
  'handover',
  'suppliers',
  'guide',
  'settings',
]);

const ROLE_DISPLAY_NAMES: Record<UserRole, string> = {
  owner: 'Admin / Owner / Manager',
  head_chef: 'Head Chef',
  cook: 'Cook / Commis',
  helper: 'Helper / Steward',
};

function safeReadStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore private mode / quota errors
  }
}

function safeRemoveStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore private mode errors
  }
}

function readTabFromHash(): ActiveTab {
  if (typeof window === 'undefined') return 'dashboard';
  const raw = window.location.hash.replace(/^#/, '').trim() as ActiveTab;
  return VALID_TABS.has(raw) ? raw : 'dashboard';
}

interface PersistedState {
  config: KitchenConfig;
  branding: BrandingConfig;
  categories: CustomCategories;
  navPrefs: NavPreferences;
  waTemplates: WaTemplates;
  suppliers: Supplier[];
  purchaseLogs: PurchaseLog[];
  stockItems: StockItem[];
  recipes: Recipe[];
  orders: KitchenOrder[];
  prepTasks: PrepTask[];
  reservations: TableReservation[];
  preOrders: PreOrder[];
  wastes: FoodWasteRecord[];
  expenses: ExpenseRecord[];
  salesHistory: SalesHistoryPoint[];
  staffMembers: StaffMember[];
  waContacts: WaContact[];
  checklists: ShiftChecklistItem[];
  handoverNotes: HandoverNote[];
  activityLogs: ActivityLog[];
  rolePins: RolePinMap;
  diningTables: DiningTable[];
  pushPrefs: PushPreferences;
}

function mergeRolePins(candidate?: Partial<RolePinMap>): RolePinMap {
  const defaults = createDefaultRolePins();
  if (!candidate) return defaults;
  return {
    owner: candidate.owner?.hash && candidate.owner?.salt ? candidate.owner : defaults.owner,
    head_chef:
      candidate.head_chef?.hash && candidate.head_chef?.salt
        ? candidate.head_chef
        : defaults.head_chef,
    cook: candidate.cook?.hash && candidate.cook?.salt ? candidate.cook : defaults.cook,
    helper: candidate.helper?.hash && candidate.helper?.salt ? candidate.helper : defaults.helper,
  };
}

function mergeCategories(candidate?: Partial<CustomCategories>): CustomCategories {
  const clean = (arr: unknown, fallback: string[]) =>
    Array.isArray(arr) && arr.length > 0
      ? arr.map((x) => String(x).trim()).filter(Boolean)
      : [...fallback];
  return {
    menu: clean(candidate?.menu, DEFAULT_CUSTOM_CATEGORIES.menu),
    storage: clean(candidate?.storage, DEFAULT_CUSTOM_CATEGORIES.storage),
    expense: clean(candidate?.expense, DEFAULT_CUSTOM_CATEGORIES.expense),
  };
}

function mergeWaTemplates(candidate?: Partial<WaTemplates>): WaTemplates {
  return {
    shopping:
      typeof candidate?.shopping === 'string' && candidate.shopping.trim()
        ? candidate.shopping
        : DEFAULT_WA_TEMPLATES.shopping,
    report:
      typeof candidate?.report === 'string' && candidate.report.trim()
        ? candidate.report
        : DEFAULT_WA_TEMPLATES.report,
    handover:
      typeof candidate?.handover === 'string' && candidate.handover.trim()
        ? candidate.handover
        : DEFAULT_WA_TEMPLATES.handover,
    receipt:
      typeof candidate?.receipt === 'string' && candidate.receipt.trim()
        ? candidate.receipt
        : DEFAULT_WA_TEMPLATES.receipt,
    crew:
      typeof candidate?.crew === 'string' && candidate.crew.trim()
        ? candidate.crew
        : DEFAULT_WA_TEMPLATES.crew,
  };
}

function mergeBranding(candidate?: Partial<BrandingConfig>): BrandingConfig {
  return {
    appName:
      typeof candidate?.appName === 'string' && candidate.appName.trim()
        ? candidate.appName.trim()
        : DEFAULT_BRANDING.appName,
    slogan:
      typeof candidate?.slogan === 'string' && candidate.slogan.trim()
        ? candidate.slogan.trim()
        : DEFAULT_BRANDING.slogan,
    receiptFooter:
      typeof candidate?.receiptFooter === 'string' && candidate.receiptFooter.trim()
        ? candidate.receiptFooter.trim()
        : DEFAULT_BRANDING.receiptFooter,
    logoDataUrl:
      typeof candidate?.logoDataUrl === 'string' && candidate.logoDataUrl.trim()
        ? candidate.logoDataUrl.trim()
        : undefined,
  };
}

function mergePushPrefs(candidate?: Partial<PushPreferences>): PushPreferences {
  return {
    enabled: Boolean(candidate?.enabled),
    channels: {
      newOrder: candidate?.channels?.newOrder ?? DEFAULT_PUSH_PREFERENCES.channels.newOrder,
      overdueOrder:
        candidate?.channels?.overdueOrder ?? DEFAULT_PUSH_PREFERENCES.channels.overdueOrder,
      lowStock: candidate?.channels?.lowStock ?? DEFAULT_PUSH_PREFERENCES.channels.lowStock,
      menuSoldOut:
        candidate?.channels?.menuSoldOut ?? DEFAULT_PUSH_PREFERENCES.channels.menuSoldOut,
      handoverDaily:
        candidate?.channels?.handoverDaily ?? DEFAULT_PUSH_PREFERENCES.channels.handoverDaily,
    },
  };
}

function createFreshState(): PersistedState {
  return {
    config: INITIAL_CONFIG,
    branding: { ...DEFAULT_BRANDING },
    categories: {
      menu: [...DEFAULT_CUSTOM_CATEGORIES.menu],
      storage: [...DEFAULT_CUSTOM_CATEGORIES.storage],
      expense: [...DEFAULT_CUSTOM_CATEGORIES.expense],
    },
    navPrefs: sanitizeNavPrefs(DEFAULT_NAV_PREFERENCES, ALL_NAV_TABS),
    waTemplates: { ...DEFAULT_WA_TEMPLATES },
    suppliers: createSeedSuppliers(),
    purchaseLogs: createSeedPurchaseLogs(),
    stockItems: createSeedStock(),
    recipes: createSeedRecipes(),
    orders: createSeedOrders(),
    prepTasks: createSeedPrepTasks(),
    reservations: createSeedReservations(),
    preOrders: createSeedPreOrders(),
    wastes: createSeedWaste(),
    expenses: createSeedExpenses(),
    salesHistory: createSeedHistory(),
    staffMembers: createSeedStaffMembers(),
    waContacts: createSeedWaContacts(),
    checklists: createSeedChecklists(),
    handoverNotes: createSeedHandoverNotes(),
    activityLogs: createSeedActivityLogs(),
    rolePins: createDefaultRolePins(),
    diningTables: createSeedTables(),
    pushPrefs: {
      enabled: DEFAULT_PUSH_PREFERENCES.enabled,
      channels: { ...DEFAULT_PUSH_PREFERENCES.channels },
    },
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.stockItems && parsed.orders && parsed.prepTasks) {
        return {
          config: { ...INITIAL_CONFIG, ...(parsed.config || {}) },
          branding: mergeBranding(parsed.branding),
          categories: mergeCategories(parsed.categories),
          navPrefs: sanitizeNavPrefs(parsed.navPrefs, ALL_NAV_TABS),
          waTemplates: mergeWaTemplates(parsed.waTemplates),
          suppliers: Array.isArray(parsed.suppliers)
            ? parsed.suppliers
            : createSeedSuppliers(),
          purchaseLogs: Array.isArray(parsed.purchaseLogs)
            ? parsed.purchaseLogs
            : createSeedPurchaseLogs(),
          stockItems: parsed.stockItems,
          recipes:
            Array.isArray(parsed.recipes) && parsed.recipes.length > 0
              ? parsed.recipes
              : createSeedRecipes(),
          orders: parsed.orders,
          prepTasks: parsed.prepTasks,
          reservations: Array.isArray(parsed.reservations)
            ? parsed.reservations
            : createSeedReservations(),
          preOrders: Array.isArray(parsed.preOrders)
            ? parsed.preOrders
            : createSeedPreOrders(),
          wastes: parsed.wastes || createSeedWaste(),
          expenses: parsed.expenses || createSeedExpenses(),
          salesHistory:
            Array.isArray(parsed.salesHistory) && parsed.salesHistory.length > 0
              ? parsed.salesHistory
              : createSeedHistory(),
          staffMembers: Array.isArray(parsed.staffMembers)
            ? parsed.staffMembers
            : createSeedStaffMembers(),
          waContacts: Array.isArray(parsed.waContacts)
            ? parsed.waContacts
            : createSeedWaContacts(),
          checklists: Array.isArray(parsed.checklists)
            ? parsed.checklists
            : createSeedChecklists(),
          handoverNotes: Array.isArray(parsed.handoverNotes)
            ? parsed.handoverNotes
            : createSeedHandoverNotes(),
          activityLogs: Array.isArray(parsed.activityLogs)
            ? parsed.activityLogs
            : createSeedActivityLogs(),
          rolePins: mergeRolePins(parsed.rolePins),
          diningTables: Array.isArray(parsed.diningTables)
            ? parsed.diningTables
            : createSeedTables(),
          pushPrefs: mergePushPrefs(parsed.pushPrefs),
        };
      }
    }
  } catch {
    // fallback to seed
  }
  return createFreshState();
}

function loadInitialUser(): StaffProfile | null {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return {
        uid: 'demo-head_chef',
        name: 'Chef Rina W.',
        email: 'head_chef@dapurnusantara.id',
        role: 'head_chef',
        avatarUrl: CHEF_AVATAR_URL,
        authMode: 'demo',
      };
    }
    const raw = localStorage.getItem(USER_KEY);
    if (raw) return JSON.parse(raw) as StaffProfile;
  } catch {
    // ignore
  }
  return null;
}

function makeActivityEntry(
  actorName: string,
  actorRole: UserRole,
  action: ActivityAction,
  module: string,
  detail: string
): ActivityLog {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestampMs: Date.now(),
    actorName,
    actorRole,
    action,
    module,
    detail,
  };
}

function prependActivity(prevLogs: ActivityLog[], entry: ActivityLog): ActivityLog[] {
  return [entry, ...prevLogs].slice(0, 150);
}

function KitchenHelperApp() {
  const isOnline = useOnlineStatus();
  const [user, setUser] = useState<StaffProfile | null>(() => loadInitialUser());
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => readTabFromHash());
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    safeReadStorage(THEME_KEY) === 'dark' ? 'dark' : 'light'
  );
  const [simpleMode, setSimpleMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<KitchenAlertToast[]>([]);
  const [data, setData] = useState<PersistedState>(() => loadInitialState());
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [searchOpen, setSearchOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<KitchenOrder | null>(null);
  const [preselectedTable, setPreselectedTable] = useState<string | undefined>(undefined);
  const [preselectedCustomer, setPreselectedCustomer] = useState<string | undefined>(undefined);
  const [unitShoppingState, setUnitShoppingState] = useState<{
    open: boolean;
    tab: 'converter' | 'shopping';
  }>({ open: false, tab: 'converter' });
  const [waModal, setWaModal] = useState<{
    open: boolean;
    title?: string;
    message: string;
    defaultPhone?: string;
  }>({ open: false, message: '' });

  const sentPushTagsRef = useRef<Set<string>>(new Set());
  const channelRef = useRef<BroadcastChannel | null>(null);
  const authAttemptRef = useRef(0);
  const authTimeoutRef = useRef<number | null>(null);
  const suppressAutoGoogleRef = useRef<boolean>(
    (() => {
      const loggedOut = safeReadStorage(LOGGED_OUT_KEY) === '1';
      if (loggedOut) return true;
      const rawUser = safeReadStorage(USER_KEY);
      if (!rawUser) return false;
      try {
        const parsed = JSON.parse(rawUser) as StaffProfile;
        return parsed.authMode === 'demo';
      } catch {
        return false;
      }
    })()
  );
  const todayStr = getTodayStr();

  const pushToast = useCallback((tone: KitchenAlertToast['tone'], title: string, message: string) => {
    const id = `tst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ id, tone, title, message }, ...prev].slice(0, 3));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  }, []);

  // Sync Soft Pastel Y2K light/dark mode class and browser theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    safeWriteStorage(THEME_KEY, theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0e0b1a' : '#7c3aed');
    }
  }, [theme]);

  // Unlock Web Audio API on first user gesture so repeating KDS alarm works on Netlify/mobile
  useEffect(() => {
    const unlock = () => unlockKitchenAudio();
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Test Firebase connectivity once at startup
  useEffect(() => {
    if (!isFirebaseReady) return;
    testConnection().catch(() => {});
  }, []);

  const clearAuthTimeout = useCallback(() => {
    if (authTimeoutRef.current !== null) {
      window.clearTimeout(authTimeoutRef.current);
      authTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearAuthTimeout();
  }, [clearAuthTimeout]);

  // Sync active tab with browser Back/Forward buttons via URL hash
  const navigateToTab = useCallback((tab: ActiveTab, replace = false) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    if (typeof window === 'undefined') return;
    const nextHash = `#${tab}`;
    if (window.location.hash !== nextHash) {
      if (replace) {
        window.history.replaceState(null, '', nextHash);
      } else {
        window.history.pushState(null, '', nextHash);
      }
    }
  }, []);

  useEffect(() => {
    const onPopOrHash = () => {
      setActiveTab(readTabFromHash());
      setMobileMenuOpen(false);
    };
    window.addEventListener('popstate', onPopOrHash);
    window.addEventListener('hashchange', onPopOrHash);
    return () => {
      window.removeEventListener('popstate', onPopOrHash);
      window.removeEventListener('hashchange', onPopOrHash);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  // Global quick search shortcut (Ctrl+K / Cmd+K)
  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user]);

  // Subscribe to Firebase Auth changes safely without overriding logout, demo choice, or saved role
  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) return;
      if (suppressAutoGoogleRef.current) return;
      if (safeReadStorage(LOGGED_OUT_KEY) === '1') return;

      let savedRole: UserRole = 'head_chef';
      let savedName = fbUser.displayName || fbUser.email?.split('@')[0] || 'Staff Dapur';
      const rawExisting = safeReadStorage(USER_KEY);
      if (rawExisting) {
        try {
          const parsed = JSON.parse(rawExisting) as StaffProfile;
          if (parsed.uid === fbUser.uid) {
            savedRole = parsed.role || 'head_chef';
            savedName = parsed.name || savedName;
          }
        } catch {
          // ignore invalid JSON
        }
      }

      const profile: StaffProfile = {
        uid: fbUser.uid,
        name: savedName,
        email: fbUser.email || '',
        role: savedRole,
        avatarUrl: fbUser.photoURL || CHEF_AVATAR_URL,
        authMode: 'google',
      };
      setUser(profile);
      safeWriteStorage(USER_KEY, JSON.stringify(profile));
    });
    return unsub;
  }, []);

  // Persist state to localStorage + BroadcastChannel for real-time multi-tab sync
  useEffect(() => {
    safeWriteStorage(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('kitchen_helper_sync');
    ch.onmessage = (event) => {
      if (event.data?.type === 'STATE_UPDATE' && event.data.payload) {
        setData(event.data.payload as PersistedState);
      }
    };
    channelRef.current = ch;
    return () => ch.close();
  }, []);

  const commitData = useCallback((updater: (prev: PersistedState) => PersistedState) => {
    setData((prev) => {
      const next = updater(prev);
      channelRef.current?.postMessage({ type: 'STATE_UPDATE', payload: next });
      return next;
    });
  }, []);

  const logActivity = useCallback(
    (
      action: ActivityAction,
      module: string,
      detail: string,
      actorOverride?: { name: string; role: UserRole }
    ) => {
      const actorName = actorOverride?.name || user?.name || 'Tim Dapur';
      const actorRole = actorOverride?.role || user?.role || 'helper';
      const entry = makeActivityEntry(actorName, actorRole, action, module, detail);
      commitData((prev) => ({
        ...prev,
        activityLogs: prependActivity(prev.activityLogs, entry),
      }));
    },
    [commitData, user]
  );

  const openWaShare = useCallback(
    (message: string, defaultPhone?: string, title?: string) => {
      setWaModal({
        open: true,
        message,
        defaultPhone: defaultPhone || data.config.headChefPhone,
        title: title || 'Kirim ke WhatsApp',
      });
    },
    [data.config.headChefPhone]
  );

  // Update timer every 15s for overdue checks
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const unacceptedOrders = useMemo(
    () => data.orders.filter((o) => o.status === 'baru'),
    [data.orders]
  );

  // Repeating alarm sound continuously while there is any unaccepted 'baru' order
  useEffect(() => {
    if (!user || !soundEnabled || unacceptedOrders.length === 0) return;
    const ring = () => playKitchenBell('new_order');
    const id = window.setInterval(ring, 3800);
    return () => window.clearInterval(id);
  }, [user, soundEnabled, unacceptedOrders.length]);

  const sendAutoPush = useCallback(
    (
      channel: PushChannelKey,
      meta: { title: string; body: string; tag: string; url?: string; urgent?: boolean }
    ) => {
      if (!data.pushPrefs.enabled || !data.pushPrefs.channels[channel]) return;
      if (sentPushTagsRef.current.has(meta.tag)) return;
      sentPushTagsRef.current.add(meta.tag);
      const payload = buildPushPayload(channel, meta);
      void dispatchKitchenPush(payload, { localFallback: true });
    },
    [data.pushPrefs]
  );

  // Deduplicated automatic push alerts for overdue orders, low stock, and sold-out menus
  useEffect(() => {
    if (!user || !data.pushPrefs.enabled) return;

    if (data.pushPrefs.channels.overdueOrder) {
      for (const ord of data.orders) {
        if (isOrderOverdue(ord, nowTick, 15)) {
          sendAutoPush('overdueOrder', {
            title: `Order Telat: ${ord.orderCode} (${ord.tableNumber})`,
            body: `Sudah lewat 15 menit belum selesai. Prioritaskan segera!`,
            tag: `kh-overdue-${ord.id}`,
            url: '/#kds',
            urgent: true,
          });
        }
      }
    }

    if (data.pushPrefs.channels.lowStock) {
      const risky = data.stockItems.filter((s) => {
        const st = getStockStatus(s, todayStr);
        return st === 'habis' || st === 'menipis' || st === 'mau_expired' || st === 'expired';
      });
      if (risky.length > 0) {
        const firstNames = risky.slice(0, 3).map((i) => i.name).join(', ');
        sendAutoPush('lowStock', {
          title: `${risky.length} Bahan Perlu Perhatian`,
          body: `${firstNames}${risky.length > 3 ? ' dll' : ''} menipis / mendekati expired.`,
          tag: `kh-lowstock-digest-${todayStr}`,
          url: '/#stock',
        });
      }
    }

    if (data.pushPrefs.channels.menuSoldOut) {
      for (const rec of data.recipes) {
        if (rec.available === false) continue;
        const serv = calculateMaxServablePortions(rec, data.stockItems);
        if (serv.hasLinkedIngredients && serv.maxPortions === 0) {
          sendAutoPush('menuSoldOut', {
            title: `Menu Bahan Habis: ${rec.name}`,
            body: serv.limitingIngredientName
              ? `Bahan "${serv.limitingIngredientName}" habis (0). Segera restock!`
              : 'Salah satu bahan utama habis.',
            tag: `kh-soldout-${rec.id}-${todayStr}`,
            url: '/#pos',
          });
        }
      }
    }
  }, [user, data.pushPrefs, data.orders, data.stockItems, data.recipes, nowTick, todayStr, sendAutoPush]);

  const handleSendDailySummaryNow = useCallback(() => {
    const pnl = calculateNetProfitLoss(
      data.orders,
      data.recipes,
      data.stockItems,
      data.expenses,
      data.wastes,
      todayStr
    );
    const lowCount = data.stockItems.filter((s) => {
      const st = getStockStatus(s, todayStr);
      return st === 'habis' || st === 'menipis';
    }).length;
    const payload = buildPushPayload('handoverDaily', {
      title: `Ringkasan Harian ${data.branding.appName}`,
      body: `${pnl.ordersCount} order · Omzet ${formatRupiah(pnl.revenue)} · Laba Bersih ${formatRupiah(pnl.netProfit)} · ${lowCount} stok menipis.`,
      tag: `kh-summary-${Date.now()}`,
      url: '/#reports',
    });
    void dispatchKitchenPush(payload, { localFallback: true }).then((res) => {
      if (res.serverSent > 0) {
        pushToast('success', 'Ringkasan Terkirim', `Terkirim ke ${res.serverSent} perangkat terdaftar.`);
      } else if (res.localShown) {
        pushToast('success', 'Ringkasan Muncul', 'Ditampilkan sebagai notifikasi lokal di perangkat ini.');
      } else {
        pushToast('warning', 'Izin Notifikasi Belum Aktif', 'Aktifkan dulu izin notifikasi di kartu Web Push.');
      }
    });
  }, [data.orders, data.recipes, data.stockItems, data.expenses, data.wastes, data.branding.appName, todayStr, pushToast]);

  const handleCancelGoogleLogin = useCallback(() => {
    authAttemptRef.current += 1;
    clearAuthTimeout();
    setAuthLoading(false);
    setAuthError(null);
  }, [clearAuthTimeout]);

  const handleGoogleLogin = async () => {
    unlockKitchenAudio();
    if (!auth) {
      setAuthError('Koneksi Google belum aktif. Silakan langsung pilih peran staff di bawah.');
      return;
    }
    clearAuthTimeout();
    suppressAutoGoogleRef.current = false;
    safeRemoveStorage(LOGGED_OUT_KEY);
    const attemptId = authAttemptRef.current + 1;
    authAttemptRef.current = attemptId;
    setAuthLoading(true);
    setAuthError(null);

    authTimeoutRef.current = window.setTimeout(() => {
      if (authAttemptRef.current !== attemptId) return;
      authAttemptRef.current += 1;
      setAuthLoading(false);
      setAuthError(
        'Jendela login Google tidak merespons atau tertutup di belakang layar. Tekan coba lagi, atau langsung pilih peran staff di bawah.'
      );
    }, 20000);

    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (authAttemptRef.current !== attemptId) return;
      clearAuthTimeout();
      const profile: StaffProfile = {
        uid: cred.user.uid,
        name: cred.user.displayName || cred.user.email?.split('@')[0] || 'Staff Dapur',
        email: cred.user.email || '',
        role: 'head_chef',
        avatarUrl: cred.user.photoURL || CHEF_AVATAR_URL,
        authMode: 'google',
      };
      setUser(profile);
      safeWriteStorage(USER_KEY, JSON.stringify(profile));
      logActivity('login', 'Akses', `Masuk via Google sebagai ${profile.name}.`, profile);
      navigateToTab('dashboard', true);
      pushToast('success', 'Berhasil Masuk', `Selamat bertugas, ${profile.name}!`);
    } catch (err: unknown) {
      if (authAttemptRef.current !== attemptId) return;
      clearAuthTimeout();
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        const host =
          typeof window !== 'undefined' ? window.location.hostname : 'domain-netlify-anda';
        setAuthError(
          `Domain "${host}" belum diizinkan di Firebase. Tambahkan domain ini di Firebase Console → Authentication → Settings → Authorized domains, atau langsung pilih peran staff di bawah.`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Pop-up login diblokir browser. Izinkan pop-up untuk situs ini atau langsung pilih peran staff di bawah.'
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(
          'Login Google dibatalkan. Anda bisa coba lagi kapan saja atau langsung pilih peran staff di bawah.'
        );
      } else if (code === 'auth/operation-not-supported-in-this-environment') {
        setAuthError(
          'Browser ini tidak mendukung pop-up Google Login (misalnya browser bawaan aplikasi). Buka di Chrome/Safari atau langsung pilih peran staff di bawah.'
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError(
          'Koneksi internet bermasalah saat menghubungi Google. Cek jaringan atau langsung pilih peran staff di bawah.'
        );
      } else {
        setAuthError(
          `Login Google gagal${code ? ` (${code})` : ''}. Anda tetap bisa langsung pilih peran staff di bawah.`
        );
      }
    } finally {
      if (authAttemptRef.current === attemptId) {
        clearAuthTimeout();
        setAuthLoading(false);
      }
    }
  };

  const handleDemoLogin = (profile: StaffProfile) => {
    unlockKitchenAudio();
    authAttemptRef.current += 1;
    clearAuthTimeout();
    setAuthLoading(false);
    setAuthError(null);
    suppressAutoGoogleRef.current = true;
    safeRemoveStorage(LOGGED_OUT_KEY);
    if (auth) {
      signOut(auth).catch(() => {});
    }
    setUser(profile);
    safeWriteStorage(USER_KEY, JSON.stringify(profile));
    logActivity(
      'login',
      'Akses',
      `Masuk pakai PIN sebagai ${ROLE_DISPLAY_NAMES[profile.role]}.`,
      profile
    );
    if (profile.role === 'owner') {
      navigateToTab('reports', true);
    } else if (profile.role === 'cook') {
      navigateToTab('kds', true);
    } else {
      navigateToTab('dashboard', true);
    }
  };

  const handleChangeRole = useCallback(
    (nextRole: UserRole) => {
      setUser((prev) => {
        if (!prev) return prev;
        const updated: StaffProfile = { ...prev, role: nextRole };
        safeWriteStorage(USER_KEY, JSON.stringify(updated));
        const entry = makeActivityEntry(
          updated.name,
          nextRole,
          'ganti_peran',
          'Pengaturan',
          `Berpindah peran ke ${ROLE_DISPLAY_NAMES[nextRole]} (terverifikasi PIN).`
        );
        commitData((d) => ({ ...d, activityLogs: prependActivity(d.activityLogs, entry) }));
        return updated;
      });
      pushToast('success', 'Peran Diganti!', `Sip! Sekarang mode kamu ${ROLE_DISPLAY_NAMES[nextRole]}.`);
    },
    [commitData, pushToast]
  );

  const handleUpdateRolePin = useCallback(
    async (role: UserRole, newPin: string) => {
      if (!user || !canManageKitchen(user.role)) return;
      const record = await createPinRecord(newPin);
      const entry = makeActivityEntry(
        user.name,
        user.role,
        'ubah_pin',
        'Keamanan PIN',
        `Mengubah PIN akses untuk peran ${ROLE_DISPLAY_NAMES[role]}.`
      );
      commitData((prev) => ({
        ...prev,
        rolePins: { ...prev.rolePins, [role]: record },
        activityLogs: prependActivity(prev.activityLogs, entry),
      }));
      pushToast('success', 'PIN Diperbarui!', `PIN baru untuk ${ROLE_DISPLAY_NAMES[role]} udah aktif.`);
    },
    [commitData, pushToast, user]
  );

  const handleUpdateProfileName = useCallback((nextName: string) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated: StaffProfile = { ...prev, name: nextName };
      safeWriteStorage(USER_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const handleResetDemoData = useCallback(() => {
    if (!user || !canManageKitchen(user.role)) return;
    const fresh = createFreshState();
    fresh.activityLogs = [
      makeActivityEntry(
        user.name,
        user.role,
        'reset',
        'Pengaturan',
        'Mereset seluruh data dapur kembali ke setelan awal.'
      ),
    ];
    setData(fresh);
    safeWriteStorage(STORAGE_KEY, JSON.stringify(fresh));
    channelRef.current?.postMessage({ type: 'STATE_UPDATE', payload: fresh });
    pushToast('info', 'Data Balik Fresh!', 'Semua data contoh & PIN udah direset ke awal.');
  }, [pushToast, user]);

  const handleLogout = async () => {
    authAttemptRef.current += 1;
    clearAuthTimeout();
    setAuthLoading(false);
    setAuthError(null);
    setMobileMenuOpen(false);
    setSimpleMode(false);
    suppressAutoGoogleRef.current = true;
    safeWriteStorage(LOGGED_OUT_KEY, '1');
    safeRemoveStorage(USER_KEY);
    setUser(null);
    navigateToTab('dashboard', true);
    try {
      if (auth) {
        await signOut(auth);
      }
    } catch {
      // ignore sign-out error
    }
  };

  // WA Contact CRUD
  const handleAddWaContact = useCallback(
    (contact: Omit<WaContact, 'id'>) => {
      const normalized = normalizeIndonesianPhone(contact.phone);
      const created: WaContact = {
        ...contact,
        id: `wa-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        phone: normalized,
      };
      commitData((prev) => ({
        ...prev,
        waContacts: [created, ...prev.waContacts],
        activityLogs: user
          ? prependActivity(
              prev.activityLogs,
              makeActivityEntry(
                user.name,
                user.role,
                'tambah',
                'Kontak WA',
                `Menambah kontak WA ${created.name} (+${created.phone}).`
              )
            )
          : prev.activityLogs,
      }));
      pushToast('success', 'Kontak WA Disimpan', `${created.name} siap dipilih pas kirim pesan.`);
    },
    [commitData, pushToast, user]
  );

  const handleUpdateWaContact = useCallback(
    (contact: WaContact) => {
      const updated: WaContact = {
        ...contact,
        phone: normalizeIndonesianPhone(contact.phone),
      };
      commitData((prev) => ({
        ...prev,
        waContacts: prev.waContacts.map((c) => (c.id === updated.id ? updated : c)),
        activityLogs: user
          ? prependActivity(
              prev.activityLogs,
              makeActivityEntry(
                user.name,
                user.role,
                'edit',
                'Kontak WA',
                `Memperbarui kontak WA ${updated.name}.`
              )
            )
          : prev.activityLogs,
      }));
      pushToast('success', 'Kontak Diupdate', `${updated.name} berhasil disimpan.`);
    },
    [commitData, pushToast, user]
  );

  const handleDeleteWaContact = useCallback(
    (id: string) => {
      const target = data.waContacts.find((c) => c.id === id);
      commitData((prev) => ({
        ...prev,
        waContacts: prev.waContacts.filter((c) => c.id !== id),
        activityLogs: user
          ? prependActivity(
              prev.activityLogs,
              makeActivityEntry(
                user.name,
                user.role,
                'hapus',
                'Kontak WA',
                `Menghapus kontak WA ${target?.name || id}.`
              )
            )
          : prev.activityLogs,
      }));
      pushToast('info', 'Kontak Dihapus', 'Kontak WA sudah dihapus dari buku kontak.');
    },
    [commitData, data.waContacts, pushToast, user]
  );

  // Stock & Order mutations using LIVE recipes
  const handleCreateOrder = (
    tableNumber: string,
    customerName: string,
    recipeId: string,
    qty: number,
    notes: string
  ) => {
    const recipe = data.recipes.find((r) => r.id === recipeId) || data.recipes[0];
    if (!recipe) {
      pushToast('warning', 'Menu Kosong', 'Tambahkan minimal 1 resep dulu sebelum bikin order.');
      return;
    }
    const maxNum = data.orders.reduce((max, o) => {
      const parsed = parseInt(o.orderCode.replace(/\D/g, ''), 10);
      return Number.isFinite(parsed) && parsed > max ? parsed : max;
    }, 43);
    const orderNum = maxNum + 1;
    const newOrder: KitchenOrder = {
      id: `ord-${Date.now()}`,
      orderCode: `#${String(orderNum).padStart(3, '0')}`,
      tableNumber,
      customerName,
      items: [
        {
          recipeId: recipe.id,
          name: recipe.name,
          quantity: qty,
          unitPrice: recipe.price,
        },
      ],
      notes,
      status: 'baru',
      totalAmount: recipe.price * qty,
      estimatedMinutes: recipe.prepMinutes > 0 ? recipe.prepMinutes : 15,
      createdAtMs: Date.now(),
      stockDeducted: true,
    };

    const deduction = deductStockForOrder(data.stockItems, data.recipes, newOrder, todayStr);

    commitData((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders],
      stockItems: deduction.updatedStock,
      activityLogs: user
        ? prependActivity(
            prev.activityLogs,
            makeActivityEntry(
              user.name,
              user.role,
              'tambah',
              'Order KDS',
              `Membuat order ${newOrder.orderCode} (${tableNumber}) - ${qty}x ${recipe.name}.`
            )
          )
        : prev.activityLogs,
    }));

    if (soundEnabled) {
      playKitchenBell('new_order');
      speakIndonesian(`Order baru masuk, ${tableNumber}, ${qty} ${recipe.name}`);
    }

    sendAutoPush('newOrder', {
      title: `Order Baru ${newOrder.orderCode} · ${tableNumber}`,
      body: `${qty}x ${recipe.name} (${customerName})`,
      tag: `kh-new-${newOrder.id}`,
      url: '/#kds',
      urgent: true,
    });

    pushToast(
      'info',
      `Order Baru ${newOrder.orderCode} (${tableNumber})`,
      deduction.deductedSummary.length > 0
        ? `Stok otomatis dipotong: ${deduction.deductedSummary.slice(0, 2).join(', ')}`
        : 'Pesanan masuk ke antrean dapur.'
    );

    if (deduction.lowStockAlerts.length > 0) {
      pushToast(
        'warning',
        'Peringatan Stok Menipis!',
        `${deduction.lowStockAlerts.map((i) => i.name).join(', ')} hampir habis.`
      );
      sendAutoPush('lowStock', {
        title: `Stok Menipis Setelah Order ${newOrder.orderCode}`,
        body: deduction.lowStockAlerts.map((i) => i.name).join(', '),
        tag: `kh-lowstock-${newOrder.id}`,
        url: '/#stock',
      });
    }
  };

  const handleAcceptOrder = (orderId: string) => {
    commitData((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      let nextStock = prev.stockItems;
      if (target && !target.stockDeducted) {
        nextStock = deductStockForOrder(prev.stockItems, prev.recipes, target, todayStr).updatedStock;
      }
      return {
        ...prev,
        stockItems: nextStock,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? { ...o, status: 'dimasak', acceptedAtMs: Date.now(), stockDeducted: true }
            : o
        ),
      };
    });
    if (soundEnabled) playKitchenBell('success');
    pushToast('success', 'Pesanan Diterima', 'Alarm berhenti. Status berubah menjadi Sedang Dimasak.');
  };

  const handleCompleteOrder = (orderId: string) => {
    commitData((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId ? { ...o, status: 'selesai', completedAtMs: Date.now() } : o
      ),
    }));
    if (soundEnabled) playKitchenBell('success');
  };

  const handleDeliverOrder = (orderId: string) => {
    commitData((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId ? { ...o, status: 'diantar', deliveredAtMs: Date.now() } : o
      ),
    }));
  };

  // Menu & Kasir POS checkout (multi-item + discount + cash change + receipt)
  const handlePosCheckout = (payload: PosCheckoutPayload) => {
    if (payload.items.length === 0) return;
    const totals = calculatePosTotals(
      payload.items,
      payload.discountAmount,
      payload.paidAmount
    );
    const maxNum = data.orders.reduce((max, o) => {
      const parsed = parseInt(o.orderCode.replace(/\D/g, ''), 10);
      return Number.isFinite(parsed) && parsed > max ? parsed : max;
    }, 43);
    const orderNum = maxNum + 1;
    const maxPrep = payload.items.reduce((acc, it) => {
      const rec = data.recipes.find((r) => r.id === it.recipeId);
      return rec && rec.prepMinutes > acc ? rec.prepMinutes : acc;
    }, 0);
    const newOrder: KitchenOrder = {
      id: `ord-${Date.now()}`,
      orderCode: `#${String(orderNum).padStart(3, '0')}`,
      tableNumber: payload.tableNumber.trim() || 'Takeaway',
      customerName: payload.customerName.trim() || 'Tamu',
      items: payload.items,
      notes: payload.notes.trim(),
      status: 'baru',
      subtotalAmount: totals.subtotal,
      discountAmount: totals.discount,
      totalAmount: totals.total,
      paymentMethod: payload.paymentMethod,
      paidAmount: payload.paymentMethod === 'Tunai' ? Math.max(totals.total, payload.paidAmount) : totals.total,
      changeAmount: payload.paymentMethod === 'Tunai' ? totals.change : 0,
      estimatedMinutes: maxPrep > 0 ? maxPrep : 15,
      createdAtMs: Date.now(),
      stockDeducted: true,
    };

    const deduction = deductStockForOrder(data.stockItems, data.recipes, newOrder, todayStr);
    const itemSummary = payload.items.map((it) => `${it.quantity}x ${it.name}`).join(', ');

    commitData((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders],
      stockItems: deduction.updatedStock,
      activityLogs: user
        ? prependActivity(
            prev.activityLogs,
            makeActivityEntry(
              user.name,
              user.role,
              'tambah',
              'Kasir POS',
              `Checkout ${newOrder.orderCode} (${newOrder.tableNumber}) - ${itemSummary} · ${payload.paymentMethod}.`
            )
          )
        : prev.activityLogs,
    }));

    if (soundEnabled) {
      playKitchenBell('new_order');
      speakIndonesian(`Order kasir masuk, ${newOrder.tableNumber}`);
    }

    sendAutoPush('newOrder', {
      title: `Order Kasir ${newOrder.orderCode} · ${newOrder.tableNumber}`,
      body: `${itemSummary} (${formatRupiah(newOrder.totalAmount)})`,
      tag: `kh-new-${newOrder.id}`,
      url: '/#kds',
      urgent: true,
    });

    setReceiptOrder(newOrder);
    pushToast(
      'success',
      `Order ${newOrder.orderCode} Masuk KDS!`,
      deduction.deductedSummary.length > 0
        ? `Stok otomatis terpotong: ${deduction.deductedSummary.slice(0, 2).join(', ')}`
        : 'Struk digital siap dicetak atau dikirim ke WA.'
    );
    if (deduction.lowStockAlerts.length > 0) {
      pushToast(
        'warning',
        'Peringatan Stok Menipis!',
        `${deduction.lowStockAlerts.map((i) => i.name).join(', ')} hampir habis.`
      );
      sendAutoPush('lowStock', {
        title: `Stok Menipis Setelah ${newOrder.orderCode}`,
        body: deduction.lowStockAlerts.map((i) => i.name).join(', '),
        tag: `kh-lowstock-${newOrder.id}`,
        url: '/#stock',
      });
    }
  };

  const handleToggleRecipeAvailable = (recipeId: string) => {
    if (!user || !canManageKitchen(user.role)) return;
    const target = data.recipes.find((r) => r.id === recipeId);
    if (!target) return;
    const nextAvail = target.available === false;
    commitData((prev) => ({
      ...prev,
      recipes: prev.recipes.map((r) =>
        r.id === recipeId ? { ...r, available: nextAvail } : r
      ),
      activityLogs: prependActivity(
        prev.activityLogs,
        makeActivityEntry(
          user.name,
          user.role,
          'edit',
          'Menu & Kasir',
          `Menandai "${target.name}" sebagai ${nextAvail ? 'Tersedia' : 'Habis (Sold Out)'}.`
        )
      ),
    }));
    pushToast(
      nextAvail ? 'success' : 'warning',
      nextAvail ? 'Menu Tersedia Lagi' : 'Menu Habis (Sold Out)',
      target.name
    );
  };

  const handleSaveRecipeQuick = (recipe: Recipe, isNew: boolean) => {
    if (!user || !canManageKitchen(user.role)) return;
    commitData((prev) => ({
      ...prev,
      recipes: isNew
        ? [recipe, ...prev.recipes]
        : prev.recipes.map((r) => (r.id === recipe.id ? recipe : r)),
      activityLogs: prependActivity(
        prev.activityLogs,
        makeActivityEntry(
          user.name,
          user.role,
          isNew ? 'tambah' : 'edit',
          'Menu & Kasir',
          `${isNew ? 'Menambah' : 'Mengedit'} menu "${recipe.name}".`
        )
      ),
    }));
    pushToast('success', isNew ? 'Menu Ditambahkan' : 'Menu Diupdate', recipe.name);
  };

  const handleOpenUnitShopping = useCallback((initialTab: 'converter' | 'shopping' = 'converter') => {
    setUnitShoppingState({ open: true, tab: initialTab });
  }, []);

  const handleUpdateDailyTarget = useCallback(
    (nextTarget: number) => {
      if (!user || !canManageKitchen(user.role)) return;
      const cleanTarget = Math.max(0, Math.round(nextTarget));
      commitData((prev) => ({
        ...prev,
        config: { ...prev.config, dailyRevenueTarget: cleanTarget },
        activityLogs: prependActivity(
          prev.activityLogs,
          makeActivityEntry(
            user.name,
            user.role,
            'edit',
            'Beranda',
            `Mengubah target omzet harian ke ${formatRupiah(cleanTarget)}.`
          )
        ),
      }));
      pushToast('success', 'Target Omzet Diupdate!', `Target harian sekarang ${formatRupiah(cleanTarget)}.`);
    },
    [commitData, pushToast, user]
  );

  const handleCheckInReservationToPos = useCallback(
    (res: TableReservation) => {
      commitData((prev) => ({
        ...prev,
        reservations: prev.reservations.map((r) =>
          r.id === res.id ? { ...r, status: 'checkin' } : r
        ),
        activityLogs: user
          ? prependActivity(
              prev.activityLogs,
              makeActivityEntry(
                user.name,
                user.role,
                'edit',
                'Reservasi & PO',
                `Check-in reservasi ${res.guestName} ke ${res.tableLabel}.`
              )
            )
          : prev.activityLogs,
      }));
      setPreselectedTable(res.tableLabel);
      setPreselectedCustomer(res.guestName);
      navigateToTab('pos');
      pushToast('success', 'Tamu Check-in!', `${res.guestName} diarahkan ke Menu & Kasir (${res.tableLabel}).`);
    },
    [commitData, navigateToTab, pushToast, user]
  );

  const handleSendPreOrderToKds = useCallback(
    (po: PreOrder) => {
      if (po.sentToKdsOrderId) {
        pushToast('info', 'Sudah di KDS', 'Pre-Order ini sudah pernah dikirim ke layar dapur.');
        return;
      }
      if (po.items.length === 0) {
        pushToast('warning', 'Menu PO Kosong', 'Tambahkan minimal 1 item menu sebelum kirim ke KDS.');
        return;
      }
      const maxNum = data.orders.reduce((max, o) => {
        const parsed = parseInt(o.orderCode.replace(/\D/g, ''), 10);
        return Number.isFinite(parsed) && parsed > max ? parsed : max;
      }, 43);
      const orderNum = maxNum + 1;
      const maxPrep = po.items.reduce((acc, it) => {
        const rec = data.recipes.find((r) => r.id === it.recipeId);
        return rec && rec.prepMinutes > acc ? rec.prepMinutes : acc;
      }, 0);
      const subtotal = po.items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
      const newOrder: KitchenOrder = {
        id: `ord-po-${Date.now()}`,
        orderCode: `#${String(orderNum).padStart(3, '0')}`,
        tableNumber: `PO · ${po.eventDate} ${po.eventTime}`,
        customerName: po.customerName,
        items: po.items,
        notes: [po.notes, `DP ${formatRupiah(po.depositPaid)}`].filter(Boolean).join(' | '),
        status: 'baru',
        subtotalAmount: subtotal,
        discountAmount: 0,
        totalAmount: subtotal,
        estimatedMinutes: Math.max(20, maxPrep),
        createdAtMs: Date.now(),
        stockDeducted: true,
      };
      const deduction = deductStockForOrder(data.stockItems, data.recipes, newOrder, todayStr);
      const itemSummary = po.items.map((it) => `${it.quantity}x ${it.name}`).join(', ');

      commitData((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        stockItems: deduction.updatedStock,
        preOrders: prev.preOrders.map((p) =>
          p.id === po.id ? { ...p, status: 'disiapkan', sentToKdsOrderId: newOrder.id } : p
        ),
        activityLogs: user
          ? prependActivity(
              prev.activityLogs,
              makeActivityEntry(
                user.name,
                user.role,
                'tambah',
                'Reservasi & PO',
                `Mengirim PO ${po.customerName} ke KDS sebagai ${newOrder.orderCode} (${itemSummary}).`
              )
            )
          : prev.activityLogs,
      }));

      if (soundEnabled) {
        playKitchenBell('new_order');
        speakIndonesian(`Pre-order baru masuk dapur untuk ${po.customerName}`);
      }

      sendAutoPush('newOrder', {
        title: `Pre-Order Masuk KDS ${newOrder.orderCode}`,
        body: `${po.customerName} · ${itemSummary}`,
        tag: `kh-new-${newOrder.id}`,
        url: '/#kds',
        urgent: true,
      });

      if (deduction.lowStockAlerts.length > 0) {
        pushToast(
          'warning',
          'Peringatan Stok Menipis!',
          `${deduction.lowStockAlerts.map((i) => i.name).join(', ')} hampir habis.`
        );
        sendAutoPush('lowStock', {
          title: `Stok Menipis Setelah PO ${newOrder.orderCode}`,
          body: deduction.lowStockAlerts.map((i) => i.name).join(', '),
          tag: `kh-lowstock-${newOrder.id}`,
          url: '/#stock',
        });
      }

      pushToast(
        'success',
        `PO Masuk KDS ${newOrder.orderCode}!`,
        `${po.customerName} (${itemSummary}) sekarang di antrean dapur.`
      );
    },
    [commitData, data.orders, data.recipes, data.stockItems, pushToast, sendAutoPush, soundEnabled, todayStr, user]
  );

  // Backup Export & Validated Restore
  const handleExportBackup = () => {
    if (!user || !canManageKitchen(user.role)) return;
    const payload = {
      app: 'kitchen-helper',
      version: 2,
      exportedAt: new Date().toISOString(),
      data,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kitchen-helper-backup-${todayStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    logActivity('edit', 'Backup', 'Mengekspor file backup JSON.');
    pushToast('success', 'Backup Berhasil!', `File kitchen-helper-backup-${todayStr}.json terunduh.`);
  };

  const handleRestoreBackup = (dataObj: Record<string, unknown>, keepCurrentPins: boolean) => {
    if (!user || !canManageKitchen(user.role)) return;
    const raw = dataObj as Partial<PersistedState>;
    const restored: PersistedState = {
      config: { ...INITIAL_CONFIG, ...(raw.config || data.config) },
      branding: mergeBranding(raw.branding),
      categories: mergeCategories(raw.categories),
      navPrefs: sanitizeNavPrefs(raw.navPrefs, ALL_NAV_TABS),
      waTemplates: mergeWaTemplates(raw.waTemplates),
      suppliers: Array.isArray(raw.suppliers) ? raw.suppliers : data.suppliers,
      purchaseLogs: Array.isArray(raw.purchaseLogs) ? raw.purchaseLogs : data.purchaseLogs,
      stockItems: Array.isArray(raw.stockItems) ? raw.stockItems : data.stockItems,
      recipes: Array.isArray(raw.recipes) ? raw.recipes : data.recipes,
      orders: Array.isArray(raw.orders) ? raw.orders : data.orders,
      prepTasks: Array.isArray(raw.prepTasks) ? raw.prepTasks : data.prepTasks,
      reservations: Array.isArray(raw.reservations) ? raw.reservations : data.reservations,
      preOrders: Array.isArray(raw.preOrders) ? raw.preOrders : data.preOrders,
      wastes: Array.isArray(raw.wastes) ? raw.wastes : data.wastes,
      expenses: Array.isArray(raw.expenses) ? raw.expenses : data.expenses,
      salesHistory: Array.isArray(raw.salesHistory) ? raw.salesHistory : data.salesHistory,
      staffMembers: Array.isArray(raw.staffMembers) ? raw.staffMembers : data.staffMembers,
      waContacts: Array.isArray(raw.waContacts) ? raw.waContacts : data.waContacts,
      checklists: Array.isArray(raw.checklists) ? raw.checklists : data.checklists,
      handoverNotes: Array.isArray(raw.handoverNotes) ? raw.handoverNotes : data.handoverNotes,
      activityLogs: prependActivity(
        Array.isArray(raw.activityLogs) ? raw.activityLogs : data.activityLogs,
        makeActivityEntry(
          user.name,
          user.role,
          'reset',
          'Backup',
          `Memulihkan data dari file JSON${keepCurrentPins ? ' (PIN saat ini dipertahankan)' : ''}.`
        )
      ),
      rolePins: keepCurrentPins ? data.rolePins : mergeRolePins(raw.rolePins),
      diningTables: Array.isArray(raw.diningTables) ? raw.diningTables : data.diningTables,
      pushPrefs: raw.pushPrefs ? mergePushPrefs(raw.pushPrefs) : data.pushPrefs,
    };
    setData(restored);
    safeWriteStorage(STORAGE_KEY, JSON.stringify(restored));
    channelRef.current?.postMessage({ type: 'STATE_UPDATE', payload: restored });
    pushToast('success', 'Restore Selesai!', 'Semua data dapur berhasil dipulihkan dari file JSON.');
  };

  const pendingOrdersCount = data.orders.filter(
    (o) => o.status === 'baru' || o.status === 'dimasak'
  ).length;
  const overdueOrdersCount = data.orders.filter((o) => isOrderOverdue(o, nowTick, 15)).length;
  const lowStockCount = data.stockItems.filter((s) => {
    const st = getStockStatus(s, todayStr);
    return st === 'habis' || st === 'menipis';
  }).length;
  const expiringCount = data.stockItems.filter((s) => {
    const st = getStockStatus(s, todayStr);
    return st === 'mau_expired' || st === 'expired';
  }).length;
  const prepRemainingCount = data.prepTasks.filter((t) => !t.completed).length;
  const todayOrders = data.orders.filter((o) => {
    const d = new Date(o.createdAtMs);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    return key === todayStr;
  });
  const todayTotalOrders = todayOrders.length;
  const todayRevenue = todayOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const upcomingReservationsCount = data.reservations.filter(
    (r) => r.date >= todayStr && (r.status === 'dipesan' || r.status === 'checkin')
  ).length;
  const activePreOrdersCount = data.preOrders.filter(
    (p) => p.status !== 'terkirim' && p.status !== 'batal'
  ).length;
  const upcomingBookingsCount = upcomingReservationsCount + activePreOrdersCount;
  const staffNames = useMemo(() => data.staffMembers.map((m) => m.name), [data.staffMembers]);

  const sanitizedNav = useMemo(
    () => sanitizeNavPrefs(data.navPrefs, ALL_NAV_TABS),
    [data.navPrefs]
  );

  const visibleNavItems = useMemo(
    () =>
      sanitizedNav.order
        .filter((id) => !sanitizedNav.hidden.includes(id))
        .map((id) => ({ id, label: NAV_LABELS[id] })),
    [sanitizedNav]
  );

  if (!user) {
    return (
      <LoginScreen
        rolePins={data.rolePins}
        branding={data.branding}
        onGoogleLogin={handleGoogleLogin}
        onCancelGoogleLogin={handleCancelGoogleLogin}
        onDismissAuthError={() => setAuthError(null)}
        onDemoLogin={handleDemoLogin}
        authLoading={authLoading}
        authError={authError}
      />
    );
  }

  return (
    <div className="min-h-screen y2k-canvas text-[#1f1735] dark:text-[#f5f2ff] transition-colors duration-200">
      <SidebarNav
        activeTab={activeTab}
        onSelect={navigateToTab}
        user={user}
        branding={data.branding}
        navPrefs={sanitizedNav}
        onOpenSearch={() => setSearchOpen(true)}
        onLogout={handleLogout}
        pendingOrdersCount={pendingOrdersCount}
        lowStockCount={lowStockCount + expiringCount}
        upcomingBookingsCount={upcomingBookingsCount}
        simpleMode={simpleMode}
      />

      {/* Mobile compact header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/88 dark:bg-[#151026]/92 backdrop-blur-md border-b border-[#eae5f5] dark:border-[#2b2246] px-4 h-14 flex items-center justify-between gap-3 no-print">
        <button
          type="button"
          onClick={() => navigateToTab('dashboard')}
          className="font-display text-lg font-extrabold text-[#1f1735] dark:text-[#f5f2ff] flex items-center gap-2 min-w-0"
        >
          {data.branding.logoDataUrl && (
            <img
              src={data.branding.logoDataUrl}
              alt=""
              className="w-7 h-7 rounded-lg object-cover shrink-0 border border-[#e3dbf5] dark:border-[#342a54]"
            />
          )}
          <span className="truncate">{data.branding.appName}</span>
        </button>
        <div className="flex items-center gap-1.5 shrink-0">
          {unacceptedOrders.length > 0 && (
            <button
              type="button"
              onClick={() => navigateToTab('kds')}
              className="min-h-[36px] px-2.5 rounded-xl bg-gradient-to-r from-[#e11d48] to-[#f43f5e] text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
            >
              <BellRing className="w-3.5 h-3.5" />
              {unacceptedOrders.length} Baru
            </button>
          )}
          <button
            type="button"
            aria-label="Cari cepat"
            onClick={() => setSearchOpen(true)}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#3b3054] dark:text-[#d5cdee] hover:bg-[#f2edff] dark:hover:bg-[#231b3d]"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Menu lainnya"
            onClick={() => setMobileMenuOpen(true)}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#3b3054] dark:text-[#d5cdee] hover:bg-[#f2edff] dark:hover:bg-[#231b3d]"
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>
      </header>

      {/* Mobile drawer menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#120d24]/55 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative ml-auto w-72 max-w-[85vw] bg-white dark:bg-[#181329] h-full p-5 flex flex-col justify-between shadow-xl border-l border-[#eae5f5] dark:border-[#2b2246]">
            <div className="space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="font-display text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] truncate">
                  {data.branding.appName}
                </span>
                <button
                  type="button"
                  aria-label="Tutup menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f2edff] dark:hover:bg-[#2b2246] text-[#3b3054] dark:text-[#d5cdee] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-1.5">
                {visibleNavItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateToTab(item.id)}
                    className={`w-full min-h-[44px] px-4 rounded-2xl text-left font-bold text-sm transition ${
                      activeTab === item.id
                        ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white'
                        : 'text-[#3b3054] dark:text-[#d5cdee] hover:bg-[#f2edff] dark:hover:bg-[#231b3d]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-3 pt-4 border-t border-[#eae5f5] dark:border-[#2b2246]">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1f1735] dark:text-[#f5f2ff] truncate">
                  {user.name}
                </p>
                {user.email && (
                  <p className="text-xs text-[#6b5f87] dark:text-[#9f93be] truncate">{user.email}</p>
                )}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] hover:bg-[#ffe2ea] dark:hover:bg-[#3a162a] font-bold text-[#2c2047] dark:text-[#f1ecff] transition"
              >
                Keluar / Ganti Akun
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="lg:ml-64 bg-gradient-to-r from-[#f59e0b] to-[#ea580c] text-white px-4 py-3 text-sm sm:text-base font-bold flex items-center justify-center gap-2 no-print"
        >
          <WifiOff className="w-5 h-5 shrink-0" />
          <span>
            Sinyal lagi ngambek, tenang—datamu tetap aman dan bakal nyinkron sendiri pas online.
          </span>
        </div>
      )}

      {/* Main Content */}
      <main className="lg:ml-64 px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 lg:pb-10 max-w-7xl mx-auto">
        {activeTab !== 'dashboard' && (
          <div className="lg:hidden mb-4 no-print">
            <button
              type="button"
              onClick={() => navigateToTab('dashboard')}
              className="min-h-[44px] px-4 rounded-2xl y2k-card text-[#2c2047] dark:text-[#f1ecff] font-bold text-sm inline-flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Balik ke Beranda</span>
            </button>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            user={user}
            config={data.config}
            branding={data.branding}
            pendingOrdersCount={pendingOrdersCount}
            overdueOrdersCount={overdueOrdersCount}
            lowStockCount={lowStockCount}
            expiringCount={expiringCount}
            prepRemainingCount={prepRemainingCount}
            todayRevenue={todayRevenue}
            upcomingReservationsCount={upcomingReservationsCount}
            activePreOrdersCount={activePreOrdersCount}
            simpleMode={simpleMode}
            onToggleSimpleMode={() => setSimpleMode((v) => !v)}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((v) => !v)}
            onNavigate={navigateToTab}
            onUpdateDailyTarget={handleUpdateDailyTarget}
            onOpenUnitShopping={handleOpenUnitShopping}
            onOpenWaShare={(msg, phone) => openWaShare(msg, phone, 'Kirim Update via WhatsApp')}
          />
        )}

        {activeTab === 'pos' && (
          <MenuPosView
            user={user}
            recipes={data.recipes}
            stockItems={data.stockItems}
            menuCategories={data.categories.menu}
            recentOrders={data.orders.slice(0, 8)}
            preselectedTable={preselectedTable}
            onClearPreselectedTable={() => setPreselectedTable(undefined)}
            preselectedCustomer={preselectedCustomer}
            onClearPreselectedCustomer={() => setPreselectedCustomer(undefined)}
            onGoStock={() => navigateToTab('stock')}
            onCheckout={handlePosCheckout}
            onToggleAvailable={handleToggleRecipeAvailable}
            onSaveRecipeQuick={handleSaveRecipeQuick}
            onDeleteRecipe={(id) => {
              if (!canManageKitchen(user.role)) return;
              const target = data.recipes.find((r) => r.id === id);
              commitData((prev) => ({
                ...prev,
                recipes: prev.recipes.filter((r) => r.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Menu & Kasir',
                    `Menghapus menu "${target?.name || id}".`
                  )
                ),
              }));
              pushToast('info', 'Menu Dihapus', 'Menu telah dihapus dari katalog & resep.');
            }}
            onViewReceipt={(order) => setReceiptOrder(order)}
            onGoRecipes={() => navigateToTab('recipes')}
          />
        )}

        {activeTab === 'tables' && (
          <TablesView
            user={user}
            tables={data.diningTables}
            orders={data.orders}
            brandingName={data.branding.appName}
            onAddTable={(tbl) => {
              if (!canManageKitchen(user.role)) return;
              const created: DiningTable = {
                ...tbl,
                id: `tbl-${Date.now()}`,
              };
              commitData((prev) => ({
                ...prev,
                diningTables: [...prev.diningTables, created],
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'tambah',
                    'Meja & Bill',
                    `Menambah meja "${created.label}" (${created.capacity} kursi).`
                  )
                ),
              }));
              pushToast('success', 'Meja Ditambahkan', `${created.label} siap digunakan.`);
            }}
            onUpdateTable={(tbl) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                diningTables: prev.diningTables.map((t) => (t.id === tbl.id ? tbl : t)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Meja & Bill',
                    `Mengedit meja "${tbl.label}".`
                  )
                ),
              }));
              pushToast('success', 'Meja Diupdate', tbl.label);
            }}
            onDeleteTable={(id) => {
              if (!canManageKitchen(user.role)) return;
              const target = data.diningTables.find((t) => t.id === id);
              commitData((prev) => ({
                ...prev,
                diningTables: prev.diningTables.filter((t) => t.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Meja & Bill',
                    `Menghapus meja "${target?.label || id}".`
                  )
                ),
              }));
              pushToast('info', 'Meja Dihapus', 'Meja telah dihapus dari denah.');
            }}
            onSetTableManualStatus={(id, status) => {
              const target = data.diningTables.find((t) => t.id === id);
              commitData((prev) => ({
                ...prev,
                diningTables: prev.diningTables.map((t) =>
                  t.id === id ? { ...t, manualStatus: status } : t
                ),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Meja & Bill',
                    `Menandai ${target?.label || id} sebagai ${
                      status === 'siap_dibersihkan' ? 'Perlu Bersih' : 'Kosong / Bersih'
                    }.`
                  )
                ),
              }));
              pushToast(
                'success',
                status === 'siap_dibersihkan' ? 'Meja Ditandai Perlu Bersih' : 'Meja Siap Dipakai!',
                target?.label || ''
              );
            }}
            onOpenPosForTable={(tableLabel) => {
              setPreselectedTable(tableLabel);
              navigateToTab('pos');
            }}
            onGoKds={() => navigateToTab('kds')}
            onOpenWaShare={(msg, title) =>
              openWaShare(msg, data.config.headChefPhone, title || 'Kirim Split Bill via WA')
            }
          />
        )}

        {activeTab === 'bookings' && (
          <BookingsView
            user={user}
            brandingName={data.branding.appName}
            tables={data.diningTables}
            recipes={data.recipes}
            reservations={data.reservations}
            preOrders={data.preOrders}
            onAddReservation={(res) => {
              commitData((prev) => ({
                ...prev,
                reservations: [res, ...prev.reservations],
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'tambah',
                    'Reservasi & PO',
                    `Menambah reservasi ${res.guestName} (${res.tableLabel} · ${res.date} ${res.time}).`
                  )
                ),
              }));
              pushToast('success', 'Reservasi Disimpan', `${res.guestName} di ${res.tableLabel} (${res.time}).`);
            }}
            onUpdateReservation={(res) => {
              commitData((prev) => ({
                ...prev,
                reservations: prev.reservations.map((r) => (r.id === res.id ? res : r)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Reservasi & PO',
                    `Memperbarui reservasi ${res.guestName} (${res.status}).`
                  )
                ),
              }));
              pushToast('success', 'Reservasi Diupdate', `Data ${res.guestName} berhasil disimpan.`);
            }}
            onDeleteReservation={(id) => {
              if (!canManageKitchen(user.role)) return;
              const target = data.reservations.find((r) => r.id === id);
              commitData((prev) => ({
                ...prev,
                reservations: prev.reservations.filter((r) => r.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Reservasi & PO',
                    `Menghapus reservasi ${target?.guestName || id}.`
                  )
                ),
              }));
              pushToast('info', 'Reservasi Dihapus', 'Jadwal reservasi telah dihapus.');
            }}
            onCheckInReservationToPos={handleCheckInReservationToPos}
            onAddPreOrder={(po) => {
              commitData((prev) => ({
                ...prev,
                preOrders: [po, ...prev.preOrders],
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'tambah',
                    'Reservasi & PO',
                    `Menambah Pre-Order ${po.customerName} (${po.eventDate} ${po.eventTime}).`
                  )
                ),
              }));
              pushToast('success', 'Pre-Order Disimpan', `PO ${po.customerName} berhasil dibuat.`);
            }}
            onUpdatePreOrder={(po) => {
              commitData((prev) => ({
                ...prev,
                preOrders: prev.preOrders.map((p) => (p.id === po.id ? po : p)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Reservasi & PO',
                    `Memperbarui Pre-Order ${po.customerName} (${po.status}).`
                  )
                ),
              }));
              pushToast('success', 'Pre-Order Diupdate', `PO ${po.customerName} berhasil disimpan.`);
            }}
            onDeletePreOrder={(id) => {
              if (!canManageKitchen(user.role)) return;
              const target = data.preOrders.find((p) => p.id === id);
              commitData((prev) => ({
                ...prev,
                preOrders: prev.preOrders.filter((p) => p.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Reservasi & PO',
                    `Menghapus Pre-Order ${target?.customerName || id}.`
                  )
                ),
              }));
              pushToast('info', 'Pre-Order Dihapus', 'Catatan Pre-Order telah dihapus.');
            }}
            onSendPreOrderToKds={handleSendPreOrderToKds}
            onOpenUnitShopping={() => handleOpenUnitShopping('shopping')}
            onOpenWaShare={(msg, phone, title) =>
              openWaShare(msg, phone, title || 'Kirim Konfirmasi Reservasi / PO')
            }
          />
        )}

        {activeTab === 'prep' && (
          <PrepListView
            user={user}
            tasks={data.prepTasks}
            staffNames={staffNames}
            onToggleTask={(id) => {
              const target = data.prepTasks.find((t) => t.id === id);
              commitData((prev) => ({
                ...prev,
                prepTasks: prev.prepTasks.map((t) =>
                  t.id === id ? { ...t, completed: !t.completed } : t
                ),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'ceklis',
                    'Prep List',
                    `${target?.completed ? 'Membuka kembali' : 'Menyelesaikan'} misi "${target?.title || id}".`
                  )
                ),
              }));
            }}
            onAddTask={(task) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                prepTasks: [task, ...prev.prepTasks],
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'tambah',
                    'Prep List',
                    `Menambah misi prep "${task.title}".`
                  )
                ),
              }));
              pushToast('success', 'Misi Ditambahkan', `${task.title} masuk prep list.`);
            }}
            onUpdateTask={(task) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                prepTasks: prev.prepTasks.map((t) => (t.id === task.id ? task : t)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Prep List',
                    `Mengedit misi prep "${task.title}".`
                  )
                ),
              }));
              pushToast('success', 'Misi Diupdate', `${task.title} berhasil disimpan.`);
            }}
            onDeleteTask={(id) => {
              if (!canManageKitchen(user.role)) return;
              const target = data.prepTasks.find((t) => t.id === id);
              commitData((prev) => ({
                ...prev,
                prepTasks: prev.prepTasks.filter((t) => t.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Prep List',
                    `Menghapus misi prep "${target?.title || id}".`
                  )
                ),
              }));
              pushToast('info', 'Misi Dihapus', 'Tugas prep telah dihapus.');
            }}
            onBulkSetCompleted={(ids, completed) => {
              if (ids.length === 0) return;
              const idSet = new Set(ids);
              commitData((prev) => ({
                ...prev,
                prepTasks: prev.prepTasks.map((t) =>
                  idSet.has(t.id) ? { ...t, completed } : t
                ),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'ceklis',
                    'Prep List',
                    `${completed ? 'Menyelesaikan' : 'Membuka kembali'} ${ids.length} misi sekaligus.`
                  )
                ),
              }));
              pushToast(
                'success',
                completed ? 'Misi Ditandai Kelar!' : 'Misi Dibuka Lagi',
                `${ids.length} misi prep diperbarui sekaligus.`
              );
            }}
            onBulkDeleteTasks={(ids) => {
              if (!canManageKitchen(user.role) || ids.length === 0) return;
              const idSet = new Set(ids);
              commitData((prev) => ({
                ...prev,
                prepTasks: prev.prepTasks.filter((t) => !idSet.has(t.id)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Prep List',
                    `Menghapus massal ${ids.length} misi prep.`
                  )
                ),
              }));
              pushToast('info', 'Hapus Massal Sukses', `${ids.length} misi prep dihapus.`);
            }}
          />
        )}

        {activeTab === 'stock' && (
          <StockView
            user={user}
            items={data.stockItems}
            storageCategories={data.categories.storage}
            headChefPhone={data.config.headChefPhone}
            onOpenUnitShopping={handleOpenUnitShopping}
            onOpenWaShare={(msg, phone, title) => {
              const finalMsg =
                data.waTemplates.shopping !== DEFAULT_WA_TEMPLATES.shopping
                  ? renderWaTemplate(data.waTemplates.shopping, {
                      nama_resto: data.branding.appName,
                      tanggal: todayStr,
                      isi: msg,
                      nama_user: user.name,
                    })
                  : msg;
              openWaShare(finalMsg, phone, title);
            }}
            onAddItem={(item) => {
              commitData((prev) => ({
                ...prev,
                stockItems: [item, ...prev.stockItems],
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'tambah',
                    'Stok Dapur',
                    `Menambah bahan ${item.name} (${item.quantity} ${item.unit}).`
                  )
                ),
              }));
              pushToast('success', 'Bahan Disimpan', `${item.name} berhasil ditambahkan ke stok.`);
            }}
            onUpdateItem={(item) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                stockItems: prev.stockItems.map((s) => (s.id === item.id ? item : s)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Stok Dapur',
                    `Mengedit bahan ${item.name} (${item.quantity} ${item.unit}).`
                  )
                ),
              }));
              pushToast('success', 'Stok Diupdate', `${item.name} berhasil diperbarui.`);
            }}
            onDeleteItem={(id) => {
              if (!canManageKitchen(user.role)) return;
              const target = data.stockItems.find((s) => s.id === id);
              commitData((prev) => ({
                ...prev,
                stockItems: prev.stockItems.filter((s) => s.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Stok Dapur',
                    `Menghapus bahan ${target?.name || id}.`
                  )
                ),
              }));
              pushToast('info', 'Bahan Dihapus', 'Bahan telah dihapus dari daftar stok.');
            }}
            onAdjustQty={(id, delta) =>
              commitData((prev) => ({
                ...prev,
                stockItems: prev.stockItems.map((s) =>
                  s.id === id
                    ? {
                        ...s,
                        quantity: Math.max(0, Math.round((s.quantity + delta) * 100) / 100),
                        updatedAt: todayStr,
                      }
                    : s
                ),
              }))
            }
            onBulkAdjustQty={(ids, delta) => {
              if (ids.length === 0) return;
              const idSet = new Set(ids);
              commitData((prev) => ({
                ...prev,
                stockItems: prev.stockItems.map((s) =>
                  idSet.has(s.id)
                    ? {
                        ...s,
                        quantity: Math.max(0, Math.round((s.quantity + delta) * 100) / 100),
                        updatedAt: todayStr,
                      }
                    : s
                ),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Stok Dapur',
                    `Restock massal ${ids.length} bahan (${delta > 0 ? `+${delta}` : delta}).`
                  )
                ),
              }));
              pushToast(
                'success',
                'Restock Massal Berhasil',
                `${ids.length} bahan ditambah ${delta > 0 ? `+${delta}` : delta}.`
              );
            }}
            onBulkDeleteItems={(ids) => {
              if (!canManageKitchen(user.role) || ids.length === 0) return;
              const idSet = new Set(ids);
              commitData((prev) => ({
                ...prev,
                stockItems: prev.stockItems.filter((s) => !idSet.has(s.id)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Stok Dapur',
                    `Menghapus massal ${ids.length} bahan stok.`
                  )
                ),
              }));
              pushToast('info', 'Hapus Massal Sukses', `${ids.length} bahan dihapus dari stok.`);
            }}
          />
        )}

        {activeTab === 'recipes' && (
          <RecipesView
            user={user}
            recipes={data.recipes}
            stockItems={data.stockItems}
            menuCategories={data.categories.menu}
            onOpenUnitShopping={handleOpenUnitShopping}
            onAddRecipe={(recipe) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                recipes: [recipe, ...prev.recipes],
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'tambah',
                    'Resep & HPP',
                    `Menambah resep "${recipe.name}".`
                  )
                ),
              }));
              pushToast('success', 'Resep Ditambahkan', `${recipe.name} siap dipakai di KDS & HPP.`);
            }}
            onUpdateRecipe={(recipe) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                recipes: prev.recipes.map((r) => (r.id === recipe.id ? recipe : r)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Resep & HPP',
                    `Mengedit resep "${recipe.name}".`
                  )
                ),
              }));
              pushToast('success', 'Resep Diupdate', `${recipe.name} berhasil disimpan.`);
            }}
            onDeleteRecipe={(id) => {
              if (!canManageKitchen(user.role)) return;
              const target = data.recipes.find((r) => r.id === id);
              commitData((prev) => ({
                ...prev,
                recipes: prev.recipes.filter((r) => r.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Resep & HPP',
                    `Menghapus resep "${target?.name || id}".`
                  )
                ),
              }));
              pushToast('info', 'Resep Dihapus', 'Resep telah dihapus dari buku SOP.');
            }}
          />
        )}

        {activeTab === 'kds' && (
          <KitchenDisplayView
            user={user}
            orders={data.orders}
            recipes={data.recipes}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((v) => !v)}
            onAcceptOrder={handleAcceptOrder}
            onCompleteOrder={handleCompleteOrder}
            onDeliverOrder={handleDeliverOrder}
            onCreateOrder={handleCreateOrder}
            onUpdateOrder={(order) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                orders: prev.orders.map((o) => (o.id === order.id ? order : o)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Order KDS',
                    `Mengedit order ${order.orderCode} (${order.tableNumber} · ${order.status}).`
                  )
                ),
              }));
              pushToast('success', 'Order Diupdate', `Order ${order.orderCode} berhasil diubah.`);
            }}
            onDeleteOrder={(orderId) => {
              if (!canManageKitchen(user.role)) return;
              const target = data.orders.find((o) => o.id === orderId);
              commitData((prev) => ({
                ...prev,
                orders: prev.orders.filter((o) => o.id !== orderId),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Order KDS',
                    `Menghapus order ${target?.orderCode || orderId}.`
                  )
                ),
              }));
              pushToast('info', 'Order Dihapus', 'Kartu order telah dihapus dari KDS.');
            }}
            todayTotalOrders={todayTotalOrders}
          />
        )}

        {activeTab === 'waste' && (
          <FoodWasteView
            user={user}
            stockItems={data.stockItems}
            wastes={data.wastes}
            onAddWaste={(rec) => {
              commitData((prev) => ({
                ...prev,
                wastes: [rec, ...prev.wastes],
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'tambah',
                    'Food Waste',
                    `Mencatat waste ${rec.ingredientName} (${rec.quantity} ${rec.unit}).`
                  )
                ),
              }));
              pushToast(
                'warning',
                'Food Waste Dicatat',
                `${rec.ingredientName} dicatat sebagai buangan.`
              );
            }}
            onUpdateWaste={(rec) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                wastes: prev.wastes.map((w) => (w.id === rec.id ? rec : w)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Food Waste',
                    `Mengedit log waste ${rec.ingredientName}.`
                  )
                ),
              }));
              pushToast('success', 'Waste Diupdate', `${rec.ingredientName} berhasil disimpan.`);
            }}
            onDeleteWaste={(id) => {
              if (!canManageKitchen(user.role)) return;
              const target = data.wastes.find((w) => w.id === id);
              commitData((prev) => ({
                ...prev,
                wastes: prev.wastes.filter((w) => w.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Food Waste',
                    `Menghapus log waste ${target?.ingredientName || id}.`
                  )
                ),
              }));
              pushToast('info', 'Log Waste Dihapus', 'Catatan food waste telah dihapus.');
            }}
            onBulkDeleteWastes={(ids) => {
              if (!canManageKitchen(user.role) || ids.length === 0) return;
              const idSet = new Set(ids);
              commitData((prev) => ({
                ...prev,
                wastes: prev.wastes.filter((w) => !idSet.has(w.id)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Food Waste',
                    `Menghapus massal ${ids.length} log waste.`
                  )
                ),
              }));
              pushToast('info', 'Hapus Massal Sukses', `${ids.length} log waste dihapus.`);
            }}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView
            user={user}
            orders={data.orders}
            recipes={data.recipes}
            stockItems={data.stockItems}
            wastes={data.wastes}
            reservations={data.reservations}
            preOrders={data.preOrders}
            expenses={data.expenses}
            salesHistory={data.salesHistory}
            headChefPhone={data.config.headChefPhone}
            expenseCategories={data.categories.expense}
            waTemplateReport={data.waTemplates.report}
            brandingName={data.branding.appName}
            onOpenWaShare={openWaShare}
            onBulkDeleteExpenses={(ids) => {
              if (!canManageKitchen(user.role) || ids.length === 0) return;
              const idSet = new Set(ids);
              commitData((prev) => ({
                ...prev,
                expenses: prev.expenses.filter((e) => !idSet.has(e.id)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Laporan',
                    `Menghapus massal ${ids.length} log pengeluaran.`
                  )
                ),
              }));
              pushToast('info', 'Hapus Massal Sukses', `${ids.length} pengeluaran dihapus.`);
            }}
            onAddExpense={(rec) => {
              commitData((prev) => ({
                ...prev,
                expenses: [rec, ...prev.expenses],
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'tambah',
                    'Laporan',
                    `Mencatat pengeluaran "${rec.title}".`
                  )
                ),
              }));
              pushToast('success', 'Pengeluaran Dicatat', `${rec.title} sudah masuk laporan harian.`);
            }}
            onUpdateExpense={(rec) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                expenses: prev.expenses.map((e) => (e.id === rec.id ? rec : e)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Laporan',
                    `Mengedit pengeluaran "${rec.title}".`
                  )
                ),
              }));
              pushToast('success', 'Pengeluaran Diupdate', `${rec.title} berhasil diperbarui.`);
            }}
            onDeleteExpense={(id) => {
              if (!canManageKitchen(user.role)) return;
              const target = data.expenses.find((e) => e.id === id);
              commitData((prev) => ({
                ...prev,
                expenses: prev.expenses.filter((e) => e.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Laporan',
                    `Menghapus pengeluaran "${target?.title || id}".`
                  )
                ),
              }));
              pushToast('info', 'Pengeluaran Dihapus', 'Catatan pengeluaran telah dihapus.');
            }}
            onUpdateHistoryPoint={(point) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                salesHistory: prev.salesHistory.map((p) => (p.date === point.date ? point : p)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Laporan',
                    `Mengedit rekap harian ${point.label} (${point.date}).`
                  )
                ),
              }));
              pushToast('success', 'Rekap Diupdate', `Data grafik ${point.label} berhasil diubah.`);
            }}
          />
        )}

        {activeTab === 'team' && (
          <TeamView
            user={user}
            members={data.staffMembers}
            onAddMember={(member) => {
              if (!canManageKitchen(user.role)) return;
              const normalizedPhone = normalizeIndonesianPhone(member.phone);
              const created: StaffMember = {
                ...member,
                id: `mbr-${Date.now()}`,
                phone: normalizedPhone,
              };
              commitData((prev) => ({
                ...prev,
                staffMembers: [...prev.staffMembers, created],
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'tambah',
                    'Tim & Shift',
                    `Menambah kru ${created.name} (Shift ${created.shift}).`
                  )
                ),
              }));
              pushToast('success', 'Kru Ditambahkan', `${created.name} masuk jadwal shift.`);
            }}
            onUpdateMember={(member) => {
              if (!canManageKitchen(user.role)) return;
              const updated: StaffMember = {
                ...member,
                phone: normalizeIndonesianPhone(member.phone),
              };
              commitData((prev) => ({
                ...prev,
                staffMembers: prev.staffMembers.map((m) => (m.id === updated.id ? updated : m)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Tim & Shift',
                    `Mengedit data kru ${updated.name} (Shift ${updated.shift}).`
                  )
                ),
              }));
              pushToast('success', 'Data Kru Diupdate', `${updated.name} berhasil disimpan.`);
            }}
            onDeleteMember={(id) => {
              if (!canManageKitchen(user.role)) return;
              const target = data.staffMembers.find((m) => m.id === id);
              commitData((prev) => ({
                ...prev,
                staffMembers: prev.staffMembers.filter((m) => m.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Tim & Shift',
                    `Menghapus kru ${target?.name || id}.`
                  )
                ),
              }));
              pushToast('info', 'Kru Dihapus', 'Anggota tim sudah dihapus.');
            }}
            onOpenWa={(phone, msg) => {
              const target = data.staffMembers.find(
                (m) => normalizeIndonesianPhone(m.phone) === normalizeIndonesianPhone(phone)
              );
              const finalMsg =
                data.waTemplates.crew !== DEFAULT_WA_TEMPLATES.crew
                  ? renderWaTemplate(data.waTemplates.crew, {
                      nama_kru: target?.name || 'Tim',
                      nama_resto: data.branding.appName,
                      tanggal: todayStr,
                      isi: msg,
                      nama_user: user.name,
                    })
                  : msg;
              openWaShare(finalMsg, phone, 'Chat Kru via WhatsApp');
            }}
          />
        )}

        {activeTab === 'handover' && (
          <HandoverView
            user={user}
            notes={data.handoverNotes}
            checklists={data.checklists}
            onAddNote={(note) => {
              const created: HandoverNote = {
                ...note,
                id: `hnd-${Date.now()}`,
                createdAtMs: Date.now(),
              };
              commitData((prev) => ({
                ...prev,
                handoverNotes: [created, ...prev.handoverNotes],
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'tambah',
                    'Serah Terima',
                    `Menulis catatan handover (${created.priority}).`
                  )
                ),
              }));
              if (created.priority === 'penting' || created.priority === 'darurat') {
                sendAutoPush('handoverDaily', {
                  title: `Handover ${created.priority.toUpperCase()} (${created.shiftName})`,
                  body: created.content,
                  tag: `kh-handover-${created.id}`,
                  url: '/#handover',
                  urgent: created.priority === 'darurat',
                });
              }
              pushToast('success', 'Catatan Tersimpan', 'Pesan serah terima siap dibaca shift berikutnya.');
            }}
            onUpdateNote={(note) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                handoverNotes: prev.handoverNotes.map((n) => (n.id === note.id ? note : n)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Serah Terima',
                    `Mengedit catatan handover ${note.shiftName}.`
                  )
                ),
              }));
              pushToast('success', 'Catatan Diupdate', 'Perubahan berhasil disimpan.');
            }}
            onDeleteNote={(id) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                handoverNotes: prev.handoverNotes.filter((n) => n.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Serah Terima',
                    'Menghapus catatan serah terima shift.'
                  )
                ),
              }));
              pushToast('info', 'Catatan Dihapus', 'Pesan handover telah dihapus.');
            }}
            onToggleChecklist={(id) => {
              const now = new Date();
              const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
                now.getMinutes()
              ).padStart(2, '0')}`;
              const target = data.checklists.find((c) => c.id === id);
              commitData((prev) => ({
                ...prev,
                checklists: prev.checklists.map((c) =>
                  c.id === id
                    ? {
                        ...c,
                        checked: !c.checked,
                        checkedBy: !c.checked ? user.name : undefined,
                        checkedAt: !c.checked ? hhmm : undefined,
                      }
                    : c
                ),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'ceklis',
                    target?.phase === 'tutup' ? 'Checklist Tutup' : 'Checklist Buka',
                    `${target?.checked ? 'Membatalkan' : 'Menyelesaikan'} "${target?.title || id}".`
                  )
                ),
              }));
            }}
            onAddChecklist={(phase: ChecklistPhase, title: string) => {
              if (!canManageKitchen(user.role)) return;
              const created: ShiftChecklistItem = {
                id: `chk-${Date.now()}`,
                phase,
                title: title.trim(),
                checked: false,
              };
              commitData((prev) => ({
                ...prev,
                checklists: [...prev.checklists, created],
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'tambah',
                    phase === 'buka' ? 'Checklist Buka' : 'Checklist Tutup',
                    `Menambah poin checklist "${created.title}".`
                  )
                ),
              }));
            }}
            onUpdateChecklist={(item) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                checklists: prev.checklists.map((c) => (c.id === item.id ? item : c)),
              }));
            }}
            onDeleteChecklist={(id) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                checklists: prev.checklists.filter((c) => c.id !== id),
              }));
            }}
            onResetChecklists={(phase: ChecklistPhase) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                checklists: prev.checklists.map((c) =>
                  c.phase === phase
                    ? { ...c, checked: false, checkedBy: undefined, checkedAt: undefined }
                    : c
                ),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'reset',
                    phase === 'buka' ? 'Checklist Buka' : 'Checklist Tutup',
                    `Mereset semua centang checklist ${phase} dapur.`
                  )
                ),
              }));
              pushToast('info', 'Checklist Direset', `Semua item ${phase} dapur siap dicentang ulang.`);
            }}
            onCheckAllChecklists={(phase: ChecklistPhase) => {
              const now = new Date();
              const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
                now.getMinutes()
              ).padStart(2, '0')}`;
              commitData((prev) => ({
                ...prev,
                checklists: prev.checklists.map((c) =>
                  c.phase === phase
                    ? { ...c, checked: true, checkedBy: user.name, checkedAt: hhmm }
                    : c
                ),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'ceklis',
                    phase === 'buka' ? 'Checklist Buka' : 'Checklist Tutup',
                    `Mencentang semua item checklist ${phase} dapur sekaligus.`
                  )
                ),
              }));
              pushToast('success', 'Checklist Lengkap!', `Semua poin ${phase} dapur udah tercentang.`);
            }}
            onShareWa={(msg) => {
              const finalMsg =
                data.waTemplates.handover !== DEFAULT_WA_TEMPLATES.handover
                  ? renderWaTemplate(data.waTemplates.handover, {
                      nama_resto: data.branding.appName,
                      tanggal: todayStr,
                      shift: 'Handover',
                      isi: msg,
                      nama_user: user.name,
                    })
                  : msg;
              openWaShare(finalMsg, data.config.headChefPhone, 'Kirim Serah Terima Shift');
            }}
          />
        )}

        {activeTab === 'suppliers' && (
          <SuppliersView
            user={user}
            suppliers={data.suppliers}
            purchaseLogs={data.purchaseLogs}
            stockItems={data.stockItems}
            onAddSupplier={(supplier) => {
              if (!canManageKitchen(user.role)) return;
              const created: Supplier = {
                ...supplier,
                id: `sup-${Date.now()}`,
                phone: normalizeIndonesianPhone(supplier.phone),
              };
              commitData((prev) => ({
                ...prev,
                suppliers: [created, ...prev.suppliers],
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'tambah',
                    'Supplier',
                    `Menambah supplier "${created.name}".`
                  )
                ),
              }));
              pushToast('success', 'Supplier Disimpan', `${created.name} masuk database supplier.`);
            }}
            onUpdateSupplier={(supplier) => {
              if (!canManageKitchen(user.role)) return;
              const updated: Supplier = {
                ...supplier,
                phone: normalizeIndonesianPhone(supplier.phone),
              };
              commitData((prev) => ({
                ...prev,
                suppliers: prev.suppliers.map((s) => (s.id === updated.id ? updated : s)),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Supplier',
                    `Memperbarui supplier "${updated.name}".`
                  )
                ),
              }));
              pushToast('success', 'Supplier Diupdate', updated.name);
            }}
            onDeleteSupplier={(id) => {
              if (!canManageKitchen(user.role)) return;
              const target = data.suppliers.find((s) => s.id === id);
              commitData((prev) => ({
                ...prev,
                suppliers: prev.suppliers.filter((s) => s.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Supplier',
                    `Menghapus supplier "${target?.name || id}".`
                  )
                ),
              }));
              pushToast('info', 'Supplier Dihapus', 'Kontak supplier sudah dihapus.');
            }}
            onAddPurchase={(purchase, autoRestock, autoExpense) => {
              if (!canManageKitchen(user.role)) return;
              const created: PurchaseLog = {
                ...purchase,
                id: `buy-${Date.now()}`,
                autoRestocked: Boolean(autoRestock && purchase.stockItemId),
                autoExpensed: Boolean(autoExpense),
              };
              commitData((prev) => {
                let nextStock = prev.stockItems;
                if (autoRestock && created.stockItemId) {
                  nextStock = prev.stockItems.map((s) =>
                    s.id === created.stockItemId
                      ? {
                          ...s,
                          quantity: Math.round((s.quantity + created.quantity) * 100) / 100,
                          updatedAt: created.date || todayStr,
                        }
                      : s
                  );
                }
                let nextExpenses = prev.expenses;
                if (autoExpense) {
                  const expRec: ExpenseRecord = {
                    id: `exp-buy-${Date.now()}`,
                    title: `Belanja: ${created.itemName} (${created.supplierName})`,
                    category: prev.categories.expense[0] || 'Bahan Baku',
                    amount: created.totalCost,
                    date: created.date || todayStr,
                    note: created.note || `${created.quantity} ${created.unit}`,
                  };
                  nextExpenses = [expRec, ...prev.expenses];
                }
                return {
                  ...prev,
                  purchaseLogs: [created, ...prev.purchaseLogs],
                  stockItems: nextStock,
                  expenses: nextExpenses,
                  activityLogs: prependActivity(
                    prev.activityLogs,
                    makeActivityEntry(
                      user.name,
                      user.role,
                      'tambah',
                      'Belanja',
                      `Mencatat belanja ${created.quantity} ${created.unit} ${created.itemName} dari ${created.supplierName}.`
                    )
                  ),
                };
              });
              pushToast(
                'success',
                'Belanja Tercatat!',
                `${created.itemName}${autoRestock && created.stockItemId ? ' · stok auto tambah' : ''}${autoExpense ? ' · masuk laporan pengeluaran' : ''}.`
              );
            }}
            onDeletePurchase={(id) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                purchaseLogs: prev.purchaseLogs.filter((p) => p.id !== id),
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Belanja',
                    'Menghapus riwayat belanja supplier.'
                  )
                ),
              }));
              pushToast('info', 'Riwayat Dihapus', 'Catatan belanja sudah dihapus.');
            }}
            onOpenWaShare={(msg, phone, title) => {
              const finalMsg =
                data.waTemplates.shopping !== DEFAULT_WA_TEMPLATES.shopping
                  ? renderWaTemplate(data.waTemplates.shopping, {
                      nama_resto: data.branding.appName,
                      tanggal: todayStr,
                      isi: msg,
                      nama_user: user.name,
                    })
                  : msg;
              openWaShare(finalMsg, phone, title);
            }}
          />
        )}

        {activeTab === 'guide' && (
          <GuideView
            headChefPhone={data.config.headChefPhone}
            onNavigate={navigateToTab}
            onOpenWaShare={(msg, phone) => openWaShare(msg, phone, 'Kirim Bantuan via WhatsApp')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            user={user}
            config={data.config}
            branding={data.branding}
            categories={data.categories}
            navPrefs={sanitizedNav}
            waTemplates={data.waTemplates}
            rolePins={data.rolePins}
            waContacts={data.waContacts}
            activityLogs={data.activityLogs}
            theme={theme}
            onChangeTheme={setTheme}
            pushPrefs={data.pushPrefs}
            onUpdatePushPrefs={(next) => {
              commitData((prev) => ({
                ...prev,
                pushPrefs: next,
              }));
            }}
            onSendDailySummaryNow={handleSendDailySummaryNow}
            simpleMode={simpleMode}
            soundEnabled={soundEnabled}
            onChangeRole={handleChangeRole}
            onUpdateRolePin={handleUpdateRolePin}
            onUpdateProfileName={handleUpdateProfileName}
            onUpdateConfig={(next) => {
              const normalizedPhone =
                normalizeIndonesianPhone(next.headChefPhone) || next.headChefPhone;
              commitData((prev) => ({
                ...prev,
                config: { ...next, headChefPhone: normalizedPhone },
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Pengaturan',
                    `Memperbarui pengaturan dapur (${next.name}).`
                  )
                ),
              }));
            }}
            onUpdateBranding={(next) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                branding: next,
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Studio Branding',
                    `Mengubah branding resto menjadi "${next.appName}".`
                  )
                ),
              }));
            }}
            onUpdateCategories={(next) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                categories: next,
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Kategori',
                    'Memperbarui daftar kategori custom.'
                  )
                ),
              }));
            }}
            onUpdateNavPrefs={(next) => {
              if (!canManageKitchen(user.role)) return;
              const safe = sanitizeNavPrefs(next, ALL_NAV_TABS);
              commitData((prev) => ({
                ...prev,
                navPrefs: safe,
              }));
            }}
            onUpdateWaTemplates={(next) => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                waTemplates: next,
                activityLogs: prependActivity(
                  prev.activityLogs,
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'edit',
                    'Template WA',
                    'Memperbarui template pesan WhatsApp otomatis.'
                  )
                ),
              }));
            }}
            onExportBackup={handleExportBackup}
            onRestoreBackup={handleRestoreBackup}
            onAddWaContact={handleAddWaContact}
            onUpdateWaContact={handleUpdateWaContact}
            onDeleteWaContact={handleDeleteWaContact}
            onClearActivityLogs={() => {
              if (!canManageKitchen(user.role)) return;
              commitData((prev) => ({
                ...prev,
                activityLogs: [
                  makeActivityEntry(
                    user.name,
                    user.role,
                    'hapus',
                    'Riwayat',
                    'Membersihkan riwayat aktivitas sebelumnya.'
                  ),
                ],
              }));
              pushToast('info', 'Riwayat Dibersihkan', 'Log aktivitas lama sudah dihapus.');
            }}
            onToggleSimpleMode={() => setSimpleMode((v) => !v)}
            onToggleSound={() => setSoundEnabled((v) => !v)}
            onResetDemoData={handleResetDemoData}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* Global Quick Search Modal (Ctrl+K) */}
      <GlobalSearchModal
        open={searchOpen}
        recipes={data.recipes}
        stockItems={data.stockItems}
        orders={data.orders}
        prepTasks={data.prepTasks}
        staffMembers={data.staffMembers}
        suppliers={data.suppliers}
        reservations={data.reservations}
        preOrders={data.preOrders}
        navItems={visibleNavItems}
        onSelectTab={(tab) => {
          navigateToTab(tab);
          setSearchOpen(false);
        }}
        onClose={() => setSearchOpen(false)}
      />

      {/* Unit Converter & Auto Shopping Calculator Modal */}
      <UnitShoppingModal
        open={unitShoppingState.open}
        initialTab={unitShoppingState.tab}
        recipes={data.recipes}
        stockItems={data.stockItems}
        preOrders={data.preOrders}
        brandingName={data.branding.appName}
        headChefPhone={data.config.headChefPhone}
        onOpenWaShare={(msg, phone, title) =>
          openWaShare(msg, phone, title || 'Kirim Daftar Belanja Otomatis')
        }
        onClose={() => setUnitShoppingState((prev) => ({ ...prev, open: false }))}
      />

      {/* Digital POS Receipt Modal */}
      <ReceiptModal
        open={Boolean(receiptOrder)}
        order={receiptOrder}
        branding={data.branding}
        receiptTemplate={data.waTemplates.receipt}
        onShareWa={(message) => {
          openWaShare(message, data.config.headChefPhone, 'Kirim Struk Digital ke WhatsApp');
        }}
        onClose={() => setReceiptOrder(null)}
      />

      {/* Shared Multi-Contact WhatsApp Share Modal */}
      <WaShareModal
        open={waModal.open}
        title={waModal.title}
        initialMessage={waModal.message}
        contacts={data.waContacts}
        defaultPhone={waModal.defaultPhone}
        onSaveContact={handleAddWaContact}
        onSentLog={(recipientName, phone) => {
          logActivity('wa', 'WhatsApp', `Mengirim pesan WA ke ${recipientName} (+${phone}).`);
        }}
        onClose={() => setWaModal((prev) => ({ ...prev, open: false }))}
      />

      {/* Toast Notifications */}
      <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] no-print pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-2xl border p-4 shadow-lg backdrop-blur-md flex items-start gap-3 ${
              t.tone === 'warning'
                ? 'bg-[#ffe8dc]/95 dark:bg-[#3d2116]/95 border-[#f9c2a6] dark:border-[#6e3e27] text-[#63250b] dark:text-[#ffe0cf]'
                : t.tone === 'danger'
                ? 'bg-[#ffe2ea]/95 dark:bg-[#401528]/95 border-[#f9b1c6] dark:border-[#78294c] text-[#6d122c] dark:text-[#ffd6e2]'
                : t.tone === 'success'
                ? 'bg-[#ddf8ee]/95 dark:bg-[#0e352b]/95 border-[#ace3ce] dark:border-[#1f5d4d] text-[#0b4a37] dark:text-[#c7f9e7]'
                : 'bg-[#eee4ff]/95 dark:bg-[#2b1d4a]/95 border-[#cfb5fb] dark:border-[#523987] text-[#3d1c75] dark:text-[#e6dcff]'
            }`}
          >
            {t.tone === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm">{t.title}</p>
              <p className="text-sm opacity-90 mt-0.5">{t.message}</p>
            </div>
            <button
              type="button"
              aria-label="Tutup notifikasi"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KitchenHelperApp />
    </ErrorBoundary>
  );
}
