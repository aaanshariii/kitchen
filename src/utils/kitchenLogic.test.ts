import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDailySummary,
  calculateDistanceMeters,
  calculateRecipeIngredients,
  calculateShiftLateness,
  deductStockForOrder,
  formatRupiah,
  getStockStatus,
  isOrderOverdue,
  isWithinGeofence,
  sortOrdersByPriority,
} from './kitchenLogic';
import type { KitchenOrder, Recipe, StockItem } from '../types/kitchen';

const sampleStock: StockItem[] = [
  {
    id: 'st-beras',
    name: 'Beras',
    quantity: 5,
    minQuantity: 3,
    unit: 'Kg',
    expiryDate: '2027-03-01',
    storage: 'Dry Store',
    unitCost: 15000,
    updatedAt: '2026-12-31',
  },
  {
    id: 'st-telur',
    name: 'Telur Ayam',
    quantity: 12,
    minQuantity: 10,
    unit: 'Pcs',
    expiryDate: '2027-01-01',
    storage: 'Chiller',
    unitCost: 2000,
    updatedAt: '2026-12-31',
  },
  {
    id: 'st-ayam',
    name: 'Ayam Fillet',
    quantity: 0,
    minQuantity: 2,
    unit: 'Kg',
    expiryDate: '2027-01-05',
    storage: 'Freezer',
    unitCost: 42000,
    updatedAt: '2026-12-31',
  },
];

const sampleRecipe: Recipe = {
  id: 'rec-nasgor',
  name: 'Nasi Goreng Kampung',
  category: 'Makanan Utama',
  basePortions: 10,
  prepMinutes: 15,
  price: 28000,
  ingredients: [
    { stockItemId: 'st-beras', name: 'Beras', amount: 2, unit: 'Kg' },
    { stockItemId: 'st-telur', name: 'Telur Ayam', amount: 10, unit: 'Pcs' },
  ],
  steps: [{ stepNumber: 1, instruction: 'Panaskan wajan dan tumis bumbu.' }],
};

test('formatRupiah formats Indonesian currency cleanly', () => {
  assert.equal(formatRupiah(125000), 'Rp 125.000');
  assert.equal(formatRupiah(0), 'Rp 0');
});

test('getStockStatus detects habis, mau_expired H-2, expired, menipis, and aman', () => {
  assert.equal(getStockStatus(sampleStock[0], '2026-12-31'), 'aman');
  assert.equal(getStockStatus(sampleStock[1], '2026-12-31'), 'mau_expired');
  assert.equal(getStockStatus(sampleStock[2], '2026-12-31'), 'habis');
  assert.equal(
    getStockStatus({ ...sampleStock[0], quantity: 2 }, '2026-12-31'),
    'menipis'
  );
  assert.equal(
    getStockStatus({ ...sampleStock[0], expiryDate: '2026-12-20' }, '2026-12-31'),
    'expired'
  );
});

test('calculateRecipeIngredients scales accurately from 10 to 50 portions', () => {
  const scaled = calculateRecipeIngredients(sampleRecipe, 50);
  assert.equal(scaled[0].scaledAmount, 10);
  assert.equal(scaled[1].scaledAmount, 50);
});

test('deductStockForOrder reduces stock accurately and flags low-stock alerts', () => {
  const order: KitchenOrder = {
    id: 'ord-1',
    orderCode: 'ORD-101',
    tableNumber: 'Meja 4',
    customerName: 'Budi',
    items: [{ recipeId: 'rec-nasgor', name: 'Nasi Goreng Kampung', quantity: 5, unitPrice: 28000 }],
    notes: 'Pedas',
    status: 'baru',
    totalAmount: 140000,
    createdAtMs: Date.now(),
  };
  const result = deductStockForOrder(sampleStock, [sampleRecipe], order, '2026-12-31');
  const updatedBeras = result.updatedStock.find((s) => s.id === 'st-beras')!;
  const updatedTelur = result.updatedStock.find((s) => s.id === 'st-telur')!;
  assert.equal(updatedBeras.quantity, 4);
  assert.equal(updatedTelur.quantity, 7);
  assert.equal(result.lowStockAlerts.length, 1);
  assert.equal(result.lowStockAlerts[0].id, 'st-telur');
});

test('geofence distance and check calculate accurately around 200m radius', () => {
  const distSame = calculateDistanceMeters(-6.2, 106.8, -6.2, 106.8);
  assert.equal(distSame, 0);
  const inside = isWithinGeofence(-6.2, 106.8, -6.2008, 106.8, 200);
  assert.equal(inside.within, true);
  const outside = isWithinGeofence(-6.2, 106.8, -6.205, 106.8, 200);
  assert.equal(outside.within, false);
});

test('calculateShiftLateness returns exact late minutes', () => {
  assert.equal(calculateShiftLateness('06:55', '07:00'), 0);
  assert.equal(calculateShiftLateness('07:00', '07:00'), 0);
  assert.equal(calculateShiftLateness('07:18', '07:00'), 18);
});

test('isOrderOverdue and sortOrdersByPriority prioritize overdue active orders first', () => {
  const now = 1_700_000_000_000;
  const oldNew: KitchenOrder = {
    id: 'o1',
    orderCode: 'ORD-1',
    tableNumber: '1',
    customerName: 'A',
    items: [],
    notes: '',
    status: 'baru',
    totalAmount: 20000,
    createdAtMs: now - 20 * 60000,
  };
  const freshCooking: KitchenOrder = {
    id: 'o2',
    orderCode: 'ORD-2',
    tableNumber: '2',
    customerName: 'B',
    items: [],
    notes: '',
    status: 'dimasak',
    totalAmount: 25000,
    createdAtMs: now - 5 * 60000,
  };
  const doneOrder: KitchenOrder = {
    id: 'o3',
    orderCode: 'ORD-3',
    tableNumber: '3',
    customerName: 'C',
    items: [],
    notes: '',
    status: 'selesai',
    totalAmount: 30000,
    createdAtMs: now - 30 * 60000,
  };
  assert.equal(isOrderOverdue(oldNew, now), true);
  assert.equal(isOrderOverdue(freshCooking, now), false);
  assert.equal(isOrderOverdue(doneOrder, now), false);

  const sorted = sortOrdersByPriority([doneOrder, freshCooking, oldNew], now);
  assert.equal(sorted[0].id, 'o1');
  assert.equal(sorted[1].id, 'o2');
  assert.equal(sorted[2].id, 'o3');
});

test('calculateDailySummary totals today orders, revenue, expenses, and waste loss', () => {
  const now = new Date('2026-12-31T10:00:00');
  const summary = calculateDailySummary(
    [
      {
        id: 'o1',
        orderCode: 'ORD-1',
        tableNumber: '1',
        customerName: 'Tamu',
        items: [],
        notes: '',
        status: 'selesai',
        totalAmount: 100000,
        createdAtMs: now.getTime(),
      },
    ],
    [{ id: 'e1', title: 'Beli Gas', category: 'Gas & Listrik', amount: 25000, date: '2026-12-31' }],
    [{ id: 'w1', ingredientName: 'Sayur', quantity: 1, unit: 'Kg', reason: 'Basi', estimatedLoss: 15000, date: '2026-12-31', staffName: 'Budi' }],
    '2026-12-31'
  );
  assert.equal(summary.totalOrders, 1);
  assert.equal(summary.totalRevenue, 100000);
  assert.equal(summary.totalExpense, 25000);
  assert.equal(summary.totalWasteLoss, 15000);
  assert.equal(summary.estimatedProfit, 60000);
});
