import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  IngredientSection,
  InstructionSection,
  Recipe,
  RecipeCategoryKey,
} from '../types';
import { RECIPE_CATEGORIES } from '../utils/constants';
import { normalizeRecipeToMetric, uid } from '../utils/measurements';
import { calculateRecipeNutrition } from '../utils/nutritionEngine';

interface RecipeEditorModalProps {
  recipe: Recipe;
  onSave: (updated: Recipe) => void;
  onClose: () => void;
}

export const RecipeEditorModal: React.FC<RecipeEditorModalProps> = ({
  recipe,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState(recipe.title);
  const [description, setDescription] = useState(recipe.description || '');
  const [image, setImage] = useState(recipe.image || '');
  const [category, setCategory] = useState<RecipeCategoryKey>(recipe.category);
  const [prepMinutes, setPrepMinutes] = useState(recipe.prepMinutes);
  const [cookMinutes, setCookMinutes] = useState(recipe.cookMinutes);
  const [servings, setServings] = useState(recipe.servings);
  const [ingSections, setIngSections] = useState<IngredientSection[]>(() =>
    JSON.parse(JSON.stringify(recipe.ingredientSections))
  );
  const [stepSections, setStepSections] = useState<InstructionSection[]>(() =>
    JSON.parse(JSON.stringify(recipe.instructionSections))
  );

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImage(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const moveItem = <T,>(arr: T[], from: number, to: number): T[] => {
    if (to < 0 || to >= arr.length) return arr;
    const copy = [...arr];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    return copy;
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: Recipe = normalizeRecipeToMetric({
      ...recipe,
      title: title.trim() || 'Ricetta senza titolo',
      description: description.trim() || undefined,
      image: image || undefined,
      category,
      prepMinutes: Math.max(0, Number(prepMinutes) || 0),
      cookMinutes: Math.max(0, Number(cookMinutes) || 0),
      totalMinutes: Math.max(0, (Number(prepMinutes) || 0) + (Number(cookMinutes) || 0)),
      servings: Math.max(1, Number(servings) || 1),
      ingredientSections: ingSections.map((s) => ({
        ...s,
        ingredients: s.ingredients.filter((i) => i.name.trim()),
      })),
      instructionSections: stepSections.map((s) => ({
        ...s,
        steps: s.steps.filter((st) => st.text.trim()),
      })),
    });
    updated.nutrition = calculateRecipeNutrition(updated);
    onSave(updated);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={handleSave}
        className="w-full sm:max-w-3xl h-full sm:max-h-[90vh] bg-[var(--surface)] border border-[var(--border)] sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl animate-fade-in"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
              aria-label="Chiudi"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="font-display text-2xl">Modifica ricetta</h2>
          </div>
          <button
            type="submit"
            className="px-5 py-2 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-sm font-semibold hover:opacity-90 cursor-pointer"
          >
            Salva
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Image & Title */}
          <div className="flex flex-col sm:flex-row gap-4">
            <label className="relative w-full sm:w-36 h-36 rounded-2xl overflow-hidden bg-[var(--surface-alt)] border border-dashed border-[var(--border)] flex flex-col items-center justify-center cursor-pointer group shrink-0">
              {image ? (
                <img src={image} alt="Anteprima" className="w-full h-full object-cover" />
              ) : (
                <Camera className="w-7 h-7 text-[var(--ink-muted)]" />
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-semibold gap-1">
                <Camera className="w-4 h-4" /> Cambia foto
              </div>
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>

            <div className="flex-1 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                  Titolo
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                  Descrizione (facoltativa)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
              </div>
            </div>
          </div>

          {/* Meta grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RecipeCategoryKey)}
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
              >
                {RECIPE_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                Preparazione (min)
              </label>
              <input
                type="number"
                min={0}
                value={prepMinutes}
                onChange={(e) => setPrepMinutes(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                Cottura (min)
              </label>
              <input
                type="number"
                min={0}
                value={cookMinutes}
                onChange={(e) => setCookMinutes(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                Porzioni
              </label>
              <input
                type="number"
                min={1}
                value={servings}
                onChange={(e) => setServings(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
              />
            </div>
          </div>

          {/* Ingredient Sections */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl">Ingredienti</h3>
              <button
                type="button"
                onClick={() =>
                  setIngSections((prev) => [
                    ...prev,
                    { id: uid('isec'), title: `Sezione ${prev.length + 1}`, ingredients: [] },
                  ])
                }
                className="text-xs font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Aggiungi sezione ingredienti
              </button>
            </div>

            {ingSections.map((sec, sIdx) => (
              <div
                key={sec.id}
                className="p-4 rounded-2xl bg-[var(--surface-alt)]/60 border border-[var(--border)] space-y-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={sec.title || ''}
                    onChange={(e) =>
                      setIngSections((prev) =>
                        prev.map((s, idx) => (idx === sIdx ? { ...s, title: e.target.value } : s))
                      )
                    }
                    placeholder="Titolo della sezione (facoltativo)"
                    className="flex-1 px-3 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-sm font-semibold"
                  />
                  {ingSections.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setIngSections((prev) => moveItem(prev, sIdx, sIdx - 1))}
                        className="p-1.5 rounded-lg hover:bg-[var(--surface)] cursor-pointer"
                        aria-label="Sposta su"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIngSections((prev) => moveItem(prev, sIdx, sIdx + 1))}
                        className="p-1.5 rounded-lg hover:bg-[var(--surface)] cursor-pointer"
                        aria-label="Sposta giù"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setIngSections((prev) => prev.filter((_, idx) => idx !== sIdx))
                        }
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        aria-label="Rimuovi sezione"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>

                <div className="space-y-2">
                  {sec.ingredients.map((ing, iIdx) => (
                    <div key={ing.id} className="grid grid-cols-12 gap-1.5 items-center">
                      <input
                        type="number"
                        step="any"
                        placeholder="Qtà"
                        value={ing.amount ?? ''}
                        onChange={(e) => {
                          const val = e.target.value === '' ? null : Number(e.target.value);
                          setIngSections((prev) =>
                            prev.map((s, si) =>
                              si === sIdx
                                ? {
                                    ...s,
                                    ingredients: s.ingredients.map((item, ii) =>
                                      ii === iIdx ? { ...item, amount: val } : item
                                    ),
                                  }
                                : s
                            )
                          );
                        }}
                        className="col-span-2 px-2 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Unità"
                        value={ing.unit}
                        onChange={(e) =>
                          setIngSections((prev) =>
                            prev.map((s, si) =>
                              si === sIdx
                                ? {
                                    ...s,
                                    ingredients: s.ingredients.map((item, ii) =>
                                      ii === iIdx ? { ...item, unit: e.target.value } : item
                                    ),
                                  }
                                : s
                            )
                          )
                        }
                        className="col-span-2 px-2 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Nome dell'ingrediente"
                        value={ing.name}
                        onChange={(e) =>
                          setIngSections((prev) =>
                            prev.map((s, si) =>
                              si === sIdx
                                ? {
                                    ...s,
                                    ingredients: s.ingredients.map((item, ii) =>
                                      ii === iIdx ? { ...item, name: e.target.value } : item
                                    ),
                                  }
                                : s
                            )
                          )
                        }
                        className="col-span-4 px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-medium"
                      />
                      <input
                        type="text"
                        placeholder="Nota"
                        value={ing.note || ''}
                        onChange={(e) =>
                          setIngSections((prev) =>
                            prev.map((s, si) =>
                              si === sIdx
                                ? {
                                    ...s,
                                    ingredients: s.ingredients.map((item, ii) =>
                                      ii === iIdx ? { ...item, note: e.target.value } : item
                                    ),
                                  }
                                : s
                            )
                          )
                        }
                        className="col-span-2 px-2 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs"
                      />
                      <div className="col-span-2 flex items-center justify-end gap-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setIngSections((prev) =>
                              prev.map((s, si) =>
                                si === sIdx
                                  ? { ...s, ingredients: moveItem(s.ingredients, iIdx, iIdx - 1) }
                                  : s
                              )
                            )
                          }
                          className="p-1 rounded hover:bg-[var(--surface)] cursor-pointer"
                          aria-label="Sposta su"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setIngSections((prev) =>
                              prev.map((s, si) =>
                                si === sIdx
                                  ? { ...s, ingredients: moveItem(s.ingredients, iIdx, iIdx + 1) }
                                  : s
                              )
                            )
                          }
                          className="p-1 rounded hover:bg-[var(--surface)] cursor-pointer"
                          aria-label="Sposta giù"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setIngSections((prev) =>
                              prev.map((s, si) =>
                                si === sIdx
                                  ? {
                                      ...s,
                                      ingredients: s.ingredients.filter((_, ii) => ii !== iIdx),
                                    }
                                  : s
                              )
                            )
                          }
                          className="p-1 rounded text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          aria-label="Rimuovi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setIngSections((prev) =>
                      prev.map((s, si) =>
                        si === sIdx
                          ? {
                              ...s,
                              ingredients: [
                                ...s.ingredients,
                                { id: uid('ing'), name: '', amount: null, unit: '' },
                              ],
                            }
                          : s
                      )
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Aggiungi ingrediente
                </button>
              </div>
            ))}
          </div>

          {/* Instruction Sections */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl">Preparazione</h3>
              <button
                type="button"
                onClick={() =>
                  setStepSections((prev) => [
                    ...prev,
                    { id: uid('psec'), title: `Sezione ${prev.length + 1}`, steps: [] },
                  ])
                }
                className="text-xs font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Aggiungi sezione istruzioni
              </button>
            </div>

            {stepSections.map((sec, sIdx) => (
              <div
                key={sec.id}
                className="p-4 rounded-2xl bg-[var(--surface-alt)]/60 border border-[var(--border)] space-y-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={sec.title || ''}
                    onChange={(e) =>
                      setStepSections((prev) =>
                        prev.map((s, idx) => (idx === sIdx ? { ...s, title: e.target.value } : s))
                      )
                    }
                    placeholder="Titolo della sezione (facoltativo)"
                    className="flex-1 px-3 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-sm font-semibold"
                  />
                  {stepSections.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setStepSections((prev) => prev.filter((_, idx) => idx !== sIdx))
                      }
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      aria-label="Rimuovi sezione"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {sec.steps.map((st, stIdx) => (
                    <div key={st.id} className="flex items-start gap-2">
                      <span className="w-6 h-6 mt-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-bold flex items-center justify-center shrink-0">
                        {stIdx + 1}
                      </span>
                      <textarea
                        rows={2}
                        placeholder={`Passaggio ${stIdx + 1}`}
                        value={st.text}
                        onChange={(e) =>
                          setStepSections((prev) =>
                            prev.map((s, si) =>
                              si === sIdx
                                ? {
                                    ...s,
                                    steps: s.steps.map((item, ii) =>
                                      ii === stIdx ? { ...item, text: e.target.value } : item
                                    ),
                                  }
                                : s
                            )
                          )
                        }
                        className="flex-1 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-sm"
                      />
                      <div className="flex flex-col gap-0.5 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setStepSections((prev) =>
                              prev.map((s, si) =>
                                si === sIdx ? { ...s, steps: moveItem(s.steps, stIdx, stIdx - 1) } : s
                              )
                            )
                          }
                          className="p-1 rounded hover:bg-[var(--surface)] cursor-pointer"
                          aria-label="Sposta su"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setStepSections((prev) =>
                              prev.map((s, si) =>
                                si === sIdx ? { ...s, steps: moveItem(s.steps, stIdx, stIdx + 1) } : s
                              )
                            )
                          }
                          className="p-1 rounded hover:bg-[var(--surface)] cursor-pointer"
                          aria-label="Sposta giù"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setStepSections((prev) =>
                              prev.map((s, si) =>
                                si === sIdx
                                  ? { ...s, steps: s.steps.filter((_, ii) => ii !== stIdx) }
                                  : s
                              )
                            )
                          }
                          className="p-1 rounded text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          aria-label="Rimuovi passaggio"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setStepSections((prev) =>
                      prev.map((s, si) =>
                        si === sIdx
                          ? { ...s, steps: [...s.steps, { id: uid('stp'), text: '' }] }
                          : s
                      )
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Aggiungi passaggio
                </button>
              </div>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
};
