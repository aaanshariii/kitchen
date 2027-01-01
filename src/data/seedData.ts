import type {
  ActiveTab,
  ActivityLog,
  BrandingConfig,
  CustomCategories,
  DiningTable,
  ExpenseRecord,
  FoodWasteRecord,
  HandoverNote,
  KitchenConfig,
  KitchenOrder,
  NavPreferences,
  PreOrder,
  PrepTask,
  PurchaseLog,
  PushPreferences,
  Recipe,
  SalesHistoryPoint,
  ShiftChecklistItem,
  StaffMember,
  StockItem,
  Supplier,
  TableReservation,
  WaContact,
  WaTemplates,
} from '../types/kitchen';

import chefAvatarUrl from '../assets/images/chef_avatar_portrait_1798755461424.jpg';
import imgNasgor from '../assets/images/dish_nasi_goreng_1798755460673.jpg';
import imgAyamBakar from '../assets/images/dish_ayam_bakar_1798755460860.jpg';
import imgSotoAyam from '../assets/images/dish_soto_ayam_1798755460951.jpg';
import imgEsTeh from '../assets/images/dish_es_teh_manis_1798755461076.jpg';

export const CHEF_AVATAR_URL = chefAvatarUrl;
export const IMG_NASGOR = imgNasgor;
export const IMG_AYAM_BAKAR = imgAyamBakar;
export const IMG_SOTO_AYAM = imgSotoAyam;
export const IMG_ES_TEH = imgEsTeh;

export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysStr(baseStr: string, deltaDays: number): string {
  const d = new Date(`${baseStr}T12:00:00`);
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const INITIAL_CONFIG: KitchenConfig = {
  name: 'Dapur Nusantara Bistro',
  lat: -6.2088,
  lng: 106.8456,
  dailyRevenueTarget: 1500000,
  headChefPhone: '6281234567890',
  shiftStart: '07:00',
  shiftEnd: '15:00',
};

export function createSeedStock(): StockItem[] {
  const today = getTodayStr();
  return [
    {
      id: 'st-beras',
      name: 'Beras Pandan Wangi',
      quantity: 18,
      minQuantity: 8,
      unit: 'Kg',
      expiryDate: addDaysStr(today, 90),
      storage: 'Dry Store',
      unitCost: 16000,
      updatedAt: today,
    },
    {
      id: 'st-ayam',
      name: 'Ayam Fillet Paha',
      quantity: 3.5,
      minQuantity: 5,
      unit: 'Kg',
      expiryDate: addDaysStr(today, 2),
      storage: 'Chiller',
      unitCost: 44000,
      updatedAt: today,
    },
    {
      id: 'st-telur',
      name: 'Telur Ayam Negeri',
      quantity: 42,
      minQuantity: 20,
      unit: 'Pcs',
      expiryDate: addDaysStr(today, 10),
      storage: 'Chiller',
      unitCost: 2200,
      updatedAt: today,
    },
    {
      id: 'st-bawang',
      name: 'Bawang Merah Kupas',
      quantity: 1.2,
      minQuantity: 2,
      unit: 'Kg',
      expiryDate: addDaysStr(today, 6),
      storage: 'Dry Store',
      unitCost: 38000,
      updatedAt: today,
    },
    {
      id: 'st-kecap',
      name: 'Kecap Manis Premium',
      quantity: 0,
      minQuantity: 2,
      unit: 'Liter',
      expiryDate: addDaysStr(today, 120),
      storage: 'Dry Store',
      unitCost: 32000,
      updatedAt: today,
    },
    {
      id: 'st-sambal',
      name: 'Cabai Rawit Merah',
      quantity: 0.8,
      minQuantity: 1.5,
      unit: 'Kg',
      expiryDate: addDaysStr(today, 1),
      storage: 'Chiller',
      unitCost: 65000,
      updatedAt: today,
    },
    {
      id: 'st-teh',
      name: 'Daun Teh Melati',
      quantity: 4,
      minQuantity: 2,
      unit: 'Pack',
      expiryDate: addDaysStr(today, 60),
      storage: 'Dry Store',
      unitCost: 24000,
      updatedAt: today,
    },
    {
      id: 'st-gula',
      name: 'Gula Pasir',
      quantity: 9,
      minQuantity: 4,
      unit: 'Kg',
      expiryDate: addDaysStr(today, 180),
      storage: 'Dry Store',
      unitCost: 18500,
      updatedAt: today,
    },
    {
      id: 'st-jeruk',
      name: 'Jeruk Nipis Segar',
      quantity: 15,
      minQuantity: 10,
      unit: 'Pcs',
      expiryDate: addDaysStr(today, 5),
      storage: 'Chiller',
      unitCost: 1500,
      updatedAt: today,
    },
  ];
}

export const SEED_RECIPES: Recipe[] = [
  {
    id: 'rec-nasgor',
    name: 'Nasi Goreng Kampung',
    category: 'Makanan Utama',
    basePortions: 10,
    prepMinutes: 12,
    price: 32000,
    imageUrl: IMG_NASGOR,
    ingredients: [
      { stockItemId: 'st-beras', name: 'Beras Pandan Wangi', amount: 2.0, unit: 'Kg' },
      { stockItemId: 'st-telur', name: 'Telur Ayam Negeri', amount: 10, unit: 'Pcs' },
      { stockItemId: 'st-bawang', name: 'Bawang Merah Kupas', amount: 0.3, unit: 'Kg' },
      { stockItemId: 'st-kecap', name: 'Kecap Manis Premium', amount: 0.25, unit: 'Liter' },
      { stockItemId: 'st-sambal', name: 'Cabai Rawit Merah', amount: 0.1, unit: 'Kg' },
    ],
    steps: [
      { stepNumber: 1, instruction: 'Siapkan nasi dingin per porsi (200g) agar tidak menggumpal saat digoreng.', durationMinutes: 2 },
      { stepNumber: 2, instruction: 'Panaskan wajan api besar, tumis bawang merah dan cabai sampai harum kecokelatan.', tip: 'Jangan sampai bawang gosong.', durationMinutes: 3 },
      { stepNumber: 3, instruction: 'Masukkan nasi, aduk cepat 2 menit lalu tuang kecap manis di pinggir wajan agar karamelisasi.', durationMinutes: 4 },
      { stepNumber: 4, instruction: 'Goreng telur mata sapi setengah matang, tata di piring bersama timun, tomat, dan kerupuk.', durationMinutes: 3 },
    ],
  },
  {
    id: 'rec-ayam-bakar',
    name: 'Ayam Bakar Kecap',
    category: 'Makanan Utama',
    basePortions: 10,
    prepMinutes: 20,
    price: 42000,
    imageUrl: IMG_AYAM_BAKAR,
    ingredients: [
      { stockItemId: 'st-ayam', name: 'Ayam Fillet Paha', amount: 2.5, unit: 'Kg' },
      { stockItemId: 'st-bawang', name: 'Bawang Merah Kupas', amount: 0.4, unit: 'Kg' },
      { stockItemId: 'st-kecap', name: 'Kecap Manis Premium', amount: 0.4, unit: 'Liter' },
      { stockItemId: 'st-sambal', name: 'Cabai Rawit Merah', amount: 0.2, unit: 'Kg' },
      { stockItemId: 'st-jeruk', name: 'Jeruk Nipis Segar', amount: 5, unit: 'Pcs' },
    ],
    steps: [
      { stepNumber: 1, instruction: 'Cuci bersih ayam, beri perasan jeruk nipis dan garam tipis, diamkan 10 menit.', durationMinutes: 5 },
      { stepNumber: 2, instruction: 'Ungkep ayam dengan bumbu halus dan kecap manis sampai bumbu meresap rata.', durationMinutes: 10 },
      { stepNumber: 3, instruction: 'Bakar di atas panggangan api sedang sambil dioles sisa kecap bumbu 2 kali tiap sisi.', tip: 'Balik tiap 2 menit supaya tidak pahit.', durationMinutes: 4 },
      { stepNumber: 4, instruction: 'Sajikan hangat dengan lalapan kol, timun, dan sambal terasi di mangkuk kecil.', durationMinutes: 1 },
    ],
  },
  {
    id: 'rec-soto-ayam',
    name: 'Soto Ayam Lamongan',
    category: 'Makanan Utama',
    basePortions: 10,
    prepMinutes: 15,
    price: 35000,
    imageUrl: IMG_SOTO_AYAM,
    ingredients: [
      { stockItemId: 'st-ayam', name: 'Ayam Fillet Paha', amount: 1.8, unit: 'Kg' },
      { stockItemId: 'st-telur', name: 'Telur Ayam Negeri', amount: 5, unit: 'Pcs' },
      { stockItemId: 'st-bawang', name: 'Bawang Merah Kupas', amount: 0.25, unit: 'Kg' },
      { stockItemId: 'st-jeruk', name: 'Jeruk Nipis Segar', amount: 5, unit: 'Pcs' },
    ],
    steps: [
      { stepNumber: 1, instruction: 'Didihkan kuah kaldu soto kuning di panci besar dengan api kecil agar tetap bening.', durationMinutes: 5 },
      { stepNumber: 2, instruction: 'Susun soun, suwiran ayam, irisan telur rebus setengah, dan daun seledri di mangkuk hangat.', durationMinutes: 4 },
      { stepNumber: 3, instruction: 'Siram kuah kaldu panas hingga penuh, taburi bawang goreng dan beri irisan jeruk nipis.', durationMinutes: 3 },
    ],
  },
  {
    id: 'rec-es-teh',
    name: 'Es Teh Melati Lemon',
    category: 'Minuman',
    basePortions: 10,
    prepMinutes: 5,
    price: 12000,
    imageUrl: IMG_ES_TEH,
    ingredients: [
      { stockItemId: 'st-teh', name: 'Daun Teh Melati', amount: 0.2, unit: 'Pack' },
      { stockItemId: 'st-gula', name: 'Gula Pasir', amount: 0.35, unit: 'Kg' },
      { stockItemId: 'st-jeruk', name: 'Jeruk Nipis Segar', amount: 3, unit: 'Pcs' },
    ],
    steps: [
      { stepNumber: 1, instruction: 'Seduh daun teh melati dengan air panas 85°C selama 4 menit agar tidak sepat.', durationMinutes: 4 },
      { stepNumber: 2, instruction: 'Campurkan larutan gula sesuai takaran, isi gelas dengan es batu, tambahkan irisan jeruk nipis.', durationMinutes: 1 },
    ],
  },
  {
    id: 'rec-tahu-crispy',
    name: 'Tahu Cabe Garam',
    category: 'Appetizer',
    basePortions: 10,
    prepMinutes: 10,
    price: 22000,
    ingredients: [
      { stockItemId: 'st-bawang', name: 'Bawang Merah Kupas', amount: 0.2, unit: 'Kg' },
      { stockItemId: 'st-sambal', name: 'Cabai Rawit Merah', amount: 0.15, unit: 'Kg' },
    ],
    steps: [
      { stepNumber: 1, instruction: 'Goreng potongan tahu tepung hingga garing keemasan lalu tiriskan.', durationMinutes: 6 },
      { stepNumber: 2, instruction: 'Tumis cepat bawang dan cabai rawit, masukkan tahu, beri garam & lada lalu sajikan.', durationMinutes: 4 },
    ],
  },
  {
    id: 'rec-pisang-karamel',
    name: 'Pisang Goreng Karamel',
    category: 'Dessert',
    basePortions: 10,
    prepMinutes: 8,
    price: 24000,
    ingredients: [
      { stockItemId: 'st-gula', name: 'Gula Pasir', amount: 0.3, unit: 'Kg' },
    ],
    steps: [
      { stepNumber: 1, instruction: 'Goreng pisang kepok sampai kecokelatan dan renyah.', durationMinutes: 5 },
      { stepNumber: 2, instruction: 'Taburi gula karamel halus dan sajikan hangat di piring dessert.', durationMinutes: 3 },
    ],
  },
];

export function createSeedRecipes(): Recipe[] {
  return SEED_RECIPES.map((r) => ({
    ...r,
    ingredients: r.ingredients.map((i) => ({ ...i })),
    steps: r.steps.map((s) => ({ ...s })),
  }));
}

export function createSeedOrders(): KitchenOrder[] {
  const now = Date.now();
  return [
    {
      id: 'ord-101',
      orderCode: '#041',
      tableNumber: 'Meja 03',
      customerName: 'Andi',
      items: [
        { recipeId: 'rec-ayam-bakar', name: 'Ayam Bakar Kecap', quantity: 2, unitPrice: 42000 },
        { recipeId: 'rec-es-teh', name: 'Es Teh Melati Lemon', quantity: 2, unitPrice: 12000 },
      ],
      notes: 'Sambal dipisah, tidak terlalu pedas',
      status: 'baru',
      totalAmount: 108000,
      createdAtMs: now - 18 * 60000,
      stockDeducted: true,
    },
    {
      id: 'ord-102',
      orderCode: '#042',
      tableNumber: 'Meja 07',
      customerName: 'Siti',
      items: [
        { recipeId: 'rec-nasgor', name: 'Nasi Goreng Kampung', quantity: 3, unitPrice: 32000 },
      ],
      notes: '1 porsi tanpa MSG, telur matang semua',
      status: 'dimasak',
      totalAmount: 96000,
      createdAtMs: now - 8 * 60000,
      acceptedAtMs: now - 6 * 60000,
      stockDeducted: true,
    },
    {
      id: 'ord-103',
      orderCode: '#043',
      tableNumber: 'Bungkus',
      customerName: 'Raka',
      items: [
        { recipeId: 'rec-soto-ayam', name: 'Soto Ayam Lamongan', quantity: 2, unitPrice: 35000 },
        { recipeId: 'rec-tahu-crispy', name: 'Tahu Cabe Garam', quantity: 1, unitPrice: 22000 },
      ],
      notes: 'Kuah dipisah dalam plastik',
      status: 'baru',
      totalAmount: 92000,
      createdAtMs: now - 3 * 60000,
      stockDeducted: true,
    },
    {
      id: 'ord-104',
      orderCode: '#040',
      tableNumber: 'Meja 01',
      customerName: 'Dina',
      items: [
        { recipeId: 'rec-nasgor', name: 'Nasi Goreng Kampung', quantity: 1, unitPrice: 32000 },
        { recipeId: 'rec-es-teh', name: 'Es Teh Melati Lemon', quantity: 1, unitPrice: 12000 },
      ],
      notes: '',
      status: 'selesai',
      totalAmount: 44000,
      createdAtMs: now - 24 * 60000,
      acceptedAtMs: now - 22 * 60000,
      completedAtMs: now - 11 * 60000,
      stockDeducted: true,
    },
    {
      id: 'ord-105',
      orderCode: '#039',
      tableNumber: 'Meja 05',
      customerName: 'Hendra',
      items: [
        { recipeId: 'rec-ayam-bakar', name: 'Ayam Bakar Kecap', quantity: 1, unitPrice: 42000 },
        { recipeId: 'rec-pisang-karamel', name: 'Pisang Goreng Karamel', quantity: 1, unitPrice: 24000 },
      ],
      notes: 'Pedas sedang',
      status: 'diantar',
      totalAmount: 66000,
      createdAtMs: now - 45 * 60000,
      acceptedAtMs: now - 43 * 60000,
      completedAtMs: now - 30 * 60000,
      deliveredAtMs: now - 27 * 60000,
      stockDeducted: true,
    },
  ];
}

export function createSeedPrepTasks(): PrepTask[] {
  const today = getTodayStr();
  return [
    {
      id: 'prep-1',
      title: 'Potong bawang merah & putih 5kg untuk bumbu dasar',
      assigneeName: 'Budi Santoso',
      deadline: '08:30',
      completed: true,
      timerMinutes: 30,
      updatedAt: today,
    },
    {
      id: 'prep-2',
      title: 'Marinasi ayam bakar kecap 10kg di chiller rak 2',
      assigneeName: 'Budi Santoso',
      deadline: '09:30',
      completed: false,
      timerMinutes: 45,
      updatedAt: today,
    },
    {
      id: 'prep-3',
      title: 'Rebus kaldu soto ayam lamongan 1 panci besar',
      assigneeName: 'Sari Dewi',
      deadline: '10:00',
      completed: false,
      timerMinutes: 60,
      updatedAt: today,
    },
    {
      id: 'prep-4',
      title: 'Cuci dan potong lalapan kol & timun 3 tray',
      assigneeName: 'Agus Pratama',
      deadline: '09:00',
      completed: true,
      timerMinutes: 20,
      updatedAt: today,
    },
    {
      id: 'prep-5',
      title: 'Buat sambal terasi segar 2 toples besar',
      assigneeName: 'Sari Dewi',
      deadline: '10:30',
      completed: false,
      timerMinutes: 25,
      updatedAt: today,
    },
  ];
}

export function createSeedReservations(): TableReservation[] {
  const today = getTodayStr();
  const tomorrow = addDaysStr(today, 1);
  const now = Date.now();
  return [
    {
      id: 'res-1',
      guestName: 'Nadya Putri',
      phone: '6281233445566',
      date: today,
      time: '19:00',
      partySize: 4,
      tableLabel: 'Meja 04',
      depositAmount: 100000,
      status: 'dipesan',
      notes: 'Ulang tahun kecil, minta kursi dekat jendela',
      createdAtMs: now - 120 * 60000,
    },
    {
      id: 'res-2',
      guestName: 'Dimas Arya',
      phone: '6281377889900',
      date: today,
      time: '20:00',
      partySize: 6,
      tableLabel: 'Meja 10',
      depositAmount: 200000,
      status: 'dipesan',
      notes: 'Area VIP, meeting tim santai',
      createdAtMs: now - 90 * 60000,
    },
    {
      id: 'res-3',
      guestName: 'Rika Lestari',
      phone: '6285622334455',
      date: tomorrow,
      time: '12:30',
      partySize: 2,
      tableLabel: 'Meja 02',
      depositAmount: 0,
      status: 'dipesan',
      notes: 'Lunch berdua, request tanpa kacang',
      createdAtMs: now - 30 * 60000,
    },
  ];
}

export function createSeedPreOrders(): PreOrder[] {
  const today = getTodayStr();
  const tomorrow = addDaysStr(today, 1);
  const now = Date.now();
  return [
    {
      id: 'po-1',
      poCode: '#PO-001',
      customerName: 'Bu Laras (Kantor Maju)',
      phone: '6281288776655',
      eventTitle: 'Nasi Box Rapat Divisi',
      eventDate: tomorrow,
      eventTime: '11:30',
      items: [
        { recipeId: 'rec-ayam-bakar', name: 'Ayam Bakar Kecap', quantity: 15, unitPrice: 42000 },
        { recipeId: 'rec-es-teh', name: 'Es Teh Melati Lemon', quantity: 15, unitPrice: 12000 },
      ],
      subtotal: 810000,
      depositPaid: 400000,
      status: 'confirmed',
      notes: 'Sambal dipisah per box, siap ambil 11:15',
      createdAtMs: now - 180 * 60000,
    },
    {
      id: 'po-2',
      poCode: '#PO-002',
      customerName: 'Fajar Hidayat',
      phone: '6287711229988',
      eventTitle: 'Arisan Keluarga Akhir Pekan',
      eventDate: addDaysStr(today, 2),
      eventTime: '16:00',
      items: [
        { recipeId: 'rec-soto-ayam', name: 'Soto Ayam Lamongan', quantity: 12, unitPrice: 35000 },
        { recipeId: 'rec-tahu-crispy', name: 'Tahu Cabe Garam', quantity: 8, unitPrice: 22000 },
      ],
      subtotal: 596000,
      depositPaid: 150000,
      status: 'menunggu_dp',
      notes: 'Sisa DP ditunggu H-1 sore',
      createdAtMs: now - 60 * 60000,
    },
  ];
}

export function createSeedWaste(): FoodWasteRecord[] {
  const today = getTodayStr();
  return [
    {
      id: 'wst-1',
      ingredientName: 'Ayam Fillet Paha',
      quantity: 0.6,
      unit: 'Kg',
      reason: 'Gosong',
      estimatedLoss: 26400,
      date: today,
      staffName: 'Budi Santoso',
    },
    {
      id: 'wst-2',
      ingredientName: 'Cabai Rawit Merah',
      quantity: 0.4,
      unit: 'Kg',
      reason: 'Basi',
      estimatedLoss: 26000,
      date: addDaysStr(today, -1),
      staffName: 'Sari Dewi',
    },
    {
      id: 'wst-3',
      ingredientName: 'Beras Pandan Wangi',
      quantity: 1.5,
      unit: 'Kg',
      reason: 'Kelebihan Masak',
      estimatedLoss: 24000,
      date: addDaysStr(today, -2),
      staffName: 'Agus Pratama',
    },
  ];
}

export function createSeedExpenses(): ExpenseRecord[] {
  const today = getTodayStr();
  return [
    {
      id: 'exp-1',
      title: 'Belanja Sayur & Cabai Pasar Pagi',
      category: 'Bahan Baku',
      amount: 185000,
      date: today,
      note: 'Cash dari kasir',
    },
    {
      id: 'exp-2',
      title: 'Isi Ulang Gas LPG 12kg',
      category: 'Gas & Listrik',
      amount: 215000,
      date: today,
      note: 'Tabung kompor utama',
    },
    {
      id: 'exp-3',
      title: 'Kemasan Box Bento 100 pcs',
      category: 'Kemasan',
      amount: 140000,
      date: addDaysStr(today, -1),
    },
    {
      id: 'exp-4',
      title: 'Restock Ayam Fillet 10kg',
      category: 'Bahan Baku',
      amount: 440000,
      date: addDaysStr(today, -2),
    },
  ];
}

export function createSeedHistory(): SalesHistoryPoint[] {
  const today = getTodayStr();
  const base = [
    { offset: -6, label: 'Min', ordersCount: 48, revenue: 2140000, expense: 820000 },
    { offset: -5, label: 'Sen', ordersCount: 34, revenue: 1520000, expense: 610000 },
    { offset: -4, label: 'Sel', ordersCount: 39, revenue: 1760000, expense: 700000 },
    { offset: -3, label: 'Rab', ordersCount: 41, revenue: 1840000, expense: 680000 },
    { offset: -2, label: 'Kam', ordersCount: 45, revenue: 2010000, expense: 790000 },
    { offset: -1, label: 'Jum', ordersCount: 56, revenue: 2490000, expense: 910000 },
    { offset: 0, label: 'Hari ini', ordersCount: 5, revenue: 406000, expense: 400000 },
  ];
  return base.map((b) => ({
    date: addDaysStr(today, b.offset),
    label: b.label,
    ordersCount: b.ordersCount,
    revenue: b.revenue,
    expense: b.expense,
  }));
}

export function createSeedStaffMembers(): StaffMember[] {
  return [
    {
      id: 'mbr-owner',
      name: 'Hendra Wijaya',
      role: 'owner',
      phone: '628111222333',
      shift: 'Pagi',
      shiftHours: '09:00 - 17:00',
      workDays: 'Sen - Sab',
      active: true,
    },
    {
      id: 'mbr-chef',
      name: 'Chef Rina W.',
      role: 'head_chef',
      phone: '6281234567890',
      shift: 'Pagi',
      shiftHours: '07:00 - 15:00',
      workDays: 'Sen - Sab',
      active: true,
    },
    {
      id: 'mbr-budi',
      name: 'Budi Santoso',
      role: 'cook',
      phone: '6281398765432',
      shift: 'Pagi',
      shiftHours: '07:00 - 15:00',
      workDays: 'Sel - Min',
      active: true,
    },
    {
      id: 'mbr-sari',
      name: 'Sari Dewi',
      role: 'cook',
      phone: '6285611223344',
      shift: 'Sore',
      shiftHours: '15:00 - 23:00',
      workDays: 'Sen - Sab',
      active: true,
    },
    {
      id: 'mbr-agus',
      name: 'Agus Pratama',
      role: 'helper',
      phone: '6287755667788',
      shift: 'Sore',
      shiftHours: '15:00 - 23:00',
      workDays: 'Rab - Min',
      active: true,
    },
  ];
}

export function createSeedWaContacts(): WaContact[] {
  return [
    {
      id: 'wa-head',
      name: 'Chef Rina W. (Head Chef)',
      phone: '6281234567890',
      category: 'Head Chef',
      note: 'PIC operasional dapur',
    },
    {
      id: 'wa-owner',
      name: 'Hendra Wijaya (Owner)',
      phone: '628111222333',
      category: 'Owner',
      note: 'Laporan harian & approval belanja',
    },
    {
      id: 'wa-supplier',
      name: 'Supplier Pasar Pagi',
      phone: '6281299887766',
      category: 'Supplier',
      note: 'Ayam, sayur, cabai & bumbu segar',
    },
  ];
}

export function createSeedChecklists(): ShiftChecklistItem[] {
  return [
    { id: 'chk-b1', phase: 'buka', title: 'Cek suhu chiller (<4°C) & freezer (<-18°C)', checked: true, checkedBy: 'Chef Rina W.', checkedAt: '06:50' },
    { id: 'chk-b2', phase: 'buka', title: 'Cek tabung gas LPG & nyala kompor utama', checked: true, checkedBy: 'Budi Santoso', checkedAt: '07:05' },
    { id: 'chk-b3', phase: 'buka', title: 'Siapkan air kaldu & marinasi bumbu dasar', checked: false },
    { id: 'chk-b4', phase: 'buka', title: 'Sortir bahan H-2 expired untuk dipakai duluan', checked: false },
    { id: 'chk-t1', phase: 'tutup', title: 'Tutup rapat katup gas LPG & matikan exhaust', checked: false },
    { id: 'chk-t2', phase: 'tutup', title: 'Label & simpan semua sisa bahan ke chiller', checked: false },
    { id: 'chk-t3', phase: 'tutup', title: 'Catat food waste & bersihkan area prep/wajan', checked: false },
    { id: 'chk-t4', phase: 'tutup', title: 'Kirim ringkasan laporan cuan & stok ke Owner', checked: false },
  ];
}

export function createSeedHandoverNotes(): HandoverNote[] {
  const today = getTodayStr();
  const now = Date.now();
  return [
    {
      id: 'hnd-1',
      date: today,
      shiftName: 'Shift Pagi 07:00 - 15:00',
      authorName: 'Chef Rina W.',
      authorRole: 'head_chef',
      priority: 'penting',
      content: 'Kecap Manis Premium kosong! Sementara pakai cadangan botol kecil di rak Dry Store atas. Cabai rawit sisa 0.8kg (exp besok), wajib dipakai duluan.',
      createdAtMs: now - 40 * 60000,
    },
    {
      id: 'hnd-2',
      date: today,
      shiftName: 'Shift Pagi 07:00 - 15:00',
      authorName: 'Budi Santoso',
      authorRole: 'cook',
      priority: 'biasa',
      content: 'Kaldu soto sudah direbus 1 panci besar, tinggal re-heat untuk shift sore.',
      createdAtMs: now - 15 * 60000,
    },
  ];
}

export function createSeedActivityLogs(): ActivityLog[] {
  const now = Date.now();
  return [
    {
      id: 'log-1',
      timestampMs: now - 10 * 60000,
      actorName: 'Chef Rina W.',
      actorRole: 'head_chef',
      action: 'tambah',
      module: 'Serah Terima',
      detail: 'Menulis catatan penting soal stok kecap manis & cabai rawit.',
    },
    {
      id: 'log-2',
      timestampMs: now - 25 * 60000,
      actorName: 'Budi Santoso',
      actorRole: 'cook',
      action: 'ceklis',
      module: 'Checklist Buka',
      detail: 'Menyelesaikan cek tabung gas LPG & kompor utama.',
    },
  ];
}

export const ALL_NAV_TABS: readonly ActiveTab[] = [
  'dashboard',
  'pos',
  'tables',
  'bookings',
  'kds',
  'recipes',
  'stock',
  'prep',
  'handover',
  'suppliers',
  'waste',
  'reports',
  'team',
  'guide',
  'settings',
];

export const DEFAULT_PUSH_PREFERENCES: PushPreferences = {
  enabled: false,
  channels: {
    newOrder: true,
    overdueOrder: true,
    lowStock: true,
    menuSoldOut: true,
    handoverDaily: true,
  },
};

export function createSeedTables(): DiningTable[] {
  return [
    { id: 'tbl-01', label: 'Meja 01', capacity: 2, area: 'Indoor' },
    { id: 'tbl-02', label: 'Meja 02', capacity: 2, area: 'Indoor' },
    { id: 'tbl-03', label: 'Meja 03', capacity: 4, area: 'Indoor' },
    { id: 'tbl-04', label: 'Meja 04', capacity: 4, area: 'Indoor' },
    { id: 'tbl-05', label: 'Meja 05', capacity: 4, area: 'Indoor', manualStatus: 'siap_dibersihkan' },
    { id: 'tbl-06', label: 'Meja 06', capacity: 6, area: 'Indoor' },
    { id: 'tbl-07', label: 'Meja 07', capacity: 4, area: 'Outdoor' },
    { id: 'tbl-08', label: 'Meja 08', capacity: 4, area: 'Outdoor' },
    { id: 'tbl-09', label: 'Meja 09', capacity: 2, area: 'Bar' },
    { id: 'tbl-10', label: 'Meja 10', capacity: 6, area: 'VIP' },
    { id: 'tbl-takeaway', label: 'Bungkus', capacity: 1, area: 'Takeaway' },
  ];
}

export const DEFAULT_BRANDING: BrandingConfig = {
  appName: 'Kitchen Helper',
  slogan: 'Ops dapur rapi, kasir sat-set, cuan makin slay!',
  receiptFooter: 'Makasih udah order! Jangan lupa mampir lagi ya ✨',
};

export const DEFAULT_CUSTOM_CATEGORIES: CustomCategories = {
  menu: ['Makanan Utama', 'Appetizer', 'Dessert', 'Minuman'],
  storage: ['Freezer', 'Chiller', 'Dry Store'],
  expense: ['Bahan Baku', 'Gas & Listrik', 'Kemasan', 'Lainnya'],
};

export const DEFAULT_NAV_PREFERENCES: NavPreferences = {
  order: [...ALL_NAV_TABS],
  hidden: [],
};

export const DEFAULT_WA_TEMPLATES: WaTemplates = {
  shopping:
    '*LIST BELANJA {{nama_resto}}*\nTanggal: {{tanggal}}\n\n{{isi}}\n\nTolong bantu konfirmasi harga & pengiriman ya. Makasih! — {{nama_user}}',
  report:
    '*LAPORAN HARIAN {{nama_resto}}*\nTanggal: {{tanggal}}\n\n{{isi}}\n\nDilaporkan oleh: {{nama_user}}',
  handover:
    '*SERAH TERIMA SHIFT {{nama_resto}}*\nTanggal: {{tanggal}}\nShift: {{shift}}\n\n{{isi}}\n\nDari: {{nama_user}}',
  receipt:
    '*STRUK {{nama_resto}}*\n_{{slogan}}_\nNo: {{kode_order}} · {{meja}} ({{tamu}})\nWaktu: {{tanggal}}\n--------------------\n{{isi}}\n\n{{footer}}',
  crew:
    'Halo {{nama_kru}}, info dari *{{nama_resto}}* ({{tanggal}}):\n{{isi}}\n\n— {{nama_user}}',
};

export function createSeedSuppliers(): Supplier[] {
  return [
    {
      id: 'sup-pasar',
      name: 'Pasar Pagi Segar Jaya',
      category: 'Sayur & Bumbu',
      phone: '6281299887766',
      address: 'Jl. Pasar Induk Blok B No. 12',
      note: 'Order sebelum jam 05:30 buat pengiriman pagi',
      favorite: true,
    },
    {
      id: 'sup-ayam',
      name: 'Sumber Ayam Nusantara',
      category: 'Protein & Daging',
      phone: '6281355443322',
      address: 'Kawasan Niaga Barat Kav. 4',
      note: 'Ayam fillet fresh harian, min order 5kg',
      favorite: true,
    },
    {
      id: 'sup-sembako',
      name: 'Grosir Sembako Maju',
      category: 'Dry Store & Kemasan',
      phone: '6285712349988',
      address: 'Jl. Raya Gudang No. 88',
      note: 'Beras, gula, kecap, box bento',
      favorite: false,
    },
  ];
}

export function createSeedPurchaseLogs(): PurchaseLog[] {
  const today = getTodayStr();
  return [
    {
      id: 'pur-1',
      date: today,
      supplierId: 'sup-pasar',
      supplierName: 'Pasar Pagi Segar Jaya',
      itemName: 'Cabai Rawit Merah',
      stockItemId: 'st-sambal',
      quantity: 2,
      unit: 'Kg',
      totalCost: 130000,
      note: 'Cabai merah segar kualitas grade A',
      autoRestocked: true,
      autoExpensed: true,
    },
    {
      id: 'pur-2',
      date: addDaysStr(today, -2),
      supplierId: 'sup-ayam',
      supplierName: 'Sumber Ayam Nusantara',
      itemName: 'Ayam Fillet Paha',
      stockItemId: 'st-ayam',
      quantity: 10,
      unit: 'Kg',
      totalCost: 440000,
      note: 'Pengiriman pagi tepat waktu',
      autoRestocked: true,
      autoExpensed: true,
    },
  ];
}

