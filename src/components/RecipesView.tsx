import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  Minus,
  Plus,
  Utensils,
} from 'lucide-react';
import type { Recipe, RecipeCategory } from '../types/kitchen';
import { calculateRecipeIngredients, formatRupiah } from '../utils/kitchenLogic';

interface RecipesViewProps {
  recipes: Recipe[];
}

export const RecipesView: React.FC<RecipesViewProps> = ({ recipes }) => {
  const [category, setCategory] = useState<'Semua' | RecipeCategory>('Semua');
  const [selected, setSelected] = useState<Recipe | null>(null);
  const [portions, setPortions] = useState<number>(10);
  const [cookingMode, setCookingMode] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  // Request screen wake lock while in Cooking Mode on kitchen tablet
  useEffect(() => {
    if (!cookingMode) return;
    let wakeLock: { release: () => Promise<void> } | null = null;
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      nav.wakeLock.request('screen').then((lock) => {
        wakeLock = lock;
      }).catch(() => {});
    }
    return () => {
      wakeLock?.release().catch(() => {});
    };
  }, [cookingMode]);

  const filtered =
    category === 'Semua' ? recipes : recipes.filter((r) => r.category === category);

  if (selected && cookingMode) {
    const step = selected.steps[stepIdx];
    return (
      <div className="fixed inset-0 z-50 bg-slate-900 text-white flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-base text-violet-300 font-semibold">
              Mode Masak · {selected.name} ({portions} porsi)
            </p>
            <p className="text-xl font-bold tabular-nums mt-0.5">
              Langkah {stepIdx + 1} dari {selected.steps.length}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCookingMode(false)}
            className="min-h-[52px] px-5 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-base"
          >
            Keluar Mode Masak
          </button>
        </div>

        <div className="my-auto max-w-4xl mx-auto text-center space-y-6">
          <p className="text-3xl sm:text-5xl font-extrabold leading-tight [text-wrap:balance]">
            {step.instruction}
          </p>
          {step.tip && (
            <p className="text-xl text-amber-300 font-semibold">
              Catatan Chef: {step.tip}
            </p>
          )}
          {step.durationMinutes && (
            <p className="text-xl text-emerald-300 font-mono tabular-nums">
              Perkiraan waktu: {step.durationMinutes} menit
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 max-w-4xl w-full mx-auto">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="flex-1 min-h-[68px] rounded-2xl bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white font-extrabold text-xl inline-flex items-center justify-center gap-2"
          >
            <ChevronLeft className="w-7 h-7" />
            Sebelumnya
          </button>
          <button
            type="button"
            onClick={() => {
              if (stepIdx < selected.steps.length - 1) {
                setStepIdx((i) => i + 1);
              } else {
                setCookingMode(false);
              }
            }}
            className="flex-1 min-h-[68px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xl inline-flex items-center justify-center gap-2"
          >
            {stepIdx < selected.steps.length - 1 ? 'Langkah Berikutnya' : 'Selesai Masak'}
            <ChevronRight className="w-7 h-7" />
          </button>
        </div>
      </div>
    );
  }

  if (selected) {
    const scaled = calculateRecipeIngredients(selected, portions);
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelected(null)}
          className="min-h-[48px] px-4 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 font-bold text-base inline-flex items-center gap-2"
        >
          <ArrowLeft className="w-5 h-5" />
          Kembali ke Daftar Resep
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-slate-200 bg-violet-50 min-h-[260px]">
            {selected.imageUrl ? (
              <img
                src={selected.imageUrl}
                alt={selected.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-violet-700">
                <Utensils className="w-16 h-16" />
                <p className="mt-3 text-lg font-bold">{selected.name}</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div>
              <p className="text-sm font-semibold text-violet-700">
                {selected.category} · Waktu masak {selected.prepMinutes} menit · {formatRupiah(selected.price)}/porsi
              </p>
              <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold text-slate-900">
                {selected.name}
              </h1>
            </div>

            {/* Kalkulator Resep Otomatis */}
            <div className="rounded-2xl bg-violet-50 border border-violet-200 p-5">
              <p className="text-base font-bold text-violet-900">
                Kalkulator Resep Otomatis (Dasar: {selected.basePortions} porsi)
              </p>
              <p className="text-sm text-violet-800 mt-0.5">
                Ubah jumlah porsi yang mau dimasak, semua takaran bahan otomatis dihitung:
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  aria-label="Kurangi porsi"
                  onClick={() => setPortions((p) => Math.max(1, p - 5))}
                  className="w-12 h-12 rounded-xl bg-white border border-violet-300 flex items-center justify-center"
                >
                  <Minus className="w-5 h-5" />
                </button>
                <input
                  type="number"
                  aria-label="Target jumlah porsi"
                  min="1"
                  value={portions}
                  onChange={(e) => setPortions(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-24 min-h-[48px] rounded-xl border border-violet-300 bg-white text-center text-2xl font-extrabold font-mono text-violet-900 tabular-nums"
                />
                <button
                  type="button"
                  aria-label="Tambah porsi"
                  onClick={() => setPortions((p) => p + 5)}
                  className="w-12 h-12 rounded-xl bg-violet-700 text-white flex items-center justify-center"
                >
                  <Plus className="w-5 h-5" />
                </button>
                {[10, 25, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPortions(preset)}
                    className={`min-h-[44px] px-3.5 rounded-xl font-bold text-sm border ${
                      portions === preset
                        ? 'bg-violet-700 text-white border-violet-700'
                        : 'bg-white text-violet-900 border-violet-300'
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
              className="w-full min-h-[58px] rounded-2xl bg-violet-700 hover:bg-violet-800 text-white font-extrabold text-lg inline-flex items-center justify-center gap-2 transition"
            >
              <ChefHat className="w-6 h-6" />
              MULAI MODE MASAK (LAYAR BESAR)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white rounded-3xl border border-slate-200 p-6">
            <h2 className="text-xl font-bold text-slate-900">
              Takaran Bahan ({portions} Porsi)
            </h2>
            <ul className="mt-4 divide-y divide-slate-100">
              {scaled.map((ing) => (
                <li key={ing.stockItemId} className="py-3 flex items-center justify-between text-base">
                  <span className="font-semibold text-slate-800">{ing.name}</span>
                  <span className="font-mono font-extrabold text-violet-800 tabular-nums">
                    {ing.scaledAmount} {ing.unit}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 p-6">
            <h2 className="text-xl font-bold text-slate-900">Langkah Memasak (SOP)</h2>
            <ol className="mt-4 space-y-4">
              {selected.steps.map((s) => (
                <li key={s.stepNumber} className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-full bg-violet-700 text-white font-bold text-sm flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {s.stepNumber}
                  </span>
                  <div>
                    <p className="text-base text-slate-800 leading-relaxed">{s.instruction}</p>
                    {s.tip && <p className="text-sm font-semibold text-amber-700 mt-1">Tips: {s.tip}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900">Resep Standar (SOP)</h1>
        <p className="text-base text-slate-600 mt-1">
          Pilih menu untuk melihat takaran bahan otomatis dan Mode Masak layar penuh
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl w-fit">
        {(['Semua', 'Makanan Utama', 'Appetizer', 'Dessert', 'Minuman'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`min-h-[42px] px-4 rounded-lg text-sm font-bold transition whitespace-nowrap ${
              category === cat
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filtered.map((recipe) => (
          <button
            key={recipe.id}
            type="button"
            onClick={() => {
              setSelected(recipe);
              setPortions(recipe.basePortions);
            }}
            className="text-left bg-white hover:border-violet-400 rounded-3xl border border-slate-200 overflow-hidden transition flex flex-col"
          >
            <div className="aspect-[4/3] w-full bg-violet-50 overflow-hidden">
              {recipe.imageUrl ? (
                <img
                  src={recipe.imageUrl}
                  alt={recipe.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-violet-700 p-6">
                  <BookOpen className="w-12 h-12" />
                  <p className="mt-2 font-bold text-base text-center">{recipe.category}</p>
                </div>
              )}
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-sm text-slate-500">
                  {recipe.category} · {recipe.prepMinutes} menit
                </p>
                <h2 className="mt-1 text-xl font-extrabold text-slate-900">{recipe.name}</h2>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-sm font-bold">
                <span className="text-slate-700 tabular-nums">{formatRupiah(recipe.price)}</span>
                <span className="text-violet-700 inline-flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  Buka Resep →
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
