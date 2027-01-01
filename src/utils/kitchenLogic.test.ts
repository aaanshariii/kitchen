import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWaLink,
  calculateDailySummary,
  calculateRecipeHpp,
  calculateRecipeIngredients,
  calculateShiftLateness,
  deductStockForOrder,
  formatRupiah,
  getStockStatus,
  isOrderOverdue,
  isValidWaPhone,
  isWithinGeofence,
  normalizeIndonesianPhone,
  sortOrdersByPriority,
} from './kitchenLogic.ts';
import { createDefaultRolePins, isValidPinFormat, verifyRolePin, createPinRecord } from './pinAuth.ts';
import {
  SEED_RECIPES,
  createSeedExpenses,
  createSeedOrders,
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

test('geofence distance and check calculate accurately around 200m radius', () => {
  const inside = isWithinGeofence(-6.2088, 106.8456, -6.2088, 106.8456, 200);
  assert.equal(inside.within, true);
  assert.equal(inside.distanceMeters, 0);

  const outside = isWithinGeofence(-6.22, 106.86, -6.2088, 106.8456, 200);
  assert.equal(outside.within, false);
  assert.ok(outside.distanceMeters > 200);
});

test('calculateShiftLateness returns exact late minutes', () => {
  assert.equal(calculateShiftLateness('07:15', '07:00'), 15);
  assert.equal(calculateShiftLateness('06:50', '07:00'), 0);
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

test('validateBackupPayload rejects malformed JSON and summarizes valid backups', () => {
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
      },
    })
  );
  assert.equal(valid.valid, true);
  assert.equal(valid.summary?.appName, 'Kafe Santuy');
  assert.equal(valid.summary?.recipes, SEED_RECIPES.length);
  assert.equal(valid.summary?.suppliers, 3);
});

