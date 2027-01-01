import type {
  ActiveTab,
  BrandingConfig,
  ExpenseRecord,
  FoodWasteRecord,
  KitchenOrder,
  NavPreferences,
  OrderItem,
  PrepTask,
  Recipe,
  StaffMember,
  StockHealthStatus,
  StockItem,
  Supplier,
} from '../types/kitchen';

export function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return 'Rp ' + safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Normalize Indonesian phone numbers to WhatsApp wa.me format (628...).
 * Supports: 0812-3456-7890, +62 812 3456 7890, 81234567890, 620812...
 */
export function normalizeIndonesianPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0062')) return `62${digits.slice(4)}`;
  if (digits.startsWith('620')) return `62${digits.slice(3)}`;
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function isValidWaPhone(raw: string): boolean {
  const normalized = normalizeIndonesianPhone(raw);
  return /^\d{9,15}$/.test(normalized);
}

export function buildWaLink(rawPhone: string, message: string): string {
  const phone = normalizeIndonesianPhone(rawPhone);
  if (!isValidWaPhone(phone)) return '';
  return `https://wa.me/${phone}?text=${encodeURIComponent(message || '')}`;
}

export function getDaysUntilExpiry(expiryDate: string, todayStr: string): number {
  const exp = new Date(`${expiryDate}T00:00:00`).getTime();
  const today = new Date(`${todayStr}T00:00:00`).getTime();
  if (Number.isNaN(exp) || Number.isNaN(today)) return 999;
  return Math.round((exp - today) / (1000 * 60 * 60 * 24));
}

export function getStockStatus(item: StockItem, todayStr: string): StockHealthStatus {
  const daysLeft = getDaysUntilExpiry(item.expiryDate, todayStr);
  if (item.quantity <= 0) return 'habis';
  if (daysLeft < 0) return 'expired';
  if (daysLeft <= 2) return 'mau_expired';
  if (item.quantity <= item.minQuantity) return 'menipis';
  return 'aman';
}

export function getStockStatusLabel(status: StockHealthStatus): string {
  switch (status) {
    case 'habis':
      return 'Habis';
    case 'expired':
      return 'Expired';
    case 'mau_expired':
      return 'Mau Expired';
    case 'menipis':
      return 'Menipis';
    default:
      return 'Aman';
  }
}

export function calculateRecipeIngredients(recipe: Recipe, targetPortions: number) {
  const safeBase = recipe.basePortions > 0 ? recipe.basePortions : 1;
  const safeTarget = Math.max(1, targetPortions);
  const factor = safeTarget / safeBase;
  return recipe.ingredients.map((ing) => ({
    ...ing,
    scaledAmount: Math.round(ing.amount * factor * 100) / 100,
  }));
}

export interface RecipeHppBreakdownItem {
  stockItemId: string;
  name: string;
  amount: number;
  unit: string;
  unitCost: number;
  lineCost: number;
}

export interface RecipeHppSummary {
  items: RecipeHppBreakdownItem[];
  totalBatchCost: number;
  hppPerPortion: number;
  sellingPrice: number;
  grossProfitPerPortion: number;
  foodCostPct: number;
  marginPct: number;
  health: 'sehat' | 'waspada' | 'tipis';
  recommendedPriceAt: (targetFoodCostPct: number) => number;
}

export function calculateRecipeHpp(recipe: Recipe, stockItems: StockItem[]): RecipeHppSummary {
  const safeBase = recipe.basePortions > 0 ? recipe.basePortions : 1;
  const items: RecipeHppBreakdownItem[] = recipe.ingredients.map((ing) => {
    const matched = stockItems.find((s) => s.id === ing.stockItemId);
    const unitCost = matched ? matched.unitCost : 0;
    const lineCost = Math.round(ing.amount * unitCost);
    return {
      stockItemId: ing.stockItemId,
      name: matched?.name || ing.name,
      amount: ing.amount,
      unit: ing.unit,
      unitCost,
      lineCost,
    };
  });
  const totalBatchCost = items.reduce((acc, i) => acc + i.lineCost, 0);
  const hppPerPortion = Math.round(totalBatchCost / safeBase);
  const sellingPrice = Math.max(0, recipe.price);
  const grossProfitPerPortion = sellingPrice - hppPerPortion;
  const foodCostPct = sellingPrice > 0 ? Math.round((hppPerPortion / sellingPrice) * 1000) / 10 : 0;
  const marginPct = sellingPrice > 0 ? Math.round((grossProfitPerPortion / sellingPrice) * 1000) / 10 : 0;
  const health: RecipeHppSummary['health'] =
    foodCostPct <= 35 ? 'sehat' : foodCostPct <= 45 ? 'waspada' : 'tipis';

  const recommendedPriceAt = (targetFoodCostPct: number) => {
    const safePct = Math.max(10, Math.min(90, targetFoodCostPct));
    const raw = hppPerPortion / (safePct / 100);
    return Math.ceil(raw / 1000) * 1000;
  };

  return {
    items,
    totalBatchCost,
    hppPerPortion,
    sellingPrice,
    grossProfitPerPortion,
    foodCostPct,
    marginPct,
    health,
    recommendedPriceAt,
  };
}

export interface StockDeductionResult {
  updatedStock: StockItem[];
  lowStockAlerts: StockItem[];
  deductedSummary: string[];
}

export function deductStockForOrder(
  stockItems: StockItem[],
  recipes: Recipe[],
  order: KitchenOrder,
  todayStr: string
): StockDeductionResult {
  const deductionMap = new Map<string, number>();
  const summary: string[] = [];

  for (const orderItem of order.items) {
    const recipe = recipes.find((r) => r.id === orderItem.recipeId);
    if (!recipe) continue;
    const perPortionFactor = orderItem.quantity / (recipe.basePortions || 1);
    for (const ing of recipe.ingredients) {
      const deductQty = ing.amount * perPortionFactor;
      const prev = deductionMap.get(ing.stockItemId) || 0;
      deductionMap.set(ing.stockItemId, prev + deductQty);
    }
  }

  const lowStockAlerts: StockItem[] = [];
  const updatedStock = stockItems.map((item) => {
    const delta = deductionMap.get(item.id);
    if (!delta) return item;
    const nextQty = Math.max(0, Math.round((item.quantity - delta) * 100) / 100);
    summary.push(`${item.name} -${Math.round(delta * 100) / 100} ${item.unit}`);
    const updated: StockItem = {
      ...item,
      quantity: nextQty,
      updatedAt: todayStr,
    };
    if (nextQty <= item.minQuantity) {
      lowStockAlerts.push(updated);
    }
    return updated;
  });

  return { updatedStock, lowStockAlerts, deductedSummary: summary };
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function isWithinGeofence(
  userLat: number,
  userLng: number,
  kitchenLat: number,
  kitchenLng: number,
  radiusMeters: number
): { within: boolean; distanceMeters: number } {
  const distanceMeters = calculateDistanceMeters(userLat, userLng, kitchenLat, kitchenLng);
  return {
    within: distanceMeters <= radiusMeters,
    distanceMeters,
  };
}

export function calculateShiftLateness(checkInHHMM: string, shiftStartHHMM: string): number {
  const parseMinutes = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
    if (Number.isNaN(h) || Number.isNaN(m)) return 0;
    return h * 60 + m;
  };
  const diff = parseMinutes(checkInHHMM) - parseMinutes(shiftStartHHMM);
  return diff > 0 ? diff : 0;
}

export function getActiveShiftLabel(hour: number): { name: string; range: string } {
  if (hour >= 7 && hour < 15) return { name: 'Shift Pagi', range: '07:00 - 15:00' };
  if (hour >= 15 && hour < 23) return { name: 'Shift Sore', range: '15:00 - 23:00' };
  return { name: 'Shift Malam', range: '23:00 - 07:00' };
}

export function getOrderElapsedMinutes(order: KitchenOrder, nowMs: number): number {
  const endRef =
    order.status === 'selesai' || order.status === 'diantar'
      ? order.completedAtMs || nowMs
      : nowMs;
  return Math.max(0, Math.floor((endRef - order.createdAtMs) / 60000));
}

export function isOrderOverdue(order: KitchenOrder, nowMs: number, thresholdMinutes = 15): boolean {
  if (order.status === 'selesai' || order.status === 'diantar') return false;
  return getOrderElapsedMinutes(order, nowMs) >= thresholdMinutes;
}

export function sortOrdersByPriority(orders: KitchenOrder[], nowMs: number): KitchenOrder[] {
  const rank: Record<KitchenOrder['status'], number> = {
    baru: 0,
    dimasak: 1,
    selesai: 2,
    diantar: 3,
  };
  return [...orders].sort((a, b) => {
    const aOver = isOrderOverdue(a, nowMs) ? -1 : 0;
    const bOver = isOrderOverdue(b, nowMs) ? -1 : 0;
    if (aOver !== bOver) return aOver - bOver;
    if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
    return a.createdAtMs - b.createdAtMs;
  });
}

export function buildShoppingListText(items: StockItem[], todayStr: string): string {
  const needed = items.filter((item) => {
    const st = getStockStatus(item, todayStr);
    return st === 'habis' || st === 'menipis';
  });
  if (needed.length === 0) {
    return 'Semua stok dapur aman hari ini.';
  }
  const lines = needed.map((item, idx) => {
    const status = item.quantity <= 0 ? 'HABIS' : 'MENIPIS';
    const orderQty = Math.max(1, Math.ceil(item.minQuantity * 2 - item.quantity));
    return `${idx + 1}. ${item.name} (${status}) — sisa ${item.quantity} ${item.unit}, saran beli ${orderQty} ${item.unit}`;
  });
  return `*DAFTAR BELANJA DAPUR (${todayStr})*\n\n${lines.join('\n')}\n\nDikirim dari Kitchen Helper`;
}

export function calculateDailySummary(
  orders: KitchenOrder[],
  expenses: ExpenseRecord[],
  wastes: FoodWasteRecord[],
  todayStr: string
) {
  const todayOrders = orders.filter((o) => {
    const d = new Date(o.createdAtMs);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}` === todayStr;
  });
  const totalOrders = todayOrders.length;
  const totalRevenue = todayOrders.reduce((acc, o) => acc + o.totalAmount, 0);
  const totalExpense = expenses
    .filter((e) => e.date === todayStr)
    .reduce((acc, e) => acc + e.amount, 0);
  const totalWasteLoss = wastes
    .filter((w) => w.date === todayStr)
    .reduce((acc, w) => acc + w.estimatedLoss, 0);

  return {
    totalOrders,
    totalRevenue,
    totalExpense,
    totalWasteLoss,
    estimatedProfit: totalRevenue - totalExpense - totalWasteLoss,
  };
}

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface PosTotalsResult {
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  change: number;
  shortage: number;
  isPaidEnough: boolean;
}

export function calculatePosTotals(
  items: Pick<OrderItem, 'unitPrice' | 'quantity'>[],
  rawDiscount = 0,
  rawPaid = 0
): PosTotalsResult {
  const subtotal = items.reduce(
    (sum, item) => sum + Math.max(0, Number(item.unitPrice) || 0) * Math.max(0, Number(item.quantity) || 0),
    0
  );
  const discount = Math.min(subtotal, Math.max(0, Math.round(Number(rawDiscount) || 0)));
  const total = Math.max(0, subtotal - discount);
  const paid = Math.max(0, Math.round(Number(rawPaid) || 0));
  const diff = paid - total;
  return {
    subtotal,
    discount,
    total,
    paid,
    change: diff > 0 ? diff : 0,
    shortage: diff < 0 ? Math.abs(diff) : 0,
    isPaidEnough: paid >= total,
  };
}

/**
 * Plain-text interpolation for customizable WhatsApp message templates.
 * Replaces `{{key}}` safely without HTML injection.
 */
export function renderWaTemplate(template: string, vars: Record<string, string | number>): string {
  return String(template || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
    const val = vars[key];
    return val === undefined || val === null ? '' : String(val);
  });
}

export function buildReceiptText(
  order: KitchenOrder,
  branding: BrandingConfig,
  template?: string
): string {
  const dateObj = new Date(order.createdAtMs);
  const tanggal = `${String(dateObj.getDate()).padStart(2, '0')}/${String(
    dateObj.getMonth() + 1
  ).padStart(2, '0')}/${dateObj.getFullYear()} ${String(dateObj.getHours()).padStart(
    2,
    '0'
  )}:${String(dateObj.getMinutes()).padStart(2, '0')}`;
  const itemLines = order.items
    .map(
      (i) =>
        `${i.quantity}x ${i.name} — ${formatRupiah(i.unitPrice * i.quantity)}`
    )
    .join('\n');
  const subtotal = order.subtotalAmount ?? order.totalAmount;
  const discount = order.discountAmount ?? 0;
  const lines = [
    itemLines,
    '--------------------',
    `Subtotal: ${formatRupiah(subtotal)}`,
    ...(discount > 0 ? [`Diskon: -${formatRupiah(discount)}`] : []),
    `TOTAL: ${formatRupiah(order.totalAmount)}`,
    ...(order.paymentMethod ? [`Bayar (${order.paymentMethod}): ${formatRupiah(order.paidAmount ?? order.totalAmount)}`] : []),
    ...(typeof order.changeAmount === 'number' && order.changeAmount > 0
      ? [`Kembalian: ${formatRupiah(order.changeAmount)}`]
      : []),
    ...(order.notes ? [`Catatan: ${order.notes}`] : []),
  ].join('\n');

  const fallback = `*STRUK {{nama_resto}}*\nNo: {{kode_order}} · {{meja}} ({{tamu}})\nWaktu: {{tanggal}}\n--------------------\n{{isi}}\n\n{{footer}}`;
  return renderWaTemplate(template || fallback, {
    nama_resto: branding.appName,
    slogan: branding.slogan,
    kode_order: order.orderCode,
    meja: order.tableNumber,
    tamu: order.customerName,
    tanggal,
    isi: lines,
    total: formatRupiah(order.totalAmount),
    footer: branding.receiptFooter || 'Makasih udah order!',
  });
}

export const LOCKED_VISIBLE_TABS: readonly ActiveTab[] = ['dashboard', 'settings'];

export function sanitizeNavPrefs(
  prefs: Partial<NavPreferences> | undefined,
  allTabs: readonly ActiveTab[]
): NavPreferences {
  const validSet = new Set<ActiveTab>(allTabs);
  const rawOrder = Array.isArray(prefs?.order) ? prefs.order : [];
  const seen = new Set<ActiveTab>();
  const order: ActiveTab[] = [];
  for (const tab of rawOrder) {
    if (validSet.has(tab) && !seen.has(tab)) {
      order.push(tab);
      seen.add(tab);
    }
  }
  for (const tab of allTabs) {
    if (!seen.has(tab)) {
      order.push(tab);
      seen.add(tab);
    }
  }
  const hiddenSet = new Set<ActiveTab>(
    Array.isArray(prefs?.hidden)
      ? prefs.hidden.filter((t) => validSet.has(t) && !LOCKED_VISIBLE_TABS.includes(t))
      : []
  );
  return { order, hidden: Array.from(hiddenSet) };
}

export interface GlobalSearchResult {
  id: string;
  tab: ActiveTab;
  group: 'Navigasi' | 'Menu' | 'Stok' | 'Order' | 'Prep' | 'Tim' | 'Supplier';
  title: string;
  subtitle: string;
}

export function searchGlobalEntities(
  rawQuery: string,
  sources: {
    recipes: Recipe[];
    stockItems: StockItem[];
    orders: KitchenOrder[];
    prepTasks: PrepTask[];
    staffMembers: StaffMember[];
    suppliers: Supplier[];
    navItems: { id: ActiveTab; label: string }[];
  },
  limit = 24
): GlobalSearchResult[] {
  const q = rawQuery.trim().toLowerCase();
  const results: GlobalSearchResult[] = [];

  if (!q) {
    return sources.navItems.slice(0, 8).map((n) => ({
      id: `nav-${n.id}`,
      tab: n.id,
      group: 'Navigasi',
      title: n.label,
      subtitle: 'Lompat cepat ke halaman',
    }));
  }

  const push = (item: GlobalSearchResult) => {
    if (results.length < limit) results.push(item);
  };

  for (const n of sources.navItems) {
    if (n.label.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)) {
      push({ id: `nav-${n.id}`, tab: n.id, group: 'Navigasi', title: n.label, subtitle: 'Buka halaman' });
    }
  }
  for (const r of sources.recipes) {
    if (r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q)) {
      push({
        id: `rec-${r.id}`,
        tab: 'pos',
        group: 'Menu',
        title: r.name,
        subtitle: `${r.category} · ${formatRupiah(r.price)}${r.available === false ? ' · Habis' : ''}`,
      });
    }
  }
  for (const s of sources.stockItems) {
    if (s.name.toLowerCase().includes(q) || s.storage.toLowerCase().includes(q)) {
      push({
        id: `stk-${s.id}`,
        tab: 'stock',
        group: 'Stok',
        title: s.name,
        subtitle: `${s.quantity} ${s.unit} · ${s.storage}`,
      });
    }
  }
  for (const o of sources.orders) {
    if (
      o.orderCode.toLowerCase().includes(q) ||
      o.tableNumber.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.items.some((i) => i.name.toLowerCase().includes(q))
    ) {
      push({
        id: `ord-${o.id}`,
        tab: 'kds',
        group: 'Order',
        title: `${o.orderCode} · ${o.tableNumber}`,
        subtitle: `${o.customerName} · ${formatRupiah(o.totalAmount)}`,
      });
    }
  }
  for (const p of sources.prepTasks) {
    if (p.title.toLowerCase().includes(q) || p.assigneeName.toLowerCase().includes(q)) {
      push({
        id: `prep-${p.id}`,
        tab: 'prep',
        group: 'Prep',
        title: p.title,
        subtitle: `${p.assigneeName} · Deadline ${p.deadline}`,
      });
    }
  }
  for (const m of sources.staffMembers) {
    if (m.name.toLowerCase().includes(q) || m.shift.toLowerCase().includes(q) || m.role.toLowerCase().includes(q)) {
      push({
        id: `mbr-${m.id}`,
        tab: 'team',
        group: 'Tim',
        title: m.name,
        subtitle: `Shift ${m.shift} · ${m.shiftHours}`,
      });
    }
  }
  for (const sp of sources.suppliers) {
    if (
      sp.name.toLowerCase().includes(q) ||
      sp.category.toLowerCase().includes(q) ||
      sp.phone.toLowerCase().includes(q)
    ) {
      push({
        id: `sup-${sp.id}`,
        tab: 'suppliers',
        group: 'Supplier',
        title: sp.name,
        subtitle: `${sp.category} · +${sp.phone}`,
      });
    }
  }

  return results;
}

export interface BackupSummary {
  recipes: number;
  stockItems: number;
  orders: number;
  prepTasks: number;
  suppliers: number;
  purchaseLogs: number;
  staffMembers: number;
  expenses: number;
  wastes: number;
  exportedAt?: string;
  appName?: string;
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  summary?: BackupSummary;
  data?: Record<string, unknown>;
}

export function validateBackupPayload(rawText: string): BackupValidationResult {
  if (!rawText || !rawText.trim()) {
    return { valid: false, error: 'File backup kosong.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, error: 'Format file bukan JSON yang valid.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'Struktur backup tidak dikenali.' };
  }

  const root = parsed as Record<string, unknown>;
  const dataObj =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root;

  const requiredArrays = ['stockItems', 'orders', 'prepTasks'] as const;
  for (const key of requiredArrays) {
    if (!Array.isArray(dataObj[key])) {
      return {
        valid: false,
        error: `Koleksi wajib "${key}" tidak ditemukan atau rusak di file backup.`,
      };
    }
  }

  const optionalArrays = [
    'recipes',
    'attendance',
    'wastes',
    'expenses',
    'salesHistory',
    'staffMembers',
    'waContacts',
    'checklists',
    'handoverNotes',
    'activityLogs',
    'suppliers',
    'purchaseLogs',
  ] as const;

  for (const key of optionalArrays) {
    if (dataObj[key] !== undefined && !Array.isArray(dataObj[key])) {
      return {
        valid: false,
        error: `Koleksi "${key}" seharusnya berupa daftar (array).`,
      };
    }
  }

  const count = (key: string) => (Array.isArray(dataObj[key]) ? (dataObj[key] as unknown[]).length : 0);
  const brandingObj =
    dataObj.branding && typeof dataObj.branding === 'object'
      ? (dataObj.branding as Record<string, unknown>)
      : undefined;

  return {
    valid: true,
    data: dataObj,
    summary: {
      recipes: count('recipes'),
      stockItems: count('stockItems'),
      orders: count('orders'),
      prepTasks: count('prepTasks'),
      suppliers: count('suppliers'),
      purchaseLogs: count('purchaseLogs'),
      staffMembers: count('staffMembers'),
      expenses: count('expenses'),
      wastes: count('wastes'),
      exportedAt: typeof root.exportedAt === 'string' ? root.exportedAt : undefined,
      appName: typeof brandingObj?.appName === 'string' ? brandingObj.appName : undefined,
    },
  };
}

