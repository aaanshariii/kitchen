import type {
  ActiveTab,
  BrandingConfig,
  DiningTable,
  ExpenseRecord,
  FoodWasteRecord,
  KitchenOrder,
  NavPreferences,
  OrderItem,
  PreOrder,
  PrepTask,
  PushChannelKey,
  PushNotificationPayload,
  Recipe,
  StaffMember,
  StockHealthStatus,
  StockItem,
  StockUnit,
  Supplier,
  TableReservation,
  TableStatus,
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

export function convertStockUnit(
  amount: number,
  fromUnit: StockUnit,
  toUnit: StockUnit
): number | null {
  if (!Number.isFinite(amount)) return null;
  if (fromUnit === toUnit) return amount;
  if (fromUnit === 'Kg' && toUnit === 'Gram') return amount * 1000;
  if (fromUnit === 'Gram' && toUnit === 'Kg') return amount / 1000;
  if (fromUnit === 'Liter' && toUnit === 'Ml') return amount * 1000;
  if (fromUnit === 'Ml' && toUnit === 'Liter') return amount / 1000;
  return null;
}

export interface RecipeServability {
  hasLinkedIngredients: boolean;
  maxPortions: number | null;
  limitingIngredientName?: string;
  limitingStockRemaining?: number;
  limitingUnit?: StockUnit;
  missingIngredients: string[];
  lowIngredients: string[];
  status: 'aman' | 'menipis' | 'habis' | 'unlinked';
}

export function calculateMaxServablePortions(
  recipe: Recipe,
  stockItems: StockItem[],
  lowThreshold = 5
): RecipeServability {
  const validIngredients = recipe.ingredients.filter(
    (ing) => ing.stockItemId && ing.amount > 0
  );
  if (validIngredients.length === 0) {
    return {
      hasLinkedIngredients: false,
      maxPortions: null,
      missingIngredients: [],
      lowIngredients: [],
      status: 'unlinked',
    };
  }

  const safeBase = recipe.basePortions > 0 ? recipe.basePortions : 1;
  let minPortions = Number.POSITIVE_INFINITY;
  let limitingIngredientName: string | undefined;
  let limitingStockRemaining: number | undefined;
  let limitingUnit: StockUnit | undefined;
  const missingIngredients: string[] = [];
  const lowIngredients: string[] = [];
  let linkedCount = 0;

  for (const ing of validIngredients) {
    const matched = stockItems.find((s) => s.id === ing.stockItemId);
    if (!matched) continue;
    const perPortionInIngUnit = ing.amount / safeBase;
    const perPortionInStockUnit = convertStockUnit(
      perPortionInIngUnit,
      ing.unit,
      matched.unit
    );
    if (perPortionInStockUnit === null || perPortionInStockUnit <= 0) continue;
    linkedCount += 1;

    const servable = Math.floor((Math.max(0, matched.quantity) + 1e-9) / perPortionInStockUnit);
    if (servable <= 0) {
      missingIngredients.push(matched.name);
    } else if (servable <= lowThreshold) {
      lowIngredients.push(matched.name);
    }

    if (servable < minPortions) {
      minPortions = servable;
      limitingIngredientName = matched.name;
      limitingStockRemaining = Math.round(matched.quantity * 100) / 100;
      limitingUnit = matched.unit;
    }
  }

  if (linkedCount === 0 || !Number.isFinite(minPortions)) {
    return {
      hasLinkedIngredients: false,
      maxPortions: null,
      missingIngredients: [],
      lowIngredients: [],
      status: 'unlinked',
    };
  }

  const maxPortions = Math.max(0, minPortions);
  const status: RecipeServability['status'] =
    maxPortions <= 0 ? 'habis' : maxPortions <= lowThreshold ? 'menipis' : 'aman';

  return {
    hasLinkedIngredients: true,
    maxPortions,
    limitingIngredientName,
    limitingStockRemaining,
    limitingUnit,
    missingIngredients,
    lowIngredients,
    status,
  };
}

export function calculateRecipeHpp(recipe: Recipe, stockItems: StockItem[]): RecipeHppSummary {
  const safeBase = recipe.basePortions > 0 ? recipe.basePortions : 1;
  const items: RecipeHppBreakdownItem[] = recipe.ingredients.map((ing) => {
    const matched = stockItems.find((s) => s.id === ing.stockItemId);
    const unitCost = matched ? matched.unitCost : 0;
    const qtyInStockUnit = matched
      ? convertStockUnit(ing.amount, ing.unit, matched.unit) ?? ing.amount
      : ing.amount;
    const lineCost = Math.round(qtyInStockUnit * unitCost);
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
      const matched = stockItems.find((s) => s.id === ing.stockItemId);
      const rawDeduct = ing.amount * perPortionFactor;
      const converted = matched
        ? convertStockUnit(rawDeduct, ing.unit, matched.unit) ?? rawDeduct
        : rawDeduct;
      const prev = deductionMap.get(ing.stockItemId) || 0;
      deductionMap.set(ing.stockItemId, prev + converted);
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
  group: 'Navigasi' | 'Menu' | 'Stok' | 'Order' | 'Reservasi' | 'Pre-Order' | 'Prep' | 'Tim' | 'Supplier';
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
    reservations?: TableReservation[];
    preOrders?: PreOrder[];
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
  for (const res of sources.reservations || []) {
    if (
      res.guestName.toLowerCase().includes(q) ||
      res.tableLabel.toLowerCase().includes(q) ||
      res.date.includes(q) ||
      res.phone.includes(q)
    ) {
      push({
        id: `res-${res.id}`,
        tab: 'bookings',
        group: 'Reservasi',
        title: `${res.guestName} · ${res.tableLabel}`,
        subtitle: `${res.date} ${res.time} · ${res.partySize} orang`,
      });
    }
  }
  for (const po of sources.preOrders || []) {
    if (
      po.poCode.toLowerCase().includes(q) ||
      po.customerName.toLowerCase().includes(q) ||
      po.eventTitle.toLowerCase().includes(q) ||
      po.eventDate.includes(q)
    ) {
      push({
        id: `po-${po.id}`,
        tab: 'bookings',
        group: 'Pre-Order',
        title: `${po.poCode} · ${po.eventTitle}`,
        subtitle: `${po.customerName} · ${po.eventDate} ${po.eventTime}`,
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
  diningTables: number;
  reservations: number;
  preOrders: number;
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
    'attendance', // kept tolerant for restoring legacy backups
    'reservations',
    'preOrders',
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
    'diningTables',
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
      diningTables: count('diningTables'),
      reservations: count('reservations'),
      preOrders: count('preOrders'),
      exportedAt: typeof root.exportedAt === 'string' ? root.exportedAt : undefined,
      appName: typeof brandingObj?.appName === 'string' ? brandingObj.appName : undefined,
    },
  };
}

export function getOrderEstimatedMinutes(order: KitchenOrder, recipes: Recipe[]): number {
  if (typeof order.estimatedMinutes === 'number' && order.estimatedMinutes > 0) {
    return Math.round(order.estimatedMinutes);
  }
  let maxPrep = 0;
  for (const item of order.items) {
    const rec = recipes.find((r) => r.id === item.recipeId);
    if (rec && rec.prepMinutes > maxPrep) {
      maxPrep = rec.prepMinutes;
    }
  }
  return maxPrep > 0 ? maxPrep : 15;
}

export interface OrderCountdownResult {
  estimatedMinutes: number;
  totalSeconds: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  progressPct: number;
  formatted: string;
  state: 'aman' | 'waspada' | 'overdue' | 'selesai';
}

export function formatCountdownMMSS(totalSeconds: number): string {
  const abs = Math.abs(Math.floor(totalSeconds));
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  const sign = totalSeconds < 0 ? '-' : '';
  return `${sign}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getOrderCountdown(
  order: KitchenOrder,
  recipes: Recipe[],
  nowMs: number,
  overdueThresholdMinutes = 15
): OrderCountdownResult {
  const estimatedMinutes = getOrderEstimatedMinutes(order, recipes);
  const totalSeconds = Math.max(60, estimatedMinutes * 60);
  const startMs = order.acceptedAtMs || order.createdAtMs;

  if (order.status === 'selesai' || order.status === 'diantar') {
    const endMs = order.completedAtMs || nowMs;
    const elapsedSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000));
    const remainingSeconds = totalSeconds - elapsedSeconds;
    return {
      estimatedMinutes,
      totalSeconds,
      elapsedSeconds,
      remainingSeconds,
      progressPct: 100,
      formatted: formatCountdownMMSS(elapsedSeconds),
      state: 'selesai',
    };
  }

  const elapsedSeconds = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const remainingSeconds = totalSeconds - elapsedSeconds;
  const progressPct = Math.min(100, Math.max(0, Math.round((elapsedSeconds / totalSeconds) * 100)));
  const overdueByWallClock = isOrderOverdue(order, nowMs, overdueThresholdMinutes);

  let state: OrderCountdownResult['state'] = 'aman';
  if (remainingSeconds <= 0 || overdueByWallClock) {
    state = 'overdue';
  } else if (remainingSeconds <= 180) {
    state = 'waspada';
  }

  return {
    estimatedMinutes,
    totalSeconds,
    elapsedSeconds,
    remainingSeconds,
    progressPct,
    formatted: formatCountdownMMSS(remainingSeconds),
    state,
  };
}

export interface TopSellingMenuPoint {
  recipeId: string;
  name: string;
  category: string;
  qtySold: number;
  revenue: number;
  hppTotal: number;
  grossProfit: number;
}

export function calculateTopSellingMenus(
  orders: KitchenOrder[],
  recipes: Recipe[],
  stockItems: StockItem[],
  limit = 6
): TopSellingMenuPoint[] {
  const map = new Map<string, TopSellingMenuPoint>();

  for (const order of orders) {
    for (const item of order.items) {
      const rec = recipes.find((r) => r.id === item.recipeId);
      const hppUnit = rec ? calculateRecipeHpp(rec, stockItems).hppPerPortion : 0;
      const key = item.recipeId || item.name;
      const prev = map.get(key) || {
        recipeId: item.recipeId,
        name: rec?.name || item.name,
        category: rec?.category || 'Menu',
        qtySold: 0,
        revenue: 0,
        hppTotal: 0,
        grossProfit: 0,
      };
      const lineRev = item.unitPrice * item.quantity;
      const lineHpp = hppUnit * item.quantity;
      prev.qtySold += item.quantity;
      prev.revenue += lineRev;
      prev.hppTotal += lineHpp;
      prev.grossProfit = prev.revenue - prev.hppTotal;
      map.set(key, prev);
    }
  }

  return [...map.values()]
    .sort((a, b) => (b.qtySold !== a.qtySold ? b.qtySold - a.qtySold : b.revenue - a.revenue))
    .slice(0, limit);
}

export interface NetProfitLossSummary {
  ordersCount: number;
  revenue: number;
  hppSold: number;
  grossProfit: number;
  expenses: number;
  wasteLoss: number;
  netProfit: number;
  netMarginPct: number;
  foodCostPct: number;
}

export function calculateNetProfitLoss(
  orders: KitchenOrder[],
  recipes: Recipe[],
  stockItems: StockItem[],
  expenses: ExpenseRecord[],
  wastes: FoodWasteRecord[],
  dateFilter?: string
): NetProfitLossSummary {
  const filteredOrders = dateFilter
    ? orders.filter((o) => {
        const d = new Date(o.createdAtMs);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
        return key === dateFilter;
      })
    : orders;

  const filteredExpenses = dateFilter
    ? expenses.filter((e) => e.date === dateFilter)
    : expenses;
  const filteredWastes = dateFilter
    ? wastes.filter((w) => w.date === dateFilter)
    : wastes;

  const revenue = filteredOrders.reduce((acc, o) => acc + o.totalAmount, 0);
  let hppSold = 0;
  for (const ord of filteredOrders) {
    for (const item of ord.items) {
      const rec = recipes.find((r) => r.id === item.recipeId);
      if (!rec) continue;
      hppSold += calculateRecipeHpp(rec, stockItems).hppPerPortion * item.quantity;
    }
  }
  const grossProfit = revenue - hppSold;
  const totalExpenses = filteredExpenses.reduce((acc, e) => acc + e.amount, 0);
  const wasteLoss = filteredWastes.reduce((acc, w) => acc + w.estimatedLoss, 0);
  const netProfit = grossProfit - totalExpenses - wasteLoss;
  const netMarginPct = revenue > 0 ? Math.round((netProfit / revenue) * 1000) / 10 : 0;
  const foodCostPct = revenue > 0 ? Math.round((hppSold / revenue) * 1000) / 10 : 0;

  return {
    ordersCount: filteredOrders.length,
    revenue,
    hppSold,
    grossProfit,
    expenses: totalExpenses,
    wasteLoss,
    netProfit,
    netMarginPct,
    foodCostPct,
  };
}

export interface TableLiveInfo {
  table: DiningTable;
  status: TableStatus;
  activeOrders: KitchenOrder[];
  totalBill: number;
  unpaidTotal: number;
  guestNames: string[];
}

export function resolveTableLiveStatus(
  table: DiningTable,
  orders: KitchenOrder[]
): TableLiveInfo {
  const normalizedLabel = table.label.trim().toLowerCase();
  const activeOrders = orders.filter(
    (o) =>
      o.status !== 'diantar' &&
      o.tableNumber.trim().toLowerCase() === normalizedLabel
  );
  const totalBill = activeOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const unpaidTotal = activeOrders
    .filter((o) => !o.paymentMethod || o.paymentMethod === 'Belum Bayar')
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const guestNames = Array.from(
    new Set(activeOrders.map((o) => o.customerName).filter(Boolean))
  );

  let status: TableStatus = table.manualStatus === 'siap_dibersihkan' ? 'siap_dibersihkan' : 'kosong';
  if (activeOrders.length > 0) {
    const allReady = activeOrders.every((o) => o.status === 'selesai');
    const hasUnpaid = activeOrders.some(
      (o) => !o.paymentMethod || o.paymentMethod === 'Belum Bayar'
    );
    status = allReady || hasUnpaid ? 'menunggu_bayar' : 'terisi';
  }

  return {
    table,
    status,
    activeOrders,
    totalBill,
    unpaidTotal,
    guestNames,
  };
}

export interface SplitBillShare {
  label: string;
  items: { name: string; quantity: number; amount: number }[];
  subtotal: number;
  discountShare: number;
  total: number;
}

export function splitBillEvenly(totalAmount: number, peopleCount: number): SplitBillShare[] {
  const safeTotal = Math.max(0, Math.round(Number(totalAmount) || 0));
  const safeCount = Math.max(1, Math.min(20, Math.floor(Number(peopleCount) || 1)));
  const baseShare = Math.floor(safeTotal / safeCount);
  const remainder = safeTotal - baseShare * safeCount;

  return Array.from({ length: safeCount }, (_, idx) => {
    const share = baseShare + (idx < remainder ? 1 : 0);
    return {
      label: `Orang ${idx + 1}`,
      items: [],
      subtotal: share,
      discountShare: 0,
      total: share,
    };
  });
}

export function splitBillByItems(
  items: OrderItem[],
  assignments: Record<number, number>,
  peopleCount: number,
  discountAmount = 0
): SplitBillShare[] {
  const safeCount = Math.max(1, Math.min(20, Math.floor(Number(peopleCount) || 1)));
  const shares: SplitBillShare[] = Array.from({ length: safeCount }, (_, idx) => ({
    label: `Orang ${idx + 1}`,
    items: [],
    subtotal: 0,
    discountShare: 0,
    total: 0,
  }));

  items.forEach((item, idx) => {
    const rawTarget = assignments[idx] ?? 0;
    const personIdx = Math.max(0, Math.min(safeCount - 1, Math.floor(rawTarget)));
    const amount = Math.max(0, item.unitPrice * item.quantity);
    shares[personIdx].items.push({
      name: item.name,
      quantity: item.quantity,
      amount,
    });
    shares[personIdx].subtotal += amount;
  });

  const grandSubtotal = shares.reduce((acc, s) => acc + s.subtotal, 0);
  const safeDiscount = Math.min(grandSubtotal, Math.max(0, Math.round(Number(discountAmount) || 0)));

  if (grandSubtotal > 0 && safeDiscount > 0) {
    let allocated = 0;
    shares.forEach((s, idx) => {
      if (idx === shares.length - 1) {
        s.discountShare = Math.max(0, safeDiscount - allocated);
      } else {
        const proportional = Math.round((s.subtotal / grandSubtotal) * safeDiscount);
        s.discountShare = Math.min(s.subtotal, proportional);
        allocated += s.discountShare;
      }
      s.total = Math.max(0, s.subtotal - s.discountShare);
    });
  } else {
    shares.forEach((s) => {
      s.total = s.subtotal;
    });
  }

  return shares;
}

export function buildPushPayload(
  channel: PushChannelKey,
  meta: {
    title: string;
    body: string;
    tag?: string;
    url?: string;
    urgent?: boolean;
  }
): PushNotificationPayload {
  const defaultUrls: Record<PushChannelKey, string> = {
    newOrder: '/#kds',
    overdueOrder: '/#kds',
    lowStock: '/#stock',
    menuSoldOut: '/#pos',
    handoverDaily: '/#handover',
  };
  return {
    channel,
    title: meta.title.trim().slice(0, 80) || 'Kitchen Helper',
    body: meta.body.trim().slice(0, 220),
    tag: meta.tag || `kh-${channel}`,
    url: meta.url || defaultUrls[channel],
    urgent: Boolean(meta.urgent || channel === 'newOrder' || channel === 'overdueOrder'),
  };
}

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = String(hhmm || '').split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function hasReservationConflict(
  existing: TableReservation[],
  candidate: { id?: string; date: string; time: string; tableLabel: string; status?: TableReservation['status'] },
  windowMinutes = 90
): TableReservation | null {
  if (candidate.status === 'batal' || candidate.status === 'selesai') return null;
  const candTable = candidate.tableLabel.trim().toLowerCase();
  const candMin = parseTimeToMinutes(candidate.time);
  if (!candTable || candMin < 0) return null;

  for (const res of existing) {
    if (candidate.id && res.id === candidate.id) continue;
    if (res.status === 'batal' || res.status === 'selesai') continue;
    if (res.date !== candidate.date) continue;
    if (res.tableLabel.trim().toLowerCase() !== candTable) continue;
    const resMin = parseTimeToMinutes(res.time);
    if (resMin < 0) continue;
    if (Math.abs(resMin - candMin) < windowMinutes) {
      return res;
    }
  }
  return null;
}

export interface DailyTargetProgress {
  target: number;
  revenue: number;
  percent: number;
  clampedPercent: number;
  remaining: number;
  achieved: boolean;
}

export function calculateDailyTargetProgress(
  todayRevenue: number,
  target: number
): DailyTargetProgress {
  const safeTarget = Math.max(0, Math.round(Number(target) || 0));
  const safeRevenue = Math.max(0, Math.round(Number(todayRevenue) || 0));
  if (safeTarget <= 0) {
    return {
      target: 0,
      revenue: safeRevenue,
      percent: 0,
      clampedPercent: 0,
      remaining: 0,
      achieved: false,
    };
  }
  const rawPct = Math.round((safeRevenue / safeTarget) * 100);
  const remaining = Math.max(0, safeTarget - safeRevenue);
  return {
    target: safeTarget,
    revenue: safeRevenue,
    percent: rawPct,
    clampedPercent: Math.min(100, Math.max(0, rawPct)),
    remaining,
    achieved: safeRevenue >= safeTarget,
  };
}

export type KitchenUnitFamily = 'weight' | 'volume' | 'count';
export type KitchenCalcUnit =
  | 'kg'
  | 'gram'
  | 'ons'
  | 'mg'
  | 'liter'
  | 'ml'
  | 'sdm'
  | 'sdt'
  | 'cup'
  | 'pcs'
  | 'pack'
  | 'lusin'
  | 'kodi';

const KITCHEN_UNIT_META: Record<KitchenCalcUnit, { family: KitchenUnitFamily; factor: number; label: string }> = {
  kg: { family: 'weight', factor: 1000, label: 'Kilogram (kg)' },
  gram: { family: 'weight', factor: 1, label: 'Gram (g)' },
  ons: { family: 'weight', factor: 100, label: 'Ons (100 g)' },
  mg: { family: 'weight', factor: 0.001, label: 'Miligram (mg)' },
  liter: { family: 'volume', factor: 1000, label: 'Liter (L)' },
  ml: { family: 'volume', factor: 1, label: 'Mililiter (ml)' },
  sdm: { family: 'volume', factor: 15, label: 'Sendok Makan (15 ml)' },
  sdt: { family: 'volume', factor: 5, label: 'Sendok Teh (5 ml)' },
  cup: { family: 'volume', factor: 240, label: 'Cup / Gelas (240 ml)' },
  pcs: { family: 'count', factor: 1, label: 'Pcs / Buah' },
  pack: { family: 'count', factor: 1, label: 'Pack' },
  lusin: { family: 'count', factor: 12, label: 'Lusin (12 pcs)' },
  kodi: { family: 'count', factor: 20, label: 'Kodi (20 pcs)' },
};

export function getKitchenUnitMeta(unit: KitchenCalcUnit) {
  return KITCHEN_UNIT_META[unit];
}

export function getCompatibleKitchenUnits(unit: KitchenCalcUnit): KitchenCalcUnit[] {
  const family = KITCHEN_UNIT_META[unit].family;
  return (Object.keys(KITCHEN_UNIT_META) as KitchenCalcUnit[]).filter(
    (k) => KITCHEN_UNIT_META[k].family === family
  );
}

export function convertKitchenUnit(
  value: number,
  fromUnit: KitchenCalcUnit,
  toUnit: KitchenCalcUnit
): number | null {
  if (!Number.isFinite(value)) return null;
  const from = KITCHEN_UNIT_META[fromUnit];
  const to = KITCHEN_UNIT_META[toUnit];
  if (!from || !to || from.family !== to.family) return null;
  const inBase = value * from.factor;
  const result = inBase / to.factor;
  return Math.round(result * 10000) / 10000;
}

export interface AutoShoppingPlanInput {
  recipeId: string;
  portions: number;
}

export interface AutoShoppingPlanRow {
  stockItemId: string;
  name: string;
  unit: StockUnit;
  required: number;
  available: number;
  shortage: number;
  unitCost: number;
  estimatedCost: number;
  sourceRecipes: string[];
}

export interface AutoShoppingPlanResult {
  rows: AutoShoppingPlanRow[];
  shortageRows: AutoShoppingPlanRow[];
  totalEstimatedCost: number;
}

export function buildAutoShoppingPlan(
  planItems: AutoShoppingPlanInput[],
  recipes: Recipe[],
  stockItems: StockItem[]
): AutoShoppingPlanResult {
  const map = new Map<
    string,
    {
      stockItemId: string;
      name: string;
      unit: StockUnit;
      required: number;
      available: number;
      unitCost: number;
      sourceRecipes: Set<string>;
    }
  >();

  for (const entry of planItems) {
    const qty = Math.max(0, Number(entry.portions) || 0);
    if (qty <= 0) continue;
    const recipe = recipes.find((r) => r.id === entry.recipeId);
    if (!recipe) continue;
    const factor = qty / (recipe.basePortions > 0 ? recipe.basePortions : 1);
    for (const ing of recipe.ingredients) {
      if (!ing.stockItemId || ing.amount <= 0) continue;
      const matched = stockItems.find((s) => s.id === ing.stockItemId);
      const targetUnit: StockUnit = matched ? matched.unit : ing.unit;
      const rawAmount = ing.amount * factor;
      const converted = matched
        ? convertStockUnit(rawAmount, ing.unit, matched.unit) ?? rawAmount
        : rawAmount;
      const prev = map.get(ing.stockItemId) || {
        stockItemId: ing.stockItemId,
        name: matched?.name || ing.name,
        unit: targetUnit,
        required: 0,
        available: matched ? Math.max(0, matched.quantity) : 0,
        unitCost: matched ? Math.max(0, matched.unitCost) : 0,
        sourceRecipes: new Set<string>(),
      };
      prev.required += converted;
      prev.sourceRecipes.add(recipe.name);
      map.set(ing.stockItemId, prev);
    }
  }

  const rows: AutoShoppingPlanRow[] = Array.from(map.values())
    .map((entry) => {
      const required = Math.round(entry.required * 100) / 100;
      const available = Math.round(entry.available * 100) / 100;
      const shortage = Math.max(0, Math.round((required - available) * 100) / 100);
      const estimatedCost = Math.round(shortage * entry.unitCost);
      return {
        stockItemId: entry.stockItemId,
        name: entry.name,
        unit: entry.unit,
        required,
        available,
        shortage,
        unitCost: entry.unitCost,
        estimatedCost,
        sourceRecipes: Array.from(entry.sourceRecipes),
      };
    })
    .sort((a, b) => {
      if ((b.shortage > 0 ? 1 : 0) !== (a.shortage > 0 ? 1 : 0)) {
        return (b.shortage > 0 ? 1 : 0) - (a.shortage > 0 ? 1 : 0);
      }
      return b.estimatedCost - a.estimatedCost;
    });

  const shortageRows = rows.filter((r) => r.shortage > 0);
  const totalEstimatedCost = shortageRows.reduce((sum, r) => sum + r.estimatedCost, 0);
  return { rows, shortageRows, totalEstimatedCost };
}

export function formatAutoShoppingWaMessage(
  plan: AutoShoppingPlanResult,
  brandingName: string,
  todayStr: string,
  note?: string
): string {
  if (plan.shortageRows.length === 0) {
    return `Stok dapur ${brandingName} (${todayStr}) sudah cukup untuk rencana produksi ini.`;
  }
  const lines = plan.shortageRows.map(
    (row, idx) =>
      `${idx + 1}. ${row.name} — kurang ${row.shortage} ${row.unit} (butuh ${row.required}, stok ${row.available}) · est. ${formatRupiah(row.estimatedCost)}`
  );
  return `*BELANJA OTOMATIS ${brandingName.toUpperCase()}*\nTanggal: ${todayStr}\n${note ? `Catatan: ${note}\n` : ''}\n${lines.join('\n')}\n\nEstimasi Total: ${formatRupiah(plan.totalEstimatedCost)}\nDikirim dari Kitchen Helper`;
}



