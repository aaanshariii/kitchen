import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAutoShoppingPlan,
  buildWaLink,
  calculateDailySummary,
  calculateDailyTargetProgress,
  calculateRecipeHpp,
  calculateRecipeIngredients,
  convertKitchenUnit,
  deductStockForOrder,
  formatAutoShoppingWaMessage,
  formatRupiah,
  getStockStatus,
  hasReservationConflict,
  isOrderOverdue,
  isValidWaPhone,
  normalizeIndonesianPhone,
  sortOrdersByPriority,
} from './kitchenLogic.ts';
import { createDefaultRolePins, isValidPinFormat, verifyRolePin, createPinRecord } from './pinAuth.ts';
import {
  SEED_RECIPES,
  createSeedExpenses,
  createSeedOrders,
  createSeedPreOrders,
  createSeedReservations,
  createSeedStock,
  createSeedWaste,
  getTodayStr,
} from '../data/seedData.ts';

test('formatRupiah formats Indonesian currency cleanly', () => {
  assert.equal(formatRupiah(32000), 'Rp 32.000');
  assert.equal(formatRupiah(1500000), 'Rp 1.500.000');
  assert.equal(formatRupiah(0), 'Rp 0');
});

test('normalizeIndonesianPhone converts 08xx, +62, 8xx, and 620xx cleanly', () => {
  assert.equal(normalizeIndonesianPhone('0812-3456-7890'), '6281234567890');
  assert.equal(normalizeIndonesianPhone('+62 812 3456 7890'), '6281234567890');
  assert.equal(normalizeIndonesianPhone('81234567890'), '6281234567890');
  assert.equal(normalizeIndonesianPhone('62081234567890'), '6281234567890');
  assert.equal(isValidWaPhone('081234567890'), true);
  assert.equal(isValidWaPhone('123'), false);
  assert.equal(
    buildWaLink('0812-3456-7890', 'Halo Chef'),
    'https://wa.me/6281234567890?text=Halo%20Chef'
  );
  assert.equal(buildWaLink('12', 'Halo'), '');
});

test('calculateRecipeHpp computes HPP per portion, margin %, and target price', () => {
  const stock = createSeedStock();
  const nasgor = SEED_RECIPES[0];
  const hpp = calculateRecipeHpp(nasgor, stock);
  assert.ok(hpp.hppPerPortion > 0);
  assert.equal(hpp.sellingPrice, nasgor.price);
  assert.equal(hpp.grossProfitPerPortion, nasgor.price - hpp.hppPerPortion);
  assert.ok(hpp.recommendedPriceAt(35) >= hpp.hppPerPortion);
});

test('role PIN validation and verification work end-to-end', async () => {
  assert.equal(isValidPinFormat('1234'), true);
  assert.equal(isValidPinFormat('123456'), true);
  assert.equal(isValidPinFormat('12'), false);
  assert.equal(isValidPinFormat('abcd'), false);

  const defaults = createDefaultRolePins();
  assert.equal(await verifyRolePin('1111', defaults.owner), true);
  assert.equal(await verifyRolePin('2222', defaults.owner), false);
  assert.equal(await verifyRolePin('2222', defaults.head_chef), true);

  const custom = await createPinRecord('56789');
  assert.equal(await verifyRolePin('56789', custom), true);
  assert.equal(await verifyRolePin('1111', custom), false);
});

test('getStockStatus detects habis, mau_expired H-2, expired, menipis, and aman', () => {
  const today = '2026-05-10';
  const base = createSeedStock()[0];
  assert.equal(getStockStatus({ ...base, quantity: 0 }, today), 'habis');
  assert.equal(getStockStatus({ ...base, quantity: 5, expiryDate: '2026-05-09' }, today), 'expired');
  assert.equal(getStockStatus({ ...base, quantity: 5, expiryDate: '2026-05-12' }, today), 'mau_expired');
  assert.equal(getStockStatus({ ...base, quantity: 2, minQuantity: 5, expiryDate: '2026-06-01' }, today), 'menipis');
  assert.equal(getStockStatus({ ...base, quantity: 10, minQuantity: 5, expiryDate: '2026-06-01' }, today), 'aman');
});

test('calculateRecipeIngredients scales accurately from 10 to 50 portions', () => {
  const nasgor = SEED_RECIPES[0];
  const scaled = calculateRecipeIngredients(nasgor, 50);
  const beras = scaled.find((i) => i.stockItemId === 'st-beras');
  assert.equal(beras?.scaledAmount, 10);
});

test('deductStockForOrder reduces stock accurately and flags low-stock alerts', () => {
  const stock = createSeedStock();
  const order = {
    id: 'o-test',
    orderCode: '#999',
    tableNumber: 'Meja 1',
    customerName: 'Test',
    items: [{ recipeId: 'rec-nasgor', name: 'Nasi Goreng Kampung', quantity: 5, unitPrice: 32000 }],
    notes: '',
    status: 'baru' as const,
    totalAmount: 160000,
    createdAtMs: Date.now(),
  };
  const result = deductStockForOrder(stock, SEED_RECIPES, order, getTodayStr());
  const berasAfter = result.updatedStock.find((s) => s.id === 'st-beras');
  assert.equal(berasAfter?.quantity, 17);
  assert.ok(result.deductedSummary.length > 0);
});

test('hasReservationConflict flags overlapping active bookings within 90 minutes on the same table', () => {
  const existing = createSeedReservations();
  const today = getTodayStr();

  const clash = hasReservationConflict(existing, {
    date: today,
    time: '19:30',
    tableLabel: 'Meja 04',
  });
  assert.ok(clash);
  assert.equal(clash?.guestName, 'Nadya Putri');

  const safeLater = hasReservationConflict(existing, {
    date: today,
    time: '21:00',
    tableLabel: 'Meja 04',
  });
  assert.equal(safeLater, null);

  const safeOtherTable = hasReservationConflict(existing, {
    date: today,
    time: '19:00',
    tableLabel: 'Meja 02',
  });
  assert.equal(safeOtherTable, null);

  const ignoreSelf = hasReservationConflict(existing, {
    id: 'res-1',
    date: today,
    time: '19:00',
    tableLabel: 'Meja 04',
  });
  assert.equal(ignoreSelf, null);
});

test('calculateDailyTargetProgress computes percentage, remaining, and achieved status', () => {
  const progress = calculateDailyTargetProgress(406000, 1500000);
  assert.equal(progress.percent, 27);
  assert.equal(progress.clampedPercent, 27);
  assert.equal(progress.remaining, 1094000);
  assert.equal(progress.achieved, false);

  const hit = calculateDailyTargetProgress(1800000, 1500000);
  assert.equal(hit.percent, 120);
  assert.equal(hit.clampedPercent, 100);
  assert.equal(hit.remaining, 0);
  assert.equal(hit.achieved, true);
});

test('isOrderOverdue and sortOrdersByPriority prioritize overdue active orders first', () => {
  const now = Date.now();
  const orders = createSeedOrders();
  const overdue = orders.find((o) => o.id === 'ord-101')!;
  assert.equal(isOrderOverdue(overdue, now, 15), true);
  const sorted = sortOrdersByPriority(orders, now);
  assert.equal(sorted[0].id, 'ord-101');
});

test('calculateDailySummary totals today orders, revenue, expenses, and waste loss', () => {
  const today = getTodayStr();
  const summary = calculateDailySummary(
    createSeedOrders(),
    createSeedExpenses(),
    createSeedWaste(),
    today
  );
  assert.equal(summary.totalOrders, 5);
  assert.equal(summary.totalRevenue, 406000);
  assert.equal(summary.totalExpense, 400000);
  assert.equal(summary.totalWasteLoss, 26400);
  assert.equal(summary.estimatedProfit, -20400);
});

import {
  buildReceiptText,
  calculatePosTotals,
  renderWaTemplate,
  sanitizeNavPrefs,
  searchGlobalEntities,
  validateBackupPayload,
} from './kitchenLogic.ts';
import {
  ALL_NAV_TABS,
  DEFAULT_BRANDING,
  createSeedPrepTasks,
  createSeedStaffMembers,
  createSeedSuppliers,
} from '../data/seedData.ts';

test('calculatePosTotals computes subtotal, discount, total, change, and shortage accurately', () => {
  const paidEnough = calculatePosTotals(
    [
      { unitPrice: 32000, quantity: 2 },
      { unitPrice: 12000, quantity: 1 },
    ],
    6000,
    100000
  );
  assert.equal(paidEnough.subtotal, 76000);
  assert.equal(paidEnough.discount, 6000);
  assert.equal(paidEnough.total, 70000);
  assert.equal(paidEnough.change, 30000);
  assert.equal(paidEnough.shortage, 0);
  assert.equal(paidEnough.isPaidEnough, true);

  const notEnough = calculatePosTotals([{ unitPrice: 50000, quantity: 1 }], 0, 20000);
  assert.equal(notEnough.change, 0);
  assert.equal(notEnough.shortage, 30000);
  assert.equal(notEnough.isPaidEnough, false);
});

test('renderWaTemplate and buildReceiptText interpolate placeholders cleanly', () => {
  const rendered = renderWaTemplate('Halo {{nama}}, total {{total}} ({{missing}})', {
    nama: 'Rina',
    total: 'Rp 50.000',
  });
  assert.equal(rendered, 'Halo Rina, total Rp 50.000 ()');

  const receipt = buildReceiptText(createSeedOrders()[0], {
    ...DEFAULT_BRANDING,
    appName: 'Bistro Y2K',
  });
  assert.ok(receipt.includes('Bistro Y2K'));
  assert.ok(receipt.includes('#041'));
  assert.ok(receipt.includes('Rp 108.000'));
});

test('sanitizeNavPrefs keeps dashboard and settings visible and includes all tabs', () => {
  const clean = sanitizeNavPrefs(
    { order: ['pos', 'kds'], hidden: ['dashboard', 'settings', 'guide'] },
    ALL_NAV_TABS
  );
  assert.equal(clean.order[0], 'pos');
  assert.equal(clean.order[1], 'kds');
  assert.equal(clean.order.length, ALL_NAV_TABS.length);
  assert.equal(clean.hidden.includes('dashboard'), false);
  assert.equal(clean.hidden.includes('settings'), false);
  assert.equal(clean.hidden.includes('guide'), true);
});

test('searchGlobalEntities matches across menu, stock, team, and suppliers', () => {
  const results = searchGlobalEntities('ayam', {
    recipes: SEED_RECIPES,
    stockItems: createSeedStock(),
    orders: createSeedOrders(),
    prepTasks: createSeedPrepTasks(),
    staffMembers: createSeedStaffMembers(),
    suppliers: createSeedSuppliers(),
    navItems: [{ id: 'pos', label: 'Menu & Kasir' }],
  });
  const groups = new Set(results.map((r) => r.group));
  assert.ok(groups.has('Menu'));
  assert.ok(groups.has('Stok'));
  assert.ok(groups.has('Supplier'));
});

test('validateBackupPayload rejects malformed JSON and tolerates legacy attendance backups', () => {
  assert.equal(validateBackupPayload('not-json').valid, false);
  assert.equal(validateBackupPayload(JSON.stringify({ hello: 'world' })).valid, false);

  const valid = validateBackupPayload(
    JSON.stringify({
      exportedAt: '2027-01-01T00:00:00.000Z',
      data: {
        branding: { appName: 'Kafe Santuy' },
        stockItems: createSeedStock(),
        orders: createSeedOrders(),
        prepTasks: createSeedPrepTasks(),
        recipes: SEED_RECIPES,
        suppliers: createSeedSuppliers(),
        attendance: [{ id: 'legacy-1' }],
        reservations: createSeedReservations(),
        preOrders: createSeedPreOrders(),
      },
    })
  );
  assert.equal(valid.valid, true);
  assert.equal(valid.summary?.appName, 'Kafe Santuy');
  assert.equal(valid.summary?.recipes, SEED_RECIPES.length);
  assert.equal(valid.summary?.suppliers, 3);
  assert.equal(valid.summary?.reservations, 3);
  assert.equal(valid.summary?.preOrders, 2);
});

import {
  buildPushPayload,
  calculateMaxServablePortions,
  calculateNetProfitLoss,
  calculateTopSellingMenus,
  convertStockUnit,
  formatCountdownMMSS,
  getOrderCountdown,
  resolveTableLiveStatus,
  splitBillByItems,
  splitBillEvenly,
} from './kitchenLogic.ts';
import { createSeedTables } from '../data/seedData.ts';

test('convertStockUnit converts Kg/Gram and Liter/Ml accurately', () => {
  assert.equal(convertStockUnit(2, 'Kg', 'Gram'), 2000);
  assert.equal(convertStockUnit(500, 'Gram', 'Kg'), 0.5);
  assert.equal(convertStockUnit(1.5, 'Liter', 'Ml'), 1500);
  assert.equal(convertStockUnit(250, 'Ml', 'Liter'), 0.25);
  assert.equal(convertStockUnit(3, 'Pcs', 'Pcs'), 3);
  assert.equal(convertStockUnit(1, 'Kg', 'Pcs'), null);
});

test('calculateMaxServablePortions links recipe ingredients with live stock and flags habis/menipis/aman', () => {
  const stock = createSeedStock();
  // Seed stock has Kecap Manis Premium = 0 -> Nasi Goreng Kampung is habis
  const nasgor = SEED_RECIPES.find((r) => r.id === 'rec-nasgor')!;
  const nasgorServ = calculateMaxServablePortions(nasgor, stock);
  assert.equal(nasgorServ.hasLinkedIngredients, true);
  assert.equal(nasgorServ.maxPortions, 0);
  assert.equal(nasgorServ.status, 'habis');
  assert.ok(nasgorServ.missingIngredients.includes('Kecap Manis Premium'));

  // Soto Ayam Lamongan has Ayam=3.5Kg (1.8Kg/10 -> 0.18/porsi -> 19), Telur=42 (0.5 -> 84), Bawang=1.2Kg (0.025 -> 48), Jeruk=15 (0.5 -> 30)
  const soto = SEED_RECIPES.find((r) => r.id === 'rec-soto-ayam')!;
  const sotoServ = calculateMaxServablePortions(soto, stock);
  assert.equal(sotoServ.maxPortions, 19);
  assert.equal(sotoServ.limitingIngredientName, 'Ayam Fillet Paha');
  assert.equal(sotoServ.status, 'aman');

  // Unit conversion test (Gram recipe using Kg stock)
  const customRecipe = {
    ...soto,
    basePortions: 1,
    ingredients: [{ stockItemId: 'st-beras', name: 'Beras', amount: 200, unit: 'Gram' as const }],
  };
  const customServ = calculateMaxServablePortions(customRecipe, stock);
  assert.equal(customServ.maxPortions, 90);
});

test('getOrderCountdown formats MM:SS and transitions between aman, waspada, overdue, and selesai', () => {
  assert.equal(formatCountdownMMSS(125), '02:05');
  assert.equal(formatCountdownMMSS(-65), '-01:05');

  const baseOrder = {
    ...createSeedOrders()[0],
    status: 'dimasak' as const,
    createdAtMs: 1_000_000,
    acceptedAtMs: 1_000_000,
    estimatedMinutes: 10,
  };
  const early = getOrderCountdown(baseOrder, SEED_RECIPES, 1_000_000 + 2 * 60000);
  assert.equal(early.state, 'aman');
  assert.equal(early.formatted, '08:00');

  const warn = getOrderCountdown(baseOrder, SEED_RECIPES, 1_000_000 + 8 * 60000);
  assert.equal(warn.state, 'waspada');
  assert.equal(warn.formatted, '02:00');

  const late = getOrderCountdown(baseOrder, SEED_RECIPES, 1_000_000 + 12 * 60000);
  assert.equal(late.state, 'overdue');
  assert.equal(late.formatted, '-02:00');
});

test('calculateTopSellingMenus and calculateNetProfitLoss compute accurate rankings and net margin', () => {
  const stock = createSeedStock();
  const orders = createSeedOrders();
  const top = calculateTopSellingMenus(orders, SEED_RECIPES, stock, 5);
  assert.ok(top.length > 0);
  assert.ok(top[0].qtySold >= top[top.length - 1].qtySold);

  const today = getTodayStr();
  const pnl = calculateNetProfitLoss(
    orders,
    SEED_RECIPES,
    stock,
    createSeedExpenses(),
    createSeedWaste(),
    today
  );
  assert.equal(pnl.revenue, 406000);
  assert.equal(pnl.grossProfit, pnl.revenue - pnl.hppSold);
  assert.equal(pnl.netProfit, pnl.grossProfit - pnl.expenses - pnl.wasteLoss);
  assert.ok(Number.isFinite(pnl.netMarginPct));
});

test('resolveTableLiveStatus derives occupied, waiting payment, cleaning, and empty states', () => {
  const tables = createSeedTables();
  const orders = createSeedOrders();
  const meja03 = resolveTableLiveStatus(tables.find((t) => t.label === 'Meja 03')!, orders);
  assert.equal(meja03.activeOrders.length, 1);
  assert.equal(meja03.totalBill, 108000);
  assert.equal(meja03.status, 'menunggu_bayar');

  const meja02 = resolveTableLiveStatus(tables.find((t) => t.label === 'Meja 02')!, orders);
  assert.equal(meja02.status, 'kosong');

  const meja05 = resolveTableLiveStatus(tables.find((t) => t.label === 'Meja 05')!, orders);
  assert.equal(meja05.status, 'siap_dibersihkan');
});

test('splitBillEvenly distributes remainder rupiah and splitBillByItems allocates discount proportionally', () => {
  const even = splitBillEvenly(100000, 3);
  assert.equal(even.length, 3);
  assert.equal(
    even.reduce((sum, s) => sum + s.total, 0),
    100000
  );
  assert.equal(even[0].total, 33334);
  assert.equal(even[1].total, 33333);

  const byItems = splitBillByItems(
    [
      { recipeId: 'a', name: 'Nasi Goreng', quantity: 1, unitPrice: 30000 },
      { recipeId: 'b', name: 'Ayam Bakar', quantity: 1, unitPrice: 70000 },
    ],
    { 0: 0, 1: 1 },
    2,
    10000
  );
  assert.equal(byItems[0].discountShare, 3000);
  assert.equal(byItems[0].total, 27000);
  assert.equal(byItems[1].discountShare, 7000);
  assert.equal(byItems[1].total, 63000);
});

test('buildPushPayload formats valid truncated payload with default deep-link URL', () => {
  const p = buildPushPayload('newOrder', {
    title: 'Order Baru #044',
    body: 'Meja 02 · 2x Nasi Goreng',
  });
  assert.equal(p.channel, 'newOrder');
  assert.equal(p.url, '/#kds');
  assert.equal(p.urgent, true);
  assert.equal(p.tag, 'kh-newOrder');
});

test('convertKitchenUnit converts weight, volume, and count units accurately', () => {
  assert.equal(convertKitchenUnit(1.5, 'kg', 'gram'), 1500);
  assert.equal(convertKitchenUnit(5, 'ons', 'gram'), 500);
  assert.equal(convertKitchenUnit(2, 'sdm', 'ml'), 30);
  assert.equal(convertKitchenUnit(1, 'cup', 'ml'), 240);
  assert.equal(convertKitchenUnit(3, 'lusin', 'pcs'), 36);
  assert.equal(convertKitchenUnit(2, 'kodi', 'pcs'), 40);
  assert.equal(convertKitchenUnit(1, 'kg', 'ml'), null);
});

test('buildAutoShoppingPlan aggregates ingredients across recipes, subtracts stock, and formats WA message', () => {
  const stock = createSeedStock();
  const plan = buildAutoShoppingPlan(
    [
      { recipeId: 'rec-ayam-bakar', portions: 20 },
      { recipeId: 'rec-soto-ayam', portions: 10 },
    ],
    SEED_RECIPES,
    stock
  );
  // Ayam required: (2.5 * 2) + 1.8 = 6.8 Kg; stock = 3.5 Kg -> shortage = 3.3 Kg
  const ayamRow = plan.rows.find((r) => r.stockItemId === 'st-ayam');
  assert.ok(ayamRow);
  assert.equal(ayamRow?.required, 6.8);
  assert.equal(ayamRow?.available, 3.5);
  assert.equal(ayamRow?.shortage, 3.3);
  assert.equal(ayamRow?.estimatedCost, Math.round(3.3 * 44000));
  assert.ok(plan.totalEstimatedCost >= ayamRow!.estimatedCost);

  const msg = formatAutoShoppingWaMessage(plan, 'Kitchen Helper', '2027-01-01', 'PO Jumat');
  assert.ok(msg.includes('Ayam Fillet Paha'));
  assert.ok(msg.includes('Estimasi Total'));
});

test('searchGlobalEntities finds reservations and pre-orders', () => {
  const results = searchGlobalEntities('nadya', {
    recipes: SEED_RECIPES,
    stockItems: createSeedStock(),
    orders: createSeedOrders(),
    prepTasks: createSeedPrepTasks(),
    staffMembers: createSeedStaffMembers(),
    suppliers: createSeedSuppliers(),
    reservations: createSeedReservations(),
    preOrders: createSeedPreOrders(),
    navItems: [{ id: 'bookings', label: 'Reservasi & PO' }],
  });
  assert.ok(results.some((r) => r.group === 'Reservasi' && r.tab === 'bookings'));
  const poResults = searchGlobalEntities('po-001', {
    recipes: SEED_RECIPES,
    stockItems: createSeedStock(),
    orders: createSeedOrders(),
    prepTasks: createSeedPrepTasks(),
    staffMembers: createSeedStaffMembers(),
    suppliers: createSeedSuppliers(),
    reservations: createSeedReservations(),
    preOrders: createSeedPreOrders(),
    navItems: [{ id: 'bookings', label: 'Reservasi & PO' }],
  });
  assert.ok(poResults.some((r) => r.group === 'Pre-Order' && r.tab === 'bookings'));
});


