import type {
  ExpenseRecord,
  FoodWasteRecord,
  KitchenOrder,
  Recipe,
  StockHealthStatus,
  StockItem,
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
