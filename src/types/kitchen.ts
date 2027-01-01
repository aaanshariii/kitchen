export type UserRole = 'head_chef' | 'cook' | 'helper' | 'owner';

export interface StaffProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  authMode: 'google' | 'demo';
}

export type StockUnit = 'Kg' | 'Gram' | 'Liter' | 'Ml' | 'Pcs' | 'Ikat' | 'Pack';
export type StorageLocation = string;
export type StockHealthStatus = 'aman' | 'menipis' | 'habis' | 'mau_expired' | 'expired';

export interface StockItem {
  id: string;
  name: string;
  quantity: number;
  minQuantity: number;
  unit: StockUnit;
  expiryDate: string; // YYYY-MM-DD
  storage: StorageLocation;
  unitCost: number; // Rupiah per unit
  photoUrl?: string;
  updatedAt: string;
}

export type RecipeCategory = string;

export interface RecipeIngredient {
  stockItemId: string;
  name: string;
  amount: number; // per basePortions
  unit: StockUnit;
}

export interface RecipeStep {
  stepNumber: number;
  instruction: string;
  tip?: string;
  durationMinutes?: number;
}

export interface Recipe {
  id: string;
  name: string;
  category: RecipeCategory;
  basePortions: number;
  prepMinutes: number;
  price: number;
  available?: boolean; // default true; false = Sold Out / Habis
  imageUrl?: string;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
}

export type OrderStatus = 'baru' | 'dimasak' | 'selesai' | 'diantar';
export type PaymentMethod = 'Tunai' | 'QRIS' | 'Transfer' | 'Belum Bayar';

export interface OrderItem {
  recipeId: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface KitchenOrder {
  id: string;
  orderCode: string;
  tableNumber: string;
  customerName: string;
  items: OrderItem[];
  notes: string;
  status: OrderStatus;
  totalAmount: number;
  subtotalAmount?: number;
  discountAmount?: number;
  paymentMethod?: PaymentMethod;
  paidAmount?: number;
  changeAmount?: number;
  createdAtMs: number;
  acceptedAtMs?: number;
  completedAtMs?: number;
  deliveredAtMs?: number;
  estimatedMinutes?: number;
  stockDeducted?: boolean;
}

export interface PrepTask {
  id: string;
  title: string;
  assigneeName: string;
  deadline: string; // HH:MM
  completed: boolean;
  timerMinutes: number;
  photoNote?: string;
  updatedAt: string;
}

export type ReservationStatus = 'dipesan' | 'checkin' | 'selesai' | 'batal';

export interface TableReservation {
  id: string;
  guestName: string;
  phone: string; // normalized 628...
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  partySize: number;
  tableLabel: string;
  depositAmount: number;
  status: ReservationStatus;
  notes?: string;
  createdAtMs: number;
}

export type PreOrderStatus = 'menunggu_dp' | 'confirmed' | 'disiapkan' | 'terkirim' | 'batal';

export interface PreOrder {
  id: string;
  poCode: string;
  customerName: string;
  phone: string; // normalized 628...
  eventTitle: string;
  eventDate: string; // YYYY-MM-DD
  eventTime: string; // HH:MM
  items: OrderItem[];
  subtotal: number;
  depositPaid: number;
  status: PreOrderStatus;
  sentToKdsOrderId?: string;
  notes?: string;
  createdAtMs: number;
}

export type WasteReason = 'Basi' | 'Gosong' | 'Kelebihan Masak' | 'Expired';

export interface FoodWasteRecord {
  id: string;
  ingredientName: string;
  quantity: number;
  unit: StockUnit;
  reason: WasteReason;
  estimatedLoss: number;
  date: string; // YYYY-MM-DD
  staffName: string;
  photoDataUrl?: string;
}

export type ExpenseCategory = string;

export interface ExpenseRecord {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface KitchenConfig {
  name: string;
  lat: number;
  lng: number;
  dailyRevenueTarget: number;
  radiusMeters?: number; // legacy optional for old backups
  headChefPhone: string;
  shiftStart: string; // HH:MM
  shiftEnd: string; // HH:MM
}

export interface BrandingConfig {
  appName: string;
  slogan: string;
  logoDataUrl?: string;
  receiptFooter?: string;
}

export interface CustomCategories {
  menu: string[];
  storage: string[];
  expense: string[];
}

export interface NavPreferences {
  order: ActiveTab[];
  hidden: ActiveTab[];
}

export type WaTemplateKey = 'shopping' | 'report' | 'handover' | 'receipt' | 'crew';

export type WaTemplates = Record<WaTemplateKey, string>;

export interface Supplier {
  id: string;
  name: string;
  category: string;
  phone: string; // normalized 628...
  address?: string;
  note?: string;
  favorite?: boolean;
}

export interface PurchaseLog {
  id: string;
  date: string; // YYYY-MM-DD
  supplierId: string;
  supplierName: string;
  itemName: string;
  stockItemId?: string;
  quantity: number;
  unit: StockUnit;
  totalCost: number;
  note?: string;
  autoRestocked?: boolean;
  autoExpensed?: boolean;
}

export type ShiftLabel = 'Pagi' | 'Sore' | 'Malam' | 'Libur';

export interface StaffMember {
  id: string;
  name: string;
  role: UserRole;
  phone: string;
  shift: ShiftLabel;
  shiftHours: string;
  workDays: string;
  active: boolean;
}

export type WaContactCategory = 'Head Chef' | 'Owner' | 'Supplier' | 'Kasir' | 'Tim' | 'Lainnya';

export interface WaContact {
  id: string;
  name: string;
  phone: string; // normalized 628...
  category: WaContactCategory;
  note?: string;
}

export type ChecklistPhase = 'buka' | 'tutup';

export interface ShiftChecklistItem {
  id: string;
  phase: ChecklistPhase;
  title: string;
  checked: boolean;
  checkedBy?: string;
  checkedAt?: string;
}

export type HandoverPriority = 'biasa' | 'penting' | 'darurat';

export interface HandoverNote {
  id: string;
  date: string; // YYYY-MM-DD
  shiftName: string;
  authorName: string;
  authorRole: UserRole;
  priority: HandoverPriority;
  content: string;
  createdAtMs: number;
}

export type ActivityAction =
  | 'tambah'
  | 'edit'
  | 'hapus'
  | 'login'
  | 'ganti_peran'
  | 'ubah_pin'
  | 'wa'
  | 'reset'
  | 'ceklis';

export interface ActivityLog {
  id: string;
  timestampMs: number;
  actorName: string;
  actorRole: UserRole;
  action: ActivityAction;
  module: string;
  detail: string;
}

export interface RolePinRecord {
  salt: string;
  hash: string;
  isCustom?: boolean;
  updatedAt?: string;
}

export type RolePinMap = Record<UserRole, RolePinRecord>;

export type TableStatus = 'kosong' | 'terisi' | 'menunggu_bayar' | 'siap_dibersihkan';

export interface DiningTable {
  id: string;
  label: string;
  capacity: number;
  area?: string;
  manualStatus?: 'kosong' | 'siap_dibersihkan';
}

export type PushChannelKey =
  | 'newOrder'
  | 'overdueOrder'
  | 'lowStock'
  | 'menuSoldOut'
  | 'handoverDaily';

export interface PushPreferences {
  enabled: boolean;
  channels: Record<PushChannelKey, boolean>;
}

export interface PushNotificationPayload {
  channel: PushChannelKey;
  title: string;
  body: string;
  tag: string;
  url: string;
  urgent?: boolean;
}

export type ActiveTab =
  | 'dashboard'
  | 'pos'
  | 'tables'
  | 'bookings'
  | 'kds'
  | 'stock'
  | 'prep'
  | 'recipes'
  | 'suppliers'
  | 'waste'
  | 'reports'
  | 'team'
  | 'handover'
  | 'guide'
  | 'settings';

export interface KitchenAlertToast {
  id: string;
  tone: 'info' | 'warning' | 'danger' | 'success';
  title: string;
  message: string;
}

export interface SalesHistoryPoint {
  date: string; // YYYY-MM-DD
  label: string;
  ordersCount: number;
  revenue: number;
  expense: number;
}
