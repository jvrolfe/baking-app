// One row of the ingredients section of the recipe form.
import { IMPERIAL_ENTRY_UNITS, METRIC_ENTRY_UNITS } from "../../domain/units";
import type { IngredientDraft } from "./recipeDraft";

type Props = {
  ingredient: IngredientDraft;
  // Called with only the fields that changed; the parent merges them in.
  onChange: (changes: Partial<IngredientDraft>) => void;
  onRemove: () => void;
};

const unitLabel = (unit: string) => (unit === "count" ? "whole (eggs etc.)" : unit);

export function IngredientFields({ ingredient, onChange, onRemove }: Props) {
  return (
    <div className="row ingredient-row">
      <input
        aria-label="Quantity"
        placeholder="Qty"
        inputMode="decimal"
        value={ingredient.quantity}
        onChange={(e) => onChange({ quantity: e.target.value })}
      />
      <select
        aria-label="Unit"
        value={ingredient.unit}
        onChange={(e) => onChange({ unit: e.target.value as IngredientDraft["unit"] })}
      >
        {METRIC_ENTRY_UNITS.map((u) => (
          <option key={u} value={u}>{unitLabel(u)}</option>
        ))}
        {/* Accepted so you can type a recipe in as written. Converted to metric on save. */}
        <optgroup label="Convert to metric">
          {IMPERIAL_ENTRY_UNITS.map((u) => (
            <option key={u} value={u}>{u}</option>
          ))}
        </optgroup>
      </select>
      <input
        aria-label="Ingredient"
        placeholder="e.g. plain flour"
        value={ingredient.item}
        onChange={(e) => onChange({ item: e.target.value })}
      />
      <input
        aria-label="Note"
        placeholder="note (optional)"
        value={ingredient.note}
        onChange={(e) => onChange({ note: e.target.value })}
      />
      <button type="button" className="remove" aria-label="Remove ingredient" onClick={onRemove}>
        ✕
      </button>
    </div>
  );
}
