import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { AlertTriangle, BellRing, Menu, WifiOff, X } from 'lucide-react';
import {
  auth,
  googleProvider,
  testConnection,
} from './lib/firebase';
import type {
  ActiveTab,
  AttendanceRecord,
  ExpenseRecord,
  FoodWasteRecord,
  KitchenAlertToast,
  KitchenConfig,
  KitchenOrder,
  PrepTask,
  StaffProfile,
  StockItem,
} from './types/kitchen';
import {
  CHEF_AVATAR_URL,
  INITIAL_CONFIG,
  SEED_RECIPES,
  createSeedAttendance,
  createSeedExpenses,
  createSeedHistory,
  createSeedOrders,
  createSeedPrepTasks,
  createSeedStock,
  createSeedWaste,
  getTodayStr,
} from './data/seedData';
import {
  deductStockForOrder,
  getStockStatus,
  isOrderOverdue,
} from './utils/kitchenLogic';
import { playKitchenBell, speakIndonesian } from './utils/sound';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { SidebarNav } from './components/SidebarNav';
import { DashboardView } from './components/DashboardView';
import { AttendanceView } from './components/AttendanceView';
import { StockView } from './components/StockView';
import { PrepListView } from './components/PrepListView';
import { RecipesView } from './components/RecipesView';
import { KitchenDisplayView } from './components/KitchenDisplayView';
import { FoodWasteView } from './components/FoodWasteView';
import { ReportsView } from './components/ReportsView';
import { GuideView } from './components/GuideView';

const STORAGE_KEY = 'kitchen_helper_state_v1';
const USER_KEY = 'kitchen_helper_user_v1';

interface PersistedState {
  config: KitchenConfig;
  stockItems: StockItem[];
  orders: KitchenOrder[];
  prepTasks: PrepTask[];
  attendance: AttendanceRecord[];
  wastes: FoodWasteRecord[];
  expenses: ExpenseRecord[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.stockItems && parsed.orders && parsed.prepTasks) {
        return {
          config: parsed.config || INITIAL_CONFIG,
          stockItems: parsed.stockItems,
          orders: parsed.orders,
          prepTasks: parsed.prepTasks,
          attendance: parsed.attendance || createSeedAttendance(),
          wastes: parsed.wastes || createSeedWaste(),
          expenses: parsed.expenses || createSeedExpenses(),
        };
      }
    }
  } catch {
    // fallback to seed
  }
  return {
    config: INITIAL_CONFIG,
    stockItems: createSeedStock(),
    orders: createSeedOrders(),
    prepTasks: createSeedPrepTasks(),
    attendance: createSeedAttendance(),
    wastes: createSeedWaste(),
    expenses: createSeedExpenses(),
  };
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

function KitchenHelperApp() {
  const isOnline = useOnlineStatus();
  const [user, setUser] = useState<StaffProfile | null>(() => loadInitialUser());
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [simpleMode, setSimpleMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<KitchenAlertToast[]>([]);
  const [data, setData] = useState<PersistedState>(() => loadInitialState());
  const [salesHistory] = useState(() => createSeedHistory());
  const [nowTick, setNowTick] = useState(() => Date.now());

  const channelRef = useRef<BroadcastChannel | null>(null);
  const todayStr = getTodayStr();

  const pushToast = useCallback((tone: KitchenAlertToast['tone'], title: string, message: string) => {
    const id = `tst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ id, tone, title, message }, ...prev].slice(0, 3));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  }, []);

  // Test Firebase connectivity once at startup
  useEffect(() => {
    testConnection().catch(() => {});
  }, []);

  // Subscribe to Firebase Auth changes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        const profile: StaffProfile = {
          uid: fbUser.uid,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Staff Dapur',
          email: fbUser.email || '',
          role: 'head_chef',
          avatarUrl: fbUser.photoURL || CHEF_AVATAR_URL,
          authMode: 'google',
        };
        setUser(profile);
        localStorage.setItem(USER_KEY, JSON.stringify(profile));
      }
    });
    return unsub;
  }, []);

  // Persist state to localStorage + BroadcastChannel for real-time multi-tab sync
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore quota errors
    }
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

  // Update timer every 15s for overdue checks
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const unacceptedOrders = useMemo(
    () => data.orders.filter((o) => o.status === 'baru'),
    [data.orders]
  );

  // Repeating alarm sound continuously while there is any unaccepted 'baru' order!
  useEffect(() => {
    if (!user || !soundEnabled || unacceptedOrders.length === 0) return;
    const ring = () => playKitchenBell('new_order');
    const id = window.setInterval(ring, 3800);
    return () => window.clearInterval(id);
  }, [user, soundEnabled, unacceptedOrders.length]);

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const profile: StaffProfile = {
        uid: cred.user.uid,
        name: cred.user.displayName || 'Staff Dapur',
        email: cred.user.email || '',
        role: 'head_chef',
        avatarUrl: cred.user.photoURL || CHEF_AVATAR_URL,
        authMode: 'google',
      };
      setUser(profile);
      localStorage.setItem(USER_KEY, JSON.stringify(profile));
      pushToast('success', 'Berhasil Masuk', `Selamat bertugas, ${profile.name}!`);
    } catch {
      setAuthError('Login Google dibatalkan atau pop-up diblokir. Anda tetap bisa langsung pilih peran di bawah.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDemoLogin = (profile: StaffProfile) => {
    setUser(profile);
    localStorage.setItem(USER_KEY, JSON.stringify(profile));
    if (profile.role === 'owner') {
      setActiveTab('reports');
    } else if (profile.role === 'cook') {
      setActiveTab('kds');
    } else {
      setActiveTab('dashboard');
    }
  };

  const handleLogout = async () => {
    try {
      if (user?.authMode === 'google') {
        await signOut(auth);
      }
    } catch {
      // ignore
    }
    localStorage.removeItem(USER_KEY);
    setUser(null);
  };

  // Stock & Order mutations with automatic stock deduction
  const handleCreateOrder = (
    tableNumber: string,
    customerName: string,
    recipeId: string,
    qty: number,
    notes: string
  ) => {
    const recipe = SEED_RECIPES.find((r) => r.id === recipeId) || SEED_RECIPES[0];
    const orderNum = 44 + data.orders.length;
    const newOrder: KitchenOrder = {
      id: `ord-${Date.now()}`,
      orderCode: `#0${orderNum}`,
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
      createdAtMs: Date.now(),
      stockDeducted: true,
    };

    const deduction = deductStockForOrder(data.stockItems, SEED_RECIPES, newOrder, todayStr);

    commitData((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders],
      stockItems: deduction.updatedStock,
    }));

    if (soundEnabled) {
      playKitchenBell('new_order');
      speakIndonesian(`Order baru masuk, ${tableNumber}, ${qty} ${recipe.name}`);
    }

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
    }
  };

  const handleAcceptOrder = (orderId: string) => {
    commitData((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      let nextStock = prev.stockItems;
      if (target && !target.stockDeducted) {
        nextStock = deductStockForOrder(prev.stockItems, SEED_RECIPES, target, todayStr).updatedStock;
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
  const todayTotalOrders = data.orders.filter((o) => {
    const d = new Date(o.createdAtMs);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    return key === todayStr;
  }).length;

  if (!user) {
    return (
      <LoginScreen
        onGoogleLogin={handleGoogleLogin}
        onDemoLogin={handleDemoLogin}
        authLoading={authLoading}
        authError={authError}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <SidebarNav
        activeTab={activeTab}
        onSelect={(tab) => {
          setActiveTab(tab);
          setMobileMenuOpen(false);
        }}
        user={user}
        onLogout={handleLogout}
        pendingOrdersCount={pendingOrdersCount}
        lowStockCount={lowStockCount + expiringCount}
        simpleMode={simpleMode}
      />

      {/* Mobile compact header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 h-14 flex items-center justify-between gap-3 no-print">
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="text-lg font-extrabold text-slate-900 whitespace-nowrap"
        >
          Kitchen Helper
        </button>
        <div className="flex items-center gap-2">
          {unacceptedOrders.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('kds')}
              className="min-h-[38px] px-3 rounded-lg bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1"
            >
              <BellRing className="w-4 h-4" />
              {unacceptedOrders.length} Baru
            </button>
          )}
          <button
            type="button"
            aria-label="Menu lainnya"
            onClick={() => setMobileMenuOpen(true)}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-700"
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>
      </header>

      {/* Mobile drawer menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative ml-auto w-72 max-w-[85vw] bg-white h-full p-5 flex flex-col justify-between shadow-xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xl font-extrabold text-slate-900">Semua Menu</span>
                <button
                  type="button"
                  aria-label="Tutup menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-1.5">
                {(
                  [
                    ['dashboard', 'Beranda'],
                    ['attendance', 'Absen Shift'],
                    ['prep', 'Prep List Harian'],
                    ['stock', 'Stok Dapur & Expired'],
                    ['kds', 'Order Masuk (KDS)'],
                    ['recipes', 'Resep Standar (SOP)'],
                    ['waste', 'Food Waste / Buangan'],
                    ['reports', 'Laporan Owner'],
                    ['guide', 'Cara Pakai (3 Langkah)'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full min-h-[48px] px-4 rounded-xl text-left font-bold text-base ${
                      activeTab === id
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 font-bold text-slate-800"
            >
              Keluar Akun
            </button>
          </div>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="lg:ml-64 bg-amber-600 text-white px-4 py-3 text-sm sm:text-base font-bold flex items-center justify-center gap-2 no-print"
        >
          <WifiOff className="w-5 h-5 shrink-0" />
          <span>Internet mati, data tetap tersimpan, nanti otomatis terkirim</span>
        </div>
      )}

      {/* Main Content */}
      <main className="lg:ml-64 px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 lg:pb-10 max-w-7xl mx-auto">
        {activeTab === 'dashboard' && (
          <DashboardView
            user={user}
            config={data.config}
            pendingOrdersCount={pendingOrdersCount}
            overdueOrdersCount={overdueOrdersCount}
            lowStockCount={lowStockCount}
            expiringCount={expiringCount}
            prepRemainingCount={prepRemainingCount}
            simpleMode={simpleMode}
            onToggleSimpleMode={() => setSimpleMode((v) => !v)}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((v) => !v)}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'attendance' && (
          <AttendanceView
            user={user}
            config={data.config}
            onUpdateConfig={(next) => commitData((prev) => ({ ...prev, config: next }))}
            records={data.attendance}
            onAddRecord={(rec) =>
              commitData((prev) => ({ ...prev, attendance: [rec, ...prev.attendance] }))
            }
            onCheckOut={(recordId) => {
              const now = new Date();
              const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
                now.getMinutes()
              ).padStart(2, '0')}`;
              commitData((prev) => ({
                ...prev,
                attendance: prev.attendance.map((r) =>
                  r.id === recordId ? { ...r, checkOutTime: hhmm } : r
                ),
              }));
              pushToast('success', 'Absen Pulang Tercatat', `Selamat istirahat! Jam pulang: ${hhmm}`);
            }}
          />
        )}

        {activeTab === 'prep' && (
          <PrepListView
            user={user}
            tasks={data.prepTasks}
            onToggleTask={(id) =>
              commitData((prev) => ({
                ...prev,
                prepTasks: prev.prepTasks.map((t) =>
                  t.id === id ? { ...t, completed: !t.completed } : t
                ),
              }))
            }
            onAddTask={(task) =>
              commitData((prev) => ({ ...prev, prepTasks: [task, ...prev.prepTasks] }))
            }
          />
        )}

        {activeTab === 'stock' && (
          <StockView
            user={user}
            items={data.stockItems}
            headChefPhone={data.config.headChefPhone}
            onAddItem={(item) => {
              commitData((prev) => ({ ...prev, stockItems: [item, ...prev.stockItems] }));
              pushToast('success', 'Bahan Disimpan', `${item.name} berhasil ditambahkan ke stok.`);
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
          />
        )}

        {activeTab === 'recipes' && <RecipesView recipes={SEED_RECIPES} />}

        {activeTab === 'kds' && (
          <KitchenDisplayView
            orders={data.orders}
            recipes={SEED_RECIPES}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((v) => !v)}
            onAcceptOrder={handleAcceptOrder}
            onCompleteOrder={handleCompleteOrder}
            onDeliverOrder={handleDeliverOrder}
            onCreateOrder={handleCreateOrder}
            todayTotalOrders={todayTotalOrders}
          />
        )}

        {activeTab === 'waste' && (
          <FoodWasteView
            user={user}
            stockItems={data.stockItems}
            wastes={data.wastes}
            onAddWaste={(rec) => {
              commitData((prev) => ({ ...prev, wastes: [rec, ...prev.wastes] }));
              pushToast('warning', 'Food Waste Dicatat', `${rec.ingredientName} dicatat sebagai buangan.`);
            }}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView
            orders={data.orders}
            stockItems={data.stockItems}
            wastes={data.wastes}
            attendance={data.attendance}
            expenses={data.expenses}
            salesHistory={salesHistory}
            headChefPhone={data.config.headChefPhone}
            onAddExpense={(rec) => {
              commitData((prev) => ({ ...prev, expenses: [rec, ...prev.expenses] }));
              pushToast('success', 'Pengeluaran Dicatat', `${rec.title} sudah masuk laporan harian.`);
            }}
          />
        )}

        {activeTab === 'guide' && (
          <GuideView headChefPhone={data.config.headChefPhone} onNavigate={setActiveTab} />
        )}
      </main>

      {/* Toast Notifications */}
      <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] no-print pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-2xl border p-4 shadow-lg flex items-start gap-3 ${
              t.tone === 'warning'
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : t.tone === 'danger'
                ? 'bg-red-50 border-red-300 text-red-950'
                : t.tone === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-blue-50 border-blue-300 text-blue-950'
            }`}
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm">{t.title}</p>
              <p className="text-sm opacity-90 mt-0.5">{t.message}</p>
            </div>
            <button
              type="button"
              aria-label="Tutup notifikasi"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="p-1 rounded-lg hover:bg-black/5"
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
