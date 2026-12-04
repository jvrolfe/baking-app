// The add/edit recipe form. It holds a draft in state and hands a validated
// Recipe to `onSave`. It doesn't know about storage; the page that uses it does.
import { useState, type FormEvent } from "react";
import type { Recipe } from "../../domain/types";
import { IngredientFields } from "./IngredientFields";
import { StepFields } from "./StepFields";
import {
  draftToRecipe,
  emptyIngredient,
  emptyStep,
  removeStep,
  type IngredientDraft,
  type RecipeDraft,
  type StepDraft,
} from "./recipeDraft";

type Props = {
  initial: RecipeDraft;
  onSave: (recipe: Recipe) => void;
  onCancel: () => void;
};

export function RecipeForm({ initial, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<string[]>([]);

  // Small helpers that update one part of the draft. React state must be replaced,
  // not changed in place, hence all the `{ ...old, ...changes }` copies.
  const update = (changes: Partial<RecipeDraft>) => setDraft((d) => ({ ...d, ...changes }));
  const updateIngredient = (id: string, changes: Partial<IngredientDraft>) =>
    setDraft((d) => ({
      ...d,
      ingredients: d.ingredients.map((i) => (i.id === id ? { ...i, ...changes } : i)),
    }));
  const updateStep = (id: string, changes: Partial<StepDraft>) =>
    setDraft((d) => ({ ...d, steps: d.steps.map((s) => (s.id === id ? { ...s, ...changes } : s)) }));

  function handleSubmit(event: FormEvent) {
    event.preventDefault(); // stop the browser doing an old-fashioned page reload
    const result = draftToRecipe(draft);
    if (result.ok) onSave(result.recipe);
    else {
      setErrors(result.errors);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <form onSubmit={handleSubmit} className="recipe-form">
      {errors.length > 0 && (
        <ul className="errors" role="alert">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <label>
        Name
        <input value={draft.name} onChange={(e) => update({ name: e.target.value })} />
      </label>
      <div className="row">
        <label>
          Makes
          <input
            className="short"
            inputMode="decimal"
            value={draft.yieldQuantity}
            onChange={(e) => update({ yieldQuantity: e.target.value })}
          />
        </label>
        <label>
          &nbsp;
          <input
            placeholder="cookies, loaf, slices…"
            value={draft.yieldLabel}
            onChange={(e) => update({ yieldLabel: e.target.value })}
          />
        </label>
      </div>

      <h2>Ingredients</h2>
      <p className="hint">Leave the quantity blank for things like "a pinch of salt".</p>
      {draft.ingredients.map((ingredient) => (
        <IngredientFields
          key={ingredient.id}
          ingredient={ingredient}
          onChange={(changes) => updateIngredient(ingredient.id, changes)}
          onRemove={() => update({ ingredients: draft.ingredients.filter((i) => i.id !== ingredient.id) })}
        />
      ))}
      <button type="button" onClick={() => update({ ingredients: [...draft.ingredients, emptyIngredient()] })}>
        + Add ingredient
      </button>

      <h2>Method</h2>
      {draft.steps.map((step, index) => (
        <StepFields
          key={step.id}
          step={step}
          number={index + 1}
          earlierSteps={draft.steps.slice(0, index)}
          onChange={(changes) => updateStep(step.id, changes)}
          onRemove={() =>
            update({
              steps: removeStep(draft.steps, step.id),
              // Removing the evening-before step means nothing is made ahead any more.
              ...(draft.makeAheadUpTo === step.id && { makeAheadUpTo: "" }),
            })
          }
        />
      ))}
      <button type="button" onClick={() => update({ steps: [...draft.steps, emptyStep(draft.steps.at(-1))] })}>
        + Add step
      </button>

      <label className="make-ahead">
        🌙 Can be started the evening before, up to:
        <select value={draft.makeAheadUpTo} onChange={(e) => update({ makeAheadUpTo: e.target.value })}>
          <option value="">No, it's all done on the day</option>
          {draft.steps.map((step, index) => (
            <option key={step.id} value={step.id}>
              Step {index + 1}{step.instruction.trim() ? `: ${step.instruction.trim().slice(0, 40)}` : ""}
            </option>
          ))}
        </select>
        <span className="hint">That step, and everything it waits for, can happen the night before.</span>
      </label>

      <h2>Extras</h2>
      <label>
        Tags (comma separated)
        <input value={draft.tags} onChange={(e) => update({ tags: e.target.value })} />
      </label>
      <label>
        Notes
        <textarea rows={3} value={draft.notes} onChange={(e) => update({ notes: e.target.value })} />
      </label>

      <div className="row actions">
        <button type="submit" className="primary">Save recipe</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
