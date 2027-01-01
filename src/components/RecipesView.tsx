import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  Minus,
  Pencil,
  Plus,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import type {
  Recipe,
  RecipeCategory,
  RecipeIngredient,
  RecipeStep,
  StaffProfile,
  StockItem,
} from '../types/kitchen';
import {
  calculateRecipeHpp,
  calculateRecipeIngredients,
  formatRupiah,
} from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';
import { ImagePickerField } from './ImagePickerField';

interface RecipesViewProps {
  user: StaffProfile;
  recipes: Recipe[];
  stockItems: StockItem[];
  menuCategories?: string[];
  onAddRecipe: (recipe: Recipe) => void;
  onUpdateRecipe: (recipe: Recipe) => void;
  onDeleteRecipe: (id: string) => void;
  onOpenUnitShopping?: (initialTab?: 'converter' | 'shopping') => void;
}

const DEFAULT_CATEGORIES: RecipeCategory[] = ['Makanan Utama', 'Appetizer', 'Dessert', 'Minuman'];

export const RecipesView: React.FC<RecipesViewProps> = ({
  user,
  recipes,
  stockItems,
  menuCategories = DEFAULT_CATEGORIES,
  onAddRecipe,
  onUpdateRecipe,
  onDeleteRecipe,
  onOpenUnitShopping,
}) => {
  const categoryOptions = useMemo(
    () => Array.from(new Set([...menuCategories, ...recipes.map((r) => r.category)])),
    [menuCategories, recipes]
  );
  const [category, setCategory] = useState<'Semua' | RecipeCategory>('Semua');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [portions, setPortions] = useState<number>(10);
  const [cookingMode, setCookingMode] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Recipe editor fields
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<RecipeCategory>(menuCategories[0] || 'Makanan Utama');
  const [formBasePortions, setFormBasePortions] = useState('10');
  const [formPrepMinutes, setFormPrepMinutes] = useState('15');
  const [formPrice, setFormPrice] = useState('35000');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formAvailable, setFormAvailable] = useState(true);
  const [formIngredients, setFormIngredients] = useState<RecipeIngredient[]>([]);
  const [formSteps, setFormSteps] = useState<RecipeStep[]>([]);

  const canManage = canManageKitchen(user.role);

  const selected = useMemo(
    () => (selectedId ? recipes.find((r) => r.id === selectedId) || null : null),
    [recipes, selectedId]
  );

  useEffect(() => {
    if (!cookingMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCookingMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cookingMode]);

  useEffect(() => {
    if (!showEditor) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowEditor(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showEditor]);

  // Request screen wake lock while in Cooking Mode on kitchen tablet
  useEffect(() => {
    if (!cookingMode) return;
    let wakeLock: { release: () => Promise<void> } | null = null;
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      nav.wakeLock
        .request('screen')
        .then((lock) => {
          wakeLock = lock;
        })
        .catch(() => {});
    }
    return () => {
      wakeLock?.release().catch(() => {});
    };
  }, [cookingMode]);

  const filtered =
    category === 'Semua' ? recipes : recipes.filter((r) => r.category === category);

  const openCreateModal = () => {
    const firstStock = stockItems[0];
    setEditingId(null);
    setFormName('');
    setFormCategory(menuCategories[0] || 'Makanan Utama');
    setFormBasePortions('10');
    setFormPrepMinutes('15');
    setFormPrice('35000');
    setFormImageUrl('');
    setFormAvailable(true);
    setFormIngredients(
      firstStock
        ? [
            {
              stockItemId: firstStock.id,
              name: firstStock.name,
              amount: 1,
              unit: firstStock.unit,
            },
          ]
        : []
    );
    setFormSteps([{ stepNumber: 1, instruction: '', durationMinutes: 5 }]);
    setShowEditor(true);
  };

  const openEditModal = (recipe: Recipe) => {
    setEditingId(recipe.id);
    setFormName(recipe.name);
    setFormCategory(recipe.category);
    setFormBasePortions(String(recipe.basePortions));
    setFormPrepMinutes(String(recipe.prepMinutes));
    setFormPrice(String(recipe.price));
    setFormImageUrl(recipe.imageUrl || '');
    setFormAvailable(recipe.available !== false);
    setFormIngredients(recipe.ingredients.map((i) => ({ ...i })));
    setFormSteps(recipe.steps.map((s) => ({ ...s })));
    setShowEditor(true);
  };

  const handleSaveRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = formName.trim();
    if (!cleanedName) return;

    const validIngredients = formIngredients.filter((i) => i.stockItemId && i.amount > 0);
    const validSteps = formSteps
      .filter((s) => s.instruction.trim())
      .map((s, idx) => ({
        stepNumber: idx + 1,
        instruction: s.instruction.trim(),
        tip: s.tip?.trim() || undefined,
        durationMinutes:
          s.durationMinutes && s.durationMinutes > 0 ? Math.round(s.durationMinutes) : undefined,
      }));

    const payload: Recipe = {
      id: editingId || `rec-${Date.now()}`,
      name: cleanedName,
      category: formCategory,
      basePortions: Math.max(1, parseInt(formBasePortions, 10) || 1),
      prepMinutes: Math.max(1, parseInt(formPrepMinutes, 10) || 10),
      price: Math.max(0, parseInt(formPrice, 10) || 0),
      available: formAvailable,
      imageUrl: formImageUrl.trim() || undefined,
      ingredients: validIngredients,
      steps:
        validSteps.length > 0
          ? validSteps
          : [{ stepNumber: 1, instruction: `Siapkan dan sajikan ${cleanedName} sesuai standar dapur.` }],
    };

    if (editingId) {
      onUpdateRecipe(payload);
    } else {
      onAddRecipe(payload);
      setSelectedId(payload.id);
      setPortions(payload.basePortions);
    }
    setShowEditor(false);
  };

  const addIngredientRow = () => {
    const fallback = stockItems[0];
    if (!fallback) return;
    setFormIngredients((prev) => [
      ...prev,
      {
        stockItemId: fallback.id,
        name: fallback.name,
        amount: 0.5,
        unit: fallback.unit,
      },
    ]);
  };

  const updateIngredientRow = (index: number, nextStockId: string, nextAmount?: number) => {
    setFormIngredients((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        if (nextAmount !== undefined) {
          return { ...row, amount: Math.max(0, nextAmount) };
        }
        const matched = stockItems.find((s) => s.id === nextStockId);
        return matched
          ? { stockItemId: matched.id, name: matched.name, amount: row.amount, unit: matched.unit }
          : row;
      })
    );
  };

  const addStepRow = () => {
    setFormSteps((prev) => [
      ...prev,
      { stepNumber: prev.length + 1, instruction: '', durationMinutes: 5 },
    ]);
  };

  const hppHealthMeta = (health: 'sehat' | 'waspada' | 'tipis') => {
    if (health === 'sehat') {
      return {
        label: 'Margin Sehat',
        badge:
          'bg-[#ddf8ee] dark:bg-[#0e352b] text-[#047857] dark:text-[#6ee7b7] border border-[#a9e8cf] dark:border-[#1f6b56]',
      };
    }
    if (health === 'waspada') {
      return {
        label: 'Waspada (35-45%)',
        badge:
          'bg-[#ffe8dc] dark:bg-[#3d2116] text-[#c2410c] dark:text-[#fdba74] border border-[#f9c6aa] dark:border-[#703d27]',
      };
    }
    return {
      label: 'Margin Tipis (>45%)',
      badge:
        'bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] border border-[#f9b6cb] dark:border-[#732f4f]',
    };
  };

  const editorModal = showEditor ? (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) setShowEditor(false);
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
            {editingId ? 'Edit Resep & SOP' : 'Tambah Resep Baru'}
          </h2>
          <button
            type="button"
            aria-label="Tutup"
            onClick={() => setShowEditor(false)}
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSaveRecipe} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="rec-name"
                className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
              >
                Nama Menu
              </label>
              <input
                id="rec-name"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Contoh: Mie Goreng Tek-Tek Spesial"
                className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
              />
            </div>

            <div>
              <label
                htmlFor="rec-cat"
                className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
              >
                Kategori
              </label>
              <select
                id="rec-cat"
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as RecipeCategory)}
                className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
              >
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rec-price"
                className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
              >
                Harga Jual / Porsi (Rp)
              </label>
              <input
                id="rec-price"
                type="number"
                min="0"
                step="500"
                value={formPrice}
                onChange={(e) => setFormPrice(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
              />
            </div>

            <div>
              <label
                htmlFor="rec-base"
                className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
              >
                Porsi Dasar Batch
              </label>
              <input
                id="rec-base"
                type="number"
                min="1"
                value={formBasePortions}
                onChange={(e) => setFormBasePortions(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
              />
            </div>

            <div>
              <label
                htmlFor="rec-prep"
                className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
              >
                Estimasi Masak (Menit)
              </label>
              <input
                id="rec-prep"
                type="number"
                min="1"
                value={formPrepMinutes}
                onChange={(e) => setFormPrepMinutes(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
              />
            </div>

            <div className="sm:col-span-2 space-y-3">
              <ImagePickerField
                label="Foto Menu (Upload Galeri / Kamera HP)"
                value={formImageUrl || undefined}
                onChange={(url) => setFormImageUrl(url || '')}
              />
              <label className="flex items-center gap-2 text-sm font-semibold text-[#1f1735] dark:text-[#f5f2ff] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formAvailable}
                  onChange={(e) => setFormAvailable(e.target.checked)}
                  className="w-4 h-4 accent-[#5b2eff]"
                />
                <span>Menu tersedia (tampil aktif di Menu &amp; Kasir)</span>
              </label>
            </div>
          </div>

          {/* Dynamic Ingredients */}
          <div className="space-y-3 pt-2 border-t border-[#efe9fb] dark:border-[#2a2146]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                Komposisi Bahan (per {Math.max(1, parseInt(formBasePortions, 10) || 1)} porsi)
              </h3>
              <button
                type="button"
                onClick={addIngredientRow}
                disabled={stockItems.length === 0}
                className="min-h-[38px] px-3 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
                Tambah Bahan
              </button>
            </div>
            {formIngredients.length === 0 ? (
              <p className="text-xs text-[#6b5f87] dark:text-[#9f93be]">
                Belum ada bahan dipilih. Tambahkan bahan dari stok agar HPP terhitung otomatis.
              </p>
            ) : (
              <div className="space-y-2">
                {formIngredients.map((ing, idx) => (
                  <div key={`${ing.stockItemId}-${idx}`} className="flex items-center gap-2">
                    <select
                      aria-label={`Bahan ke-${idx + 1}`}
                      value={ing.stockItemId}
                      onChange={(e) => updateIngredientRow(idx, e.target.value)}
                      className="flex-1 min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                    >
                      {stockItems.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name} ({st.unit} · {formatRupiah(st.unitCost)})
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label={`Takaran bahan ke-${idx + 1}`}
                      type="number"
                      step="0.01"
                      min="0"
                      value={ing.amount}
                      onChange={(e) =>
                        updateIngredientRow(idx, ing.stockItemId, parseFloat(e.target.value) || 0)
                      }
                      className="w-24 min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-2.5 text-sm font-mono tabular-nums"
                    />
                    <span className="text-xs font-bold text-[#6b5f87] dark:text-[#9f93be] w-12 truncate">
                      {ing.unit}
                    </span>
                    <button
                      type="button"
                      aria-label="Hapus bahan"
                      onClick={() =>
                        setFormIngredients((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="w-10 h-10 rounded-xl hover:bg-[#ffe2ea] dark:hover:bg-[#3a162a] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Dynamic Steps */}
          <div className="space-y-3 pt-2 border-t border-[#efe9fb] dark:border-[#2a2146]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                Langkah Masak (SOP)
              </h3>
              <button
                type="button"
                onClick={addStepRow}
                className="min-h-[38px] px-3 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Tambah Step
              </button>
            </div>
            <div className="space-y-2.5">
              {formSteps.map((st, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#e5def5] dark:border-[#2f254f] bg-[#f8f5ff] dark:bg-[#140f24] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#6d28d9] dark:text-[#c4b5fd]">
                      Step {idx + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label={`Durasi step ${idx + 1}`}
                        type="number"
                        min="0"
                        placeholder="mnt"
                        value={st.durationMinutes ?? ''}
                        onChange={(e) =>
                          setFormSteps((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    durationMinutes: e.target.value
                                      ? parseInt(e.target.value, 10)
                                      : undefined,
                                  }
                                : row
                            )
                          )
                        }
                        className="w-20 min-h-[36px] rounded-lg border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] text-[#1f1735] dark:text-[#f5f2ff] px-2 text-xs font-mono"
                      />
                      <span className="text-xs text-[#6b5f87] dark:text-[#9f93be]">mnt</span>
                      {formSteps.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Hapus step ${idx + 1}`}
                          onClick={() => setFormSteps((prev) => prev.filter((_, i) => i !== idx))}
                          className="w-8 h-8 rounded-lg hover:bg-[#ffe2ea] dark:hover:bg-[#3a162a] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    required
                    value={st.instruction}
                    onChange={(e) =>
                      setFormSteps((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, instruction: e.target.value } : row
                        )
                      )
                    }
                    placeholder="Instruksi memasak..."
                    className="w-full min-h-[42px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
                  />
                  <input
                    value={st.tip || ''}
                    onChange={(e) =>
                      setFormSteps((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, tip: e.target.value } : row))
                      )
                    }
                    placeholder="Pro Tip Chef (opsional)"
                    className="w-full min-h-[38px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#1a142d] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="flex-1 min-h-[50px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[50px] rounded-xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold"
            >
              {editingId ? 'Simpan Perubahan' : 'Simpan Resep'}
            </button>
          </div>
        </form>
      </div>
    </div>
  ) : null;

  if (selected && cookingMode && selected.steps.length > 0) {
    const safeIdx = Math.min(stepIdx, selected.steps.length - 1);
    const step = selected.steps[safeIdx];
    return (
      <div className="fixed inset-0 z-50 bg-gradient-to-br from-[#140e24] via-[#21163c] to-[#122638] text-white flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm sm:text-base text-[#c4b5fd] font-bold">
              Mode Masak · {selected.name} ({portions} porsi)
            </p>
            <p className="font-display text-xl font-bold tabular-nums mt-0.5">
              Step {safeIdx + 1} dari {selected.steps.length}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCookingMode(false)}
            className="min-h-[50px] px-5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-bold text-sm sm:text-base transition"
          >
            Keluar Mode Masak
          </button>
        </div>

        <div className="my-auto max-w-4xl mx-auto text-center space-y-6">
          <p className="font-display text-3xl sm:text-5xl font-extrabold leading-tight [text-wrap:balance]">
            {step.instruction}
          </p>
          {step.tip && (
            <p className="text-lg sm:text-xl text-[#fde68a] font-semibold">
              Pro Tip Chef: {step.tip}
            </p>
          )}
          {step.durationMinutes && (
            <p className="text-lg sm:text-xl text-[#6ee7b7] font-mono tabular-nums">
              Estimasi waktu: {step.durationMinutes} menit
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 max-w-4xl w-full mx-auto">
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="flex-1 min-h-[64px] rounded-2xl bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white font-display font-extrabold text-lg sm:text-xl inline-flex items-center justify-center gap-2 transition"
          >
            <ChevronLeft className="w-6 h-6" />
            Sebelumnya
          </button>
          <button
            type="button"
            onClick={() => {
              if (safeIdx < selected.steps.length - 1) {
                setStepIdx((i) => i + 1);
              } else {
                setCookingMode(false);
              }
            }}
            className="flex-1 min-h-[64px] rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:brightness-105 text-white font-display font-extrabold text-lg sm:text-xl inline-flex items-center justify-center gap-2 transition"
          >
            {safeIdx < selected.steps.length - 1 ? 'Step Lanjut' : 'Beres Masak!'}
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>
      </div>
    );
  }

  if (selected) {
    const scaled = calculateRecipeIngredients(selected, portions);
    const hpp = calculateRecipeHpp(selected, stockItems);
    const healthMeta = hppHealthMeta(hpp.health);
    const isConfirmingDelete = confirmDeleteId === selected.id;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              setConfirmDeleteId(null);
            }}
            className="min-h-[46px] px-4 rounded-2xl bg-white/90 dark:bg-[#221b38] border border-[#e3dbf5] dark:border-[#342a54] hover:border-[#7c3aed]/50 font-bold text-sm sm:text-base text-[#1f1735] dark:text-[#f5f2ff] inline-flex items-center gap-2 transition"
          >
            <ArrowLeft className="w-5 h-5" />
            Balik ke List Resep
          </button>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openEditModal(selected)}
                className="min-h-[44px] px-4 rounded-2xl bg-[#eee4ff] dark:bg-[#2b1d4a] border border-[#d6c2fc] dark:border-[#4b3582] text-[#4c1d95] dark:text-[#e9d5ff] font-bold text-sm inline-flex items-center gap-2"
              >
                <Pencil className="w-4 h-4" />
                Edit Resep
              </button>
              {isConfirmingDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteRecipe(selected.id);
                      setConfirmDeleteId(null);
                      setSelectedId(null);
                    }}
                    className="min-h-[44px] px-4 rounded-2xl bg-[#be123c] hover:bg-[#9f1239] text-white font-bold text-sm"
                  >
                    Yakin Hapus?
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="min-h-[44px] px-3 rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] text-sm font-bold text-[#473b66] dark:text-[#c9bfe2]"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selected.id)}
                  className="min-h-[44px] px-4 rounded-2xl bg-[#ffe2ea] dark:bg-[#401528] border border-[#f9b6cb] dark:border-[#732f4f] text-[#be123c] dark:text-[#fda4af] font-bold text-sm inline-flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Hapus
                </button>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-[#dfd2fa] dark:border-[#3c2d63] bg-gradient-to-br from-[#eee4ff] to-[#dcc8ff] dark:from-[#2b1d4a] dark:to-[#392663] min-h-[260px]">
            {selected.imageUrl ? (
              <img
                src={selected.imageUrl}
                alt={selected.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-[#6d28d9] dark:text-[#ddd6fe]">
                <Utensils className="w-16 h-16" />
                <p className="mt-3 font-display text-lg font-bold">{selected.name}</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 y2k-card p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div>
              <p className="text-sm font-bold text-[#6d28d9] dark:text-[#c4b5fd]">
                {selected.category} · {selected.prepMinutes} menit · {formatRupiah(selected.price)}
                /porsi
              </p>
              <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                {selected.name}
              </h1>
            </div>

            {/* Kalkulator Resep Otomatis */}
            <div className="rounded-2xl bg-gradient-to-br from-[#eee4ff] to-[#e2d4ff] dark:from-[#2b1d4a] dark:to-[#392663] border border-[#d6c2fc] dark:border-[#4b3582] p-5">
              <p className="font-display text-base font-bold text-[#4c1d95] dark:text-[#f3e8ff]">
                Kalkulator Porsi Auto (Dasar: {selected.basePortions} porsi)
              </p>
              <p className="text-sm text-[#5b21b6] dark:text-[#ddd6fe] mt-0.5">
                Tinggal geser porsi yang mau dimasak, takaran bahan auto ngikut:
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  aria-label="Kurangi porsi"
                  onClick={() => setPortions((p) => Math.max(1, p - 5))}
                  className="w-12 h-12 rounded-xl bg-white dark:bg-[#1a142d] border border-[#cfc0f5] dark:border-[#533c8c] text-[#4c1d95] dark:text-[#f3e8ff] flex items-center justify-center"
                >
                  <Minus className="w-5 h-5" />
                </button>
                <input
                  type="number"
                  aria-label="Target jumlah porsi"
                  min="1"
                  value={portions}
                  onChange={(e) => setPortions(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-24 min-h-[48px] rounded-xl border border-[#cfc0f5] dark:border-[#533c8c] bg-white dark:bg-[#140f24] text-center text-2xl font-extrabold font-mono text-[#4c1d95] dark:text-[#f3e8ff] tabular-nums"
                />
                <button
                  type="button"
                  aria-label="Tambah porsi"
                  onClick={() => setPortions((p) => p + 5)}
                  className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#5b2eff] to-[#7c3aed] text-white flex items-center justify-center"
                >
                  <Plus className="w-5 h-5" />
                </button>
                {[10, 25, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPortions(preset)}
                    className={`min-h-[44px] px-3.5 rounded-xl font-bold text-sm border transition ${
                      portions === preset
                        ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white border-transparent'
                        : 'bg-white dark:bg-[#1a142d] text-[#4c1d95] dark:text-[#ddd6fe] border-[#cfc0f5] dark:border-[#533c8c]'
                    }`}
                  >
                    {preset} porsi
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setStepIdx(0);
                setCookingMode(true);
              }}
              className="w-full min-h-[56px] rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-display font-extrabold text-base sm:text-lg inline-flex items-center justify-center gap-2 transition shadow-md shadow-[#7c3aed]/25"
            >
              <ChefHat className="w-6 h-6" />
              Gas Mode Masak (Layar Gede)
            </button>
          </div>
        </div>

        {/* Kalkulator HPP & Margin Keuntungan */}
        <section className="y2k-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] flex items-center gap-2">
                <Calculator className="w-5 h-5 text-[#7c3aed] dark:text-[#c4b5fd]" />
                Kalkulator HPP & Margin Keuntungan
              </h2>
              <p className="text-sm text-[#5e527a] dark:text-[#b9afd4] mt-0.5">
                Dihitung live dari harga bahan di modul Stok (batch {selected.basePortions} porsi)
              </p>
            </div>
            <span className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold ${healthMeta.badge}`}>
              {healthMeta.label}
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[#f7f4ff] dark:bg-[#140f24] border border-[#e3dbf5] dark:border-[#342a54] p-4">
              <p className="text-xs font-bold text-[#6b5f87] dark:text-[#9f93be]">HPP / Porsi</p>
              <p className="mt-1 font-display text-2xl font-extrabold font-mono text-[#1f1735] dark:text-[#f5f2ff] tabular-nums">
                {formatRupiah(hpp.hppPerPortion)}
              </p>
              <p className="text-xs text-[#6b5f87] dark:text-[#9f93be] tabular-nums mt-0.5">
                Batch: {formatRupiah(hpp.totalBatchCost)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#f7f4ff] dark:bg-[#140f24] border border-[#e3dbf5] dark:border-[#342a54] p-4">
              <p className="text-xs font-bold text-[#6b5f87] dark:text-[#9f93be]">Harga Jual</p>
              <p className="mt-1 font-display text-2xl font-extrabold font-mono text-[#5b2eff] dark:text-[#c4b5fd] tabular-nums">
                {formatRupiah(hpp.sellingPrice)}
              </p>
              <p className="text-xs text-[#6b5f87] dark:text-[#9f93be] mt-0.5">per porsi</p>
            </div>
            <div className="rounded-2xl bg-[#ddf8ee]/70 dark:bg-[#0e352b]/70 border border-[#a9e8cf] dark:border-[#1f6b56] p-4">
              <p className="text-xs font-bold text-[#065f46] dark:text-[#a7f3d0]">Laba Kotor</p>
              <p className="mt-1 font-display text-2xl font-extrabold font-mono text-[#047857] dark:text-[#6ee7b7] tabular-nums">
                {formatRupiah(hpp.grossProfitPerPortion)}
              </p>
              <p className="text-xs font-bold text-[#065f46] dark:text-[#a7f3d0] tabular-nums mt-0.5">
                Margin {hpp.marginPct}%
              </p>
            </div>
            <div className="rounded-2xl bg-[#ffe8dc]/70 dark:bg-[#3d2116]/70 border border-[#f9c6aa] dark:border-[#703d27] p-4">
              <p className="text-xs font-bold text-[#9a3412] dark:text-[#fed7aa]">Food Cost %</p>
              <p className="mt-1 font-display text-2xl font-extrabold font-mono text-[#c2410c] dark:text-[#fdba74] tabular-nums">
                {hpp.foodCostPct}%
              </p>
              <p className="text-xs text-[#9a3412] dark:text-[#fed7aa] mt-0.5">Ideal ≤ 35%</p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-[#6b5f87] dark:text-[#9f93be]">
              Rekomendasi Harga Jual Sesuai Target Food Cost
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[30, 35, 40].map((target) => {
                const recPrice = hpp.recommendedPriceAt(target);
                return (
                  <div
                    key={target}
                    className="rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] bg-white dark:bg-[#140f24] px-4 py-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#6b5f87] dark:text-[#9f93be]">
                        Target FC {target}%
                      </p>
                      <p className="font-mono font-extrabold text-base text-[#1f1735] dark:text-[#f5f2ff] tabular-nums">
                        {formatRupiah(recPrice)}
                      </p>
                    </div>
                    {canManage && recPrice > 0 && recPrice !== selected.price && (
                      <button
                        type="button"
                        onClick={() => onUpdateRecipe({ ...selected, price: recPrice })}
                        className="min-h-[34px] px-3 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] text-xs font-bold hover:brightness-95 transition"
                      >
                        Pakai
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[480px]">
              <thead>
                <tr className="border-b border-[#ebe4fa] dark:border-[#2e254c] text-xs uppercase tracking-wide text-[#6b5f87] dark:text-[#9f93be]">
                  <th className="py-2.5 pr-4 font-bold">Bahan</th>
                  <th className="py-2.5 px-3 font-bold text-right">Takaran Batch</th>
                  <th className="py-2.5 px-3 font-bold text-right">Harga/Unit</th>
                  <th className="py-2.5 pl-3 font-bold text-right">Biaya</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2ecff] dark:divide-[#261f40] text-sm">
                {hpp.items.map((row) => (
                  <tr key={row.stockItemId}>
                    <td className="py-2.5 pr-4 font-semibold text-[#1f1735] dark:text-[#f5f2ff]">
                      {row.name}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#5e527a] dark:text-[#b9afd4]">
                      {row.amount} {row.unit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#5e527a] dark:text-[#b9afd4]">
                      {formatRupiah(row.unitCost)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono font-bold tabular-nums text-[#1f1735] dark:text-[#f5f2ff]">
                      {formatRupiah(row.lineCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="y2k-card p-6">
            <h2 className="font-display text-xl font-bold text-[#1f1735] dark:text-[#f5f2ff]">
              Takaran Bahan ({portions} Porsi)
            </h2>
            <ul className="mt-4 divide-y divide-[#f2ecff] dark:divide-[#261f40]">
              {scaled.map((ing) => (
                <li
                  key={ing.stockItemId}
                  className="py-3 flex items-center justify-between text-base"
                >
                  <span className="font-semibold text-[#1f1735] dark:text-[#f5f2ff]">
                    {ing.name}
                  </span>
                  <span className="font-mono font-extrabold text-[#6d28d9] dark:text-[#c4b5fd] tabular-nums">
                    {ing.scaledAmount} {ing.unit}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="y2k-card p-6">
            <h2 className="font-display text-xl font-bold text-[#1f1735] dark:text-[#f5f2ff]">
              Step Masak (SOP)
            </h2>
            <ol className="mt-4 space-y-4">
              {selected.steps.map((s) => (
                <li key={s.stepNumber} className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#5b2eff] to-[#7c3aed] text-white font-bold text-sm flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {s.stepNumber}
                  </span>
                  <div>
                    <p className="text-base text-[#1f1735] dark:text-[#f5f2ff] leading-relaxed">
                      {s.instruction}
                    </p>
                    {s.tip && (
                      <p className="text-sm font-semibold text-[#c2410c] dark:text-[#fdba74] mt-1">
                        Pro Tip: {s.tip}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {editorModal}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight">
            Buku Resep, SOP & HPP
          </h1>
          <p className="text-base text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Cek takaran otomatis, hitung HPP & margin cuan, plus Mode Masak layar penuh
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onOpenUnitShopping && (
            <button
              type="button"
              onClick={() => onOpenUnitShopping('converter')}
              className="min-h-[48px] px-4 rounded-2xl bg-white/90 dark:bg-[#221b38] border border-[#e3dbf5] dark:border-[#342a54] hover:border-[#7c3aed]/50 font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff] inline-flex items-center gap-2 transition whitespace-nowrap"
            >
              <Calculator className="w-5 h-5 text-[#5b2eff] dark:text-[#c4b5fd]" />
              <span>Konverter &amp; Belanja</span>
            </button>
          )}
          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[48px] px-5 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center gap-2 shadow-md shadow-[#7c3aed]/20"
            >
              <Plus className="w-5 h-5" />
              Tambah Resep
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 bg-[#f2ecff] dark:bg-[#221b38] p-1 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54] w-fit">
        {(['Semua', ...categoryOptions] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`min-h-[42px] px-4 rounded-xl text-sm font-bold transition whitespace-nowrap ${
              category === cat
                ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm'
                : 'text-[#5e527a] dark:text-[#b9afd4] hover:text-[#1f1735] dark:hover:text-[#f5f2ff]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filtered.map((recipe) => {
          const hpp = calculateRecipeHpp(recipe, stockItems);
          const healthMeta = hppHealthMeta(hpp.health);
          const isConfirming = confirmDeleteId === recipe.id;
          return (
            <article
              key={recipe.id}
              className="y2k-card hover:border-[#7c3aed]/60 overflow-hidden transition flex flex-col"
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedId(recipe.id);
                  setPortions(recipe.basePortions);
                  setConfirmDeleteId(null);
                }}
                className="text-left flex-1 flex flex-col"
              >
                <div className="aspect-[4/3] w-full bg-gradient-to-br from-[#eee4ff] to-[#dcc8ff] dark:from-[#2b1d4a] dark:to-[#392663] overflow-hidden">
                  {recipe.imageUrl ? (
                    <img
                      src={recipe.imageUrl}
                      alt={recipe.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-[#6d28d9] dark:text-[#ddd6fe] p-6">
                      <BookOpen className="w-12 h-12" />
                      <p className="mt-2 font-display font-bold text-base text-center">
                        {recipe.category}
                      </p>
                    </div>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between w-full">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm text-[#6b5f87] dark:text-[#9f93be]">
                        {recipe.category} · {recipe.prepMinutes} menit
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold tabular-nums ${healthMeta.badge}`}
                      >
                        FC {hpp.foodCostPct}%
                      </span>
                    </div>
                    <h2 className="mt-1 font-display text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                      {recipe.name}
                    </h2>
                    <p className="mt-1 text-xs font-mono font-bold text-[#059669] dark:text-[#6ee7b7] tabular-nums">
                      HPP {formatRupiah(hpp.hppPerPortion)} · Margin {hpp.marginPct}%
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#f2ecff] dark:border-[#2a2146] flex items-center justify-between text-sm font-bold">
                    <span className="text-[#473b66] dark:text-[#c9bfe2] tabular-nums">
                      {formatRupiah(recipe.price)}
                    </span>
                    <span className="text-[#6d28d9] dark:text-[#c4b5fd] inline-flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      Buka →
                    </span>
                  </div>
                </div>
              </button>
              {canManage && (
                <div className="px-4 pb-4 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(recipe)}
                    className="min-h-[38px] px-3 rounded-xl bg-[#f2ecff] dark:bg-[#2a2146] text-[#4c1d95] dark:text-[#ddd6fe] text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRecipe(recipe.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-[#be123c] text-white text-xs font-bold"
                      >
                        Yakin Hapus?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[38px] px-2.5 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#5e527a] dark:text-[#b9afd4]"
                      >
                        Batal
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(recipe.id)}
                      className="min-h-[38px] px-3 rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {editorModal}
    </div>
  );
};
