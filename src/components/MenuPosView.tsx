import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Flame,
  Minus,
  Package,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type {
  KitchenOrder,
  OrderItem,
  PaymentMethod,
  Recipe,
  RecipeIngredient,
  StaffProfile,
  StockItem,
  StockUnit,
} from '../types/kitchen';
import {
  calculateMaxServablePortions,
  calculatePosTotals,
  formatRupiah,
} from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';
import { ImagePickerField } from './ImagePickerField';

export interface PosCheckoutPayload {
  tableNumber: string;
  customerName: string;
  notes: string;
  items: OrderItem[];
  discountAmount: number;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  changeAmount: number;
}

interface MenuPosViewProps {
  user: StaffProfile;
  recipes: Recipe[];
  stockItems: StockItem[];
  menuCategories: string[];
  recentOrders: KitchenOrder[];
  preselectedTable?: string;
  onClearPreselectedTable?: () => void;
  preselectedCustomer?: string;
  onClearPreselectedCustomer?: () => void;
  onCheckout: (payload: PosCheckoutPayload) => void;
  onToggleAvailable: (recipeId: string) => void;
  onSaveRecipeQuick: (recipe: Recipe, isNew: boolean) => void;
  onDeleteRecipe: (recipeId: string) => void;
  onViewReceipt: (order: KitchenOrder) => void;
  onGoRecipes: () => void;
  onGoStock?: () => void;
}

export const MenuPosView: React.FC<MenuPosViewProps> = ({
  user,
  recipes,
  stockItems,
  menuCategories,
  recentOrders,
  preselectedTable,
  onClearPreselectedTable,
  preselectedCustomer,
  onClearPreselectedCustomer,
  onCheckout,
  onToggleAvailable,
  onSaveRecipeQuick,
  onDeleteRecipe,
  onViewReceipt,
  onGoRecipes,
  onGoStock,
}) => {
  const isManager = canManageKitchen(user.role);
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<Map<string, number>>(() => new Map());

  // Checkout fields
  const [tableNumber, setTableNumber] = useState('Meja 01');
  const [customerName, setCustomerName] = useState('Tamu');
  const [orderNotes, setOrderNotes] = useState('');
  const [discountInput, setDiscountInput] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [paidInput, setPaidInput] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Quick Add/Edit Menu modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState(menuCategories[0] || 'Makanan Utama');
  const [formPrice, setFormPrice] = useState('25000');
  const [formPrepMinutes, setFormPrepMinutes] = useState('10');
  const [formBasePortions, setFormBasePortions] = useState('10');
  const [formImage, setFormImage] = useState<string | undefined>(undefined);
  const [formAvailable, setFormAvailable] = useState(true);
  const [formIngredients, setFormIngredients] = useState<RecipeIngredient[]>([]);

  React.useEffect(() => {
    if (preselectedTable) {
      setTableNumber(preselectedTable);
      onClearPreselectedTable?.();
    }
  }, [preselectedTable, onClearPreselectedTable]);

  React.useEffect(() => {
    if (preselectedCustomer) {
      setCustomerName(preselectedCustomer);
      onClearPreselectedCustomer?.();
    }
  }, [preselectedCustomer, onClearPreselectedCustomer]);

  const servabilityById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof calculateMaxServablePortions>>();
    for (const r of recipes) {
      map.set(r.id, calculateMaxServablePortions(r, stockItems));
    }
    return map;
  }, [recipes, stockItems]);

  const lowMenuStockCount = useMemo(() => {
    let count = 0;
    servabilityById.forEach((sv) => {
      if (sv.status === 'habis' || sv.status === 'menipis') count += 1;
    });
    return count;
  }, [servabilityById]);

  const categories = useMemo(() => {
    const merged = Array.from(new Set([...menuCategories, ...recipes.map((r) => r.category)]));
    return ['Semua', ...merged];
  }, [menuCategories, recipes]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recipes.filter((r) => {
      const catOk = selectedCategory === 'Semua' || r.category === selectedCategory;
      const qOk =
        !q || r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [recipes, selectedCategory, searchQuery]);

  const cartItems: OrderItem[] = useMemo(() => {
    const list: OrderItem[] = [];
    cart.forEach((qty, recipeId) => {
      if (qty <= 0) return;
      const recipe = recipes.find((r) => r.id === recipeId);
      if (!recipe || recipe.available === false) return;
      list.push({
        recipeId: recipe.id,
        name: recipe.name,
        quantity: qty,
        unitPrice: recipe.price,
      });
    });
    return list;
  }, [cart, recipes]);

  const rawDiscount = Math.max(0, parseInt(discountInput.replace(/\D/g, ''), 10) || 0);
  const subtotalPreview = cartItems.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0);
  const totalAfterDiscount = Math.max(0, subtotalPreview - Math.min(subtotalPreview, rawDiscount));
  const rawPaid =
    paymentMethod === 'Belum Bayar'
      ? 0
      : paidInput.trim() === ''
      ? totalAfterDiscount
      : Math.max(0, parseInt(paidInput.replace(/\D/g, ''), 10) || 0);

  const totals = calculatePosTotals(cartItems, rawDiscount, rawPaid);

  const cartShortageWarnings = useMemo(() => {
    const warnings: string[] = [];
    for (const item of cartItems) {
      const sv = servabilityById.get(item.recipeId);
      if (sv?.hasLinkedIngredients && sv.maxPortions !== null && item.quantity > sv.maxPortions) {
        warnings.push(
          `${item.name}: pesan ${item.quantity}, sisa stok cukup ~${sv.maxPortions} porsi${
            sv.limitingIngredientName ? ` (${sv.limitingIngredientName})` : ''
          }`
        );
      }
    }
    return warnings;
  }, [cartItems, servabilityById]);

  const updateCartQty = (recipeId: string, delta: number) => {
    setCart((prev) => {
      const next = new Map(prev);
      const curr = next.get(recipeId) || 0;
      const updated = Math.max(0, curr + delta);
      if (updated === 0) next.delete(recipeId);
      else next.set(recipeId, updated);
      return next;
    });
  };

  const handleOpenAdd = () => {
    setEditingRecipe(null);
    setFormName('');
    setFormCategory(menuCategories[0] || 'Makanan Utama');
    setFormPrice('25000');
    setFormPrepMinutes('10');
    setFormBasePortions('10');
    setFormImage(undefined);
    setFormAvailable(true);
    setFormIngredients([]);
    setModalOpen(true);
  };

  const handleOpenEdit = (recipe: Recipe) => {
    setEditingRecipe(recipe);
    setFormName(recipe.name);
    setFormCategory(recipe.category);
    setFormPrice(String(recipe.price));
    setFormPrepMinutes(String(recipe.prepMinutes));
    setFormBasePortions(String(recipe.basePortions || 10));
    setFormImage(recipe.imageUrl);
    setFormAvailable(recipe.available !== false);
    setFormIngredients(recipe.ingredients.map((i) => ({ ...i })));
    setModalOpen(true);
  };

  const handleAddIngredientRow = () => {
    const first = stockItems[0];
    if (!first) return;
    setFormIngredients((prev) => [
      ...prev,
      { stockItemId: first.id, name: first.name, amount: 1, unit: first.unit },
    ]);
  };

  const handleSaveMenu = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager || !formName.trim()) return;
    const price = Math.max(0, parseInt(formPrice.replace(/\D/g, ''), 10) || 0);
    const prepMinutes = Math.max(1, parseInt(formPrepMinutes, 10) || 10);
    const basePortions = Math.max(1, parseInt(formBasePortions, 10) || 10);
    const cleanedIngredients = formIngredients.filter((ing) => ing.stockItemId && ing.amount > 0);
    if (editingRecipe) {
      onSaveRecipeQuick(
        {
          ...editingRecipe,
          name: formName.trim(),
          category: formCategory,
          price,
          prepMinutes,
          basePortions,
          imageUrl: formImage,
          available: formAvailable,
          ingredients: cleanedIngredients,
        },
        false
      );
    } else {
      const newRecipe: Recipe = {
        id: `rec-${Date.now()}`,
        name: formName.trim(),
        category: formCategory,
        basePortions,
        prepMinutes,
        price,
        available: formAvailable,
        imageUrl: formImage,
        ingredients: cleanedIngredients,
        steps: [
          {
            stepNumber: 1,
            instruction: 'Masak sesuai standar rasa dan sajikan hangat.',
            durationMinutes: prepMinutes,
          },
        ],
      };
      onSaveRecipeQuick(newRecipe, true);
    }
    setModalOpen(false);
  };

  const handleSubmitOrder = () => {
    if (cartItems.length === 0) return;
    if (paymentMethod === 'Tunai' && !totals.isPaidEnough) return;

    onCheckout({
      tableNumber: tableNumber.trim() || 'Takeaway',
      customerName: customerName.trim() || 'Tamu',
      notes: orderNotes.trim(),
      items: cartItems,
      discountAmount: totals.discount,
      paymentMethod,
      paidAmount: paymentMethod === 'Belum Bayar' ? 0 : totals.paid,
      changeAmount: paymentMethod === 'Tunai' ? totals.change : 0,
    });

    setCart(new Map());
    setOrderNotes('');
    setDiscountInput('0');
    setPaidInput('');
  };

  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight">
            Menu &amp; Kasir
          </h1>
          <p className="text-sm text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Pilih menu visual, hitung kembalian otomatis, langsung kirim ke KDS &amp; cetak struk.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onGoStock && (
            <button
              type="button"
              onClick={onGoStock}
              className={`min-h-[44px] px-4 rounded-2xl border text-sm font-bold inline-flex items-center gap-2 transition ${
                lowMenuStockCount > 0
                  ? 'bg-[#ffe8dc] dark:bg-[#3d2116] border-[#f9c2a6] dark:border-[#6e3e27] text-[#9a3412] dark:text-[#fed7aa]'
                  : 'y2k-card text-[#3b3054] dark:text-[#d5cdee] hover:bg-[#f2edff] dark:hover:bg-[#231b3d]'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>
                {lowMenuStockCount > 0
                  ? `${lowMenuStockCount} Menu Stok Tipis/Habis`
                  : 'Stok Dapur'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onGoRecipes}
            className="min-h-[44px] px-4 rounded-2xl y2k-card text-[#3b3054] dark:text-[#d5cdee] text-sm font-bold hover:bg-[#f2edff] dark:hover:bg-[#231b3d] transition"
          >
            Atur Resep &amp; HPP
          </button>
          {isManager && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm shadow-[#7c3aed]/25 hover:brightness-105 transition"
            >
              <Plus className="w-4 h-4" />
              Tambah Menu
            </button>
          )}
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Catalog Column */}
        <div className="xl:col-span-8 space-y-4">
          {/* Search + Category Filter */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8c7fb0] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari menu favorit..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] text-[#1f1735] dark:text-[#f5f2ff] text-sm"
              />
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[44px] px-3.5 rounded-2xl text-xs font-bold whitespace-nowrap border transition ${
                      active
                        ? 'bg-[#1f1735] dark:bg-[#f5f2ff] text-white dark:text-[#1f1735] border-transparent'
                        : 'bg-white/80 dark:bg-[#1a142d] border-[#e3dbf5] dark:border-[#342a54] text-[#4c3e6b] dark:text-[#c7bce0] hover:bg-[#f2edff] dark:hover:bg-[#231b3d]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Menu Cards Grid */}
          {filteredRecipes.length === 0 ? (
            <div className="y2k-card rounded-3xl p-10 text-center space-y-3">
              <UtensilsCrossed className="w-10 h-10 text-[#9c8fbe] mx-auto" />
              <p className="font-bold text-[#1f1735] dark:text-[#f5f2ff]">
                Belum ada menu yang cocok
              </p>
              <p className="text-sm text-[#6b5f87] dark:text-[#a89bc7]">
                Coba ganti filter kategori atau tambahkan menu baru.
              </p>
              {isManager && (
                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="min-h-[44px] px-5 rounded-2xl bg-[#5b2eff] text-white text-sm font-bold inline-flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Menu Pertama
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {filteredRecipes.map((recipe) => {
                const isAvailable = recipe.available !== false;
                const qtyInCart = cart.get(recipe.id) || 0;
                const sv = servabilityById.get(recipe.id);
                const isStockEmpty = Boolean(sv?.hasLinkedIngredients && sv.status === 'habis');
                const isStockLow = Boolean(sv?.hasLinkedIngredients && sv.status === 'menipis');
                return (
                  <article
                    key={recipe.id}
                    className={`y2k-card rounded-3xl overflow-hidden flex flex-col justify-between transition ${
                      !isAvailable ? 'opacity-65' : ''
                    } ${qtyInCart > 0 ? 'ring-2 ring-[#5b2eff] dark:ring-[#8b5cf6]' : ''}`}
                  >
                    <div>
                      <div className="relative aspect-[4/3] bg-[#f4f0ff] dark:bg-[#140f24] overflow-hidden">
                        {recipe.imageUrl ? (
                          <img
                            src={recipe.imageUrl}
                            alt={recipe.name}
                            className={`w-full h-full object-cover ${!isAvailable ? 'grayscale' : ''}`}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#9c8fbe]">
                            <UtensilsCrossed className="w-10 h-10" />
                          </div>
                        )}
                        {!isAvailable && (
                          <div className="absolute inset-0 bg-[#140d26]/55 flex items-center justify-center">
                            <span className="px-3 py-1 rounded-full bg-[#e11d48] text-white text-xs font-extrabold uppercase tracking-wider">
                              Habis (Sold Out)
                            </span>
                          </div>
                        )}
                        {isAvailable && sv?.hasLinkedIngredients && (
                          <span
                            className={`absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-xl text-[11px] font-extrabold tabular-nums shadow-sm ${
                              isStockEmpty
                                ? 'bg-[#e11d48] text-white'
                                : isStockLow
                                ? 'bg-[#f59e0b] text-white'
                                : 'bg-[#059669]/92 text-white'
                            }`}
                          >
                            {isStockEmpty
                              ? 'Bahan Habis!'
                              : `Sisa ~${sv.maxPortions} porsi`}
                          </span>
                        )}
                        {qtyInCart > 0 && isAvailable && (
                          <span className="absolute top-2.5 right-2.5 min-w-[28px] h-7 px-2 rounded-full bg-[#5b2eff] text-white text-xs font-extrabold flex items-center justify-center font-mono tabular-nums shadow">
                            {qtyInCart}
                          </span>
                        )}
                      </div>

                      <div className="p-4 space-y-1.5">
                        <p className="text-[11px] font-semibold text-[#6b5f87] dark:text-[#a89bc7]">
                          {recipe.category} · {recipe.prepMinutes} mnt
                        </p>
                        <h3 className="font-display text-base font-extrabold text-[#1f1735] dark:text-[#f5f2ff] leading-snug">
                          {recipe.name}
                        </h3>
                        <p className="font-mono font-bold text-[#5b2eff] dark:text-[#c4b5fd] tabular-nums">
                          {formatRupiah(recipe.price)}
                        </p>
                        {sv?.hasLinkedIngredients ? (
                          <p
                            className={`text-[11px] font-semibold leading-snug ${
                              isStockEmpty
                                ? 'text-[#be123c] dark:text-[#fda4af]'
                                : isStockLow
                                ? 'text-[#b45309] dark:text-[#fdba74]'
                                : 'text-[#059669] dark:text-[#6ee7b7]'
                            }`}
                          >
                            {isStockEmpty
                              ? `Kurang: ${sv.missingIngredients.slice(0, 2).join(', ')}`
                              : `Batas stok: ${sv.limitingIngredientName} (${sv.limitingStockRemaining} ${sv.limitingUnit})`}
                          </p>
                        ) : (
                          <p className="text-[11px] text-[#8c7fb0] dark:text-[#8679a8]">
                            Belum terhubung stok bahan
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-4 pb-4 space-y-2.5">
                      {isAvailable ? (
                        qtyInCart === 0 ? (
                          <button
                            type="button"
                            onClick={() => updateCartQty(recipe.id, 1)}
                            className="w-full min-h-[42px] rounded-2xl bg-[#eee4ff] dark:bg-[#2a1d4a] hover:bg-[#5b2eff] hover:text-white text-[#452291] dark:text-[#dfd0ff] font-bold text-sm inline-flex items-center justify-center gap-1.5 transition"
                          >
                            <Plus className="w-4 h-4" />
                            Tambah
                          </button>
                        ) : (
                          <div className="flex items-center justify-between rounded-2xl bg-[#f4f0ff] dark:bg-[#231b3d] p-1">
                            <button
                              type="button"
                              aria-label={`Kurangi ${recipe.name}`}
                              onClick={() => updateCartQty(recipe.id, -1)}
                              className="w-9 h-9 rounded-xl bg-white dark:bg-[#1a142d] text-[#1f1735] dark:text-white flex items-center justify-center border border-[#e3dbf5] dark:border-[#342a54]"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="font-mono font-extrabold text-sm tabular-nums text-[#1f1735] dark:text-[#f5f2ff]">
                              {qtyInCart}
                            </span>
                            <button
                              type="button"
                              aria-label={`Tambah ${recipe.name}`}
                              onClick={() => updateCartQty(recipe.id, 1)}
                              className="w-9 h-9 rounded-xl bg-[#5b2eff] text-white flex items-center justify-center"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="w-full min-h-[42px] rounded-2xl bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold text-xs cursor-not-allowed"
                        >
                          Lagi Habis
                        </button>
                      )}

                      {isManager && (
                        <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#eae5f5] dark:border-[#2b2246]">
                          <button
                            type="button"
                            onClick={() => {
                              onToggleAvailable(recipe.id);
                              if (isAvailable) {
                                setCart((prev) => {
                                  const next = new Map(prev);
                                  next.delete(recipe.id);
                                  return next;
                                });
                              }
                            }}
                            className={`text-[11px] font-bold px-2.5 py-1.5 rounded-xl transition ${
                              isAvailable
                                ? 'text-[#059669] dark:text-[#6ee7b7] hover:bg-[#ddf8ee] dark:hover:bg-[#0e352b]'
                                : 'text-[#be123c] dark:text-[#fda4af] hover:bg-[#ffe2ea] dark:hover:bg-[#401528]'
                            }`}
                          >
                            {isAvailable ? 'Set Habis' : 'Set Tersedia'}
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit menu ${recipe.name}`}
                              onClick={() => handleOpenEdit(recipe)}
                              className="p-1.5 rounded-lg text-[#4c3e6b] dark:text-[#c7bce0] hover:bg-[#f2edff] dark:hover:bg-[#231b3d]"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteId === recipe.id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteRecipe(recipe.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 rounded-lg bg-[#e11d48] text-white text-[11px] font-bold"
                              >
                                Hapus?
                              </button>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Hapus menu ${recipe.name}`}
                                onClick={() => setConfirmDeleteId(recipe.id)}
                                className="p-1.5 rounded-lg text-[#be123c] dark:text-[#fda4af] hover:bg-[#ffe2ea] dark:hover:bg-[#401528]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Recent Orders Quick Receipt */}
          {recentOrders.length > 0 && (
            <div className="y2k-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-extrabold text-[#1f1735] dark:text-[#f5f2ff] flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#5b2eff] dark:text-[#c4b5fd]" />
                  Struk Order Terakhir
                </h2>
                <span className="text-xs text-[#6b5f87] dark:text-[#a89bc7]">
                  Klik buat lihat / cetak ulang
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentOrders.slice(0, 6).map((ord) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => onViewReceipt(ord)}
                    className="min-h-[40px] px-3.5 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] bg-[#faf8ff] dark:bg-[#140f24] hover:border-[#5b2eff] text-xs font-bold text-[#1f1735] dark:text-[#f5f2ff] inline-flex items-center gap-2 transition"
                  >
                    <span className="font-mono text-[#5b2eff] dark:text-[#c4b5fd]">
                      {ord.orderCode}
                    </span>
                    <span>{ord.tableNumber}</span>
                    <span className="font-mono tabular-nums text-[#6b5f87] dark:text-[#a89bc7]">
                      {formatRupiah(ord.totalAmount)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Cart / Kasir Column */}
        <aside className="xl:col-span-4 xl:sticky xl:top-6 y2k-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#eae5f5] dark:border-[#2b2246] pb-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#5b2eff] dark:text-[#c4b5fd]" />
              <h2 className="font-display text-lg font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                Keranjang Kasir
              </h2>
            </div>
            {cartCount > 0 && (
              <button
                type="button"
                onClick={() => setCart(new Map())}
                className="text-xs font-bold text-[#be123c] dark:text-[#fda4af] hover:underline"
              >
                Kosongkan
              </button>
            )}
          </div>

          {cartItems.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#6b5f87] dark:text-[#a89bc7]">
              Tap menu di samping buat mulai bikin order.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {cartItems.map((item) => (
                <div
                  key={item.recipeId}
                  className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#f1ecfa] dark:border-[#261f3f]"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1f1735] dark:text-[#f5f2ff] truncate">
                      {item.name}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-[#6b5f87] dark:text-[#a89bc7]">
                      {item.quantity} × {formatRupiah(item.unitPrice)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Kurangi ${item.name} dari keranjang`}
                      onClick={() => updateCartQty(item.recipeId, -1)}
                      className="w-7 h-7 rounded-lg bg-[#f4f0ff] dark:bg-[#231b3d] text-[#1f1735] dark:text-white flex items-center justify-center"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono text-xs font-bold w-5 text-center tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Tambah ${item.name} ke keranjang`}
                      onClick={() => updateCartQty(item.recipeId, 1)}
                      className="w-7 h-7 rounded-lg bg-[#5b2eff] text-white flex items-center justify-center"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Table & Customer */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="pos-table" className="block text-[11px] font-bold text-[#5e527a] dark:text-[#b9afd4] mb-1">
                Meja / Tipe
              </label>
              <input
                id="pos-table"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                placeholder="Meja 01 / Bungkus"
                className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-xs font-semibold"
              />
            </div>
            <div>
              <label htmlFor="pos-customer" className="block text-[11px] font-bold text-[#5e527a] dark:text-[#b9afd4] mb-1">
                Nama Tamu
              </label>
              <input
                id="pos-customer"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Andi"
                className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-xs font-semibold"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pos-notes" className="block text-[11px] font-bold text-[#5e527a] dark:text-[#b9afd4] mb-1">
              Catatan Dapur (Opsional)
            </label>
            <input
              id="pos-notes"
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder="Misal: sambal dipisah, kurang manis..."
              className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-xs"
            />
          </div>

          {/* Payment & Change */}
          <div className="space-y-2.5 pt-2 border-t border-[#eae5f5] dark:border-[#2b2246]">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="pos-discount" className="block text-[11px] font-bold text-[#5e527a] dark:text-[#b9afd4] mb-1">
                  Diskon (Rp)
                </label>
                <input
                  id="pos-discount"
                  type="number"
                  min={0}
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="pos-method" className="block text-[11px] font-bold text-[#5e527a] dark:text-[#b9afd4] mb-1">
                  Metode Bayar
                </label>
                <select
                  id="pos-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full min-h-[40px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-2.5 text-xs font-bold"
                >
                  <option value="Tunai">Tunai</option>
                  <option value="QRIS">QRIS</option>
                  <option value="Transfer">Transfer</option>
                  <option value="Belum Bayar">Belum Bayar</option>
                </select>
              </div>
            </div>

            {paymentMethod === 'Tunai' && cartItems.length > 0 && (
              <div className="space-y-2">
                <label htmlFor="pos-paid" className="block text-[11px] font-bold text-[#5e527a] dark:text-[#b9afd4]">
                  Uang Diterima (Rp)
                </label>
                <input
                  id="pos-paid"
                  type="number"
                  min={0}
                  value={paidInput}
                  onChange={(e) => setPaidInput(e.target.value)}
                  placeholder={String(totalAfterDiscount)}
                  className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm font-mono font-bold tabular-nums"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaidInput(String(totalAfterDiscount))}
                    className="px-2.5 py-1 rounded-lg bg-[#f4f0ff] dark:bg-[#231b3d] text-[11px] font-bold text-[#5b2eff] dark:text-[#c4b5fd]"
                  >
                    Uang Pas
                  </button>
                  {[50000, 100000, 150000, 200000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setPaidInput(String(amt))}
                      className="px-2.5 py-1 rounded-lg bg-[#f4f0ff] dark:bg-[#231b3d] text-[11px] font-mono font-bold text-[#4c3e6b] dark:text-[#c7bce0]"
                    >
                      {amt / 1000}rb
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-[#faf8ff] dark:bg-[#140f24] border border-[#eae5f5] dark:border-[#2b2246] p-3.5 space-y-1.5 text-sm">
              <div className="flex justify-between text-[#5e527a] dark:text-[#b9afd4]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatRupiah(totals.subtotal)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#be123c] dark:text-[#fda4af]">
                  <span>Diskon</span>
                  <span className="font-mono tabular-nums">-{formatRupiah(totals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-extrabold text-[#1f1735] dark:text-[#f5f2ff] pt-1 border-t border-[#e3dbf5] dark:border-[#342a54]">
                <span>Total</span>
                <span className="font-mono tabular-nums text-[#5b2eff] dark:text-[#c4b5fd]">
                  {formatRupiah(totals.total)}
                </span>
              </div>
              {paymentMethod === 'Tunai' && cartItems.length > 0 && (
                <div className="flex justify-between text-sm font-bold pt-1">
                  <span className={totals.isPaidEnough ? 'text-[#059669] dark:text-[#6ee7b7]' : 'text-[#be123c] dark:text-[#fda4af]'}>
                    {totals.isPaidEnough ? 'Kembalian' : 'Kurang Bayar'}
                  </span>
                  <span
                    className={`font-mono tabular-nums ${
                      totals.isPaidEnough ? 'text-[#059669] dark:text-[#6ee7b7]' : 'text-[#be123c] dark:text-[#fda4af]'
                    }`}
                  >
                    {formatRupiah(totals.isPaidEnough ? totals.change : totals.shortage)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {cartShortageWarnings.length > 0 && (
            <div className="rounded-2xl border border-[#f8b9cb] dark:border-[#78294c] bg-[#ffe2ea]/85 dark:bg-[#401528]/85 p-3 text-xs font-bold text-[#9f1239] dark:text-[#fecdd8] space-y-1">
              <p className="inline-flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Stok dapur mungkin tidak cukup:
              </p>
              {cartShortageWarnings.map((w, idx) => (
                <p key={idx} className="font-medium pl-5">
                  • {w}
                </p>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={cartItems.length === 0 || (paymentMethod === 'Tunai' && !totals.isPaidEnough)}
            onClick={handleSubmitOrder}
            className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-md shadow-[#7c3aed]/25 transition disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Flame className="w-5 h-5" />
            Kirim ke Dapur &amp; Buat Struk
          </button>
        </aside>
      </div>

      {/* Add/Edit Menu Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingRecipe ? 'Edit Menu' : 'Tambah Menu Baru'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#140d26]/60 backdrop-blur-sm p-4"
        >
          <form
            onSubmit={handleSaveMenu}
            className="w-full max-w-lg bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                {editingRecipe ? 'Edit Menu' : 'Tambah Menu Baru'}
              </h2>
              <button
                type="button"
                aria-label="Tutup form menu"
                onClick={() => setModalOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ImagePickerField
              label="Foto Menu (Upload / Kamera HP)"
              value={formImage}
              onChange={setFormImage}
              maxDimension={640}
            />

            <div>
              <label htmlFor="menu-form-name" className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                Nama Menu
              </label>
              <input
                id="menu-form-name"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Contoh: Mie Goreng Spesial"
                className="w-full min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="menu-form-cat" className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                  Kategori
                </label>
                <select
                  id="menu-form-cat"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                >
                  {menuCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="menu-form-price" className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                  Harga Jual (Rp)
                </label>
                <input
                  id="menu-form-price"
                  type="number"
                  min={0}
                  required
                  value={formPrice}
                  onChange={(e) => setFormPrice(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="menu-form-prep" className="block text-xs font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1">
                  Waktu Masak (mnt)
                </label>
                <input
                  id="menu-form-prep"
                  type="number"
                  min={1}
                  required
                  value={formPrepMinutes}
                  onChange={(e) => setFormPrepMinutes(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            {/* Live Stock / Ingredient Linkage */}
            <div className="rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] bg-[#faf8ff] dark:bg-[#140f24] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[#1f1735] dark:text-[#f5f2ff] inline-flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-[#5b2eff] dark:text-[#c4b5fd]" />
                    Hubungkan ke Stok Dapur (Sisa Porsi Otomatis)
                  </p>
                  <p className="text-[11px] text-[#6b5f87] dark:text-[#a89bc7]">
                    Takaran bahan dihitung untuk <strong>{formBasePortions || 1} porsi</strong> resep.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="menu-base-portions" className="text-[11px] font-bold text-[#5e527a] dark:text-[#b9afd4]">
                    Base
                  </label>
                  <input
                    id="menu-base-portions"
                    type="number"
                    min={1}
                    value={formBasePortions}
                    onChange={(e) => setFormBasePortions(e.target.value)}
                    className="w-16 min-h-[34px] rounded-lg border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] text-xs font-mono px-2"
                  />
                  <button
                    type="button"
                    disabled={stockItems.length === 0}
                    onClick={handleAddIngredientRow}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Bahan
                  </button>
                </div>
              </div>

              {formIngredients.length === 0 ? (
                <p className="text-xs text-[#6b5f87] dark:text-[#a89bc7]">
                  Belum ada bahan tertaut. Klik <strong>+ Bahan</strong> agar sisa porsi dihitung otomatis dari Stok Dapur.
                </p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {formIngredients.map((ing, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                      <select
                        aria-label={`Bahan stok ${idx + 1}`}
                        value={ing.stockItemId}
                        onChange={(e) => {
                          const found = stockItems.find((s) => s.id === e.target.value);
                          setFormIngredients((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    stockItemId: e.target.value,
                                    name: found?.name || row.name,
                                    unit: found?.unit || row.unit,
                                  }
                                : row
                            )
                          );
                        }}
                        className="col-span-5 min-h-[36px] rounded-lg border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] px-2 text-xs"
                      >
                        {stockItems.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.quantity} {s.unit})
                          </option>
                        ))}
                      </select>
                      <input
                        aria-label={`Takaran bahan ${idx + 1}`}
                        type="number"
                        step="0.01"
                        min="0"
                        value={ing.amount}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setFormIngredients((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, amount: Number.isFinite(val) ? val : 0 } : row
                            )
                          );
                        }}
                        className="col-span-3 min-h-[36px] rounded-lg border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] px-2 text-xs font-mono"
                      />
                      <select
                        aria-label={`Satuan bahan ${idx + 1}`}
                        value={ing.unit}
                        onChange={(e) => {
                          const unit = e.target.value as StockUnit;
                          setFormIngredients((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, unit } : row))
                          );
                        }}
                        className="col-span-3 min-h-[36px] rounded-lg border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] px-1.5 text-xs"
                      >
                        {(['Kg', 'Gram', 'Liter', 'Ml', 'Pcs', 'Ikat', 'Pack'] as const).map(
                          (u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          )
                        )}
                      </select>
                      <button
                        type="button"
                        aria-label={`Hapus bahan ${idx + 1}`}
                        onClick={() =>
                          setFormIngredients((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="col-span-1 min-h-[36px] rounded-lg text-[#be123c] hover:bg-[#ffe2ea] dark:hover:bg-[#401528] flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <label className="flex items-center gap-2.5 text-sm font-semibold text-[#1f1735] dark:text-[#f5f2ff] cursor-pointer">
              <input
                type="checkbox"
                checked={formAvailable}
                onChange={(e) => setFormAvailable(e.target.checked)}
                className="w-4 h-4 accent-[#5b2eff]"
              />
              <span>Menu tersedia (bisa dipesan sekarang)</span>
            </label>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex-1 min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] text-[#3b3054] dark:text-[#d5cdee] font-bold text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold text-sm inline-flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                Simpan Menu
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
