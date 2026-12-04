import type { Ingredient } from "../../domain/types";
import { formatIngredient } from "./format";

/**
 * The ingredients to weigh out for a step, as little chips under it. Shows nothing if there are none.
 * Spans rather than a list, because on the Plan page this sits inside a button (lists aren't allowed there).
 */
export function StepUses({ uses }: { uses: Ingredient[] }) {
  if (uses.length === 0) return null;
  return (
    <span className="step-uses">
      {uses.map((i) => (
        <span key={i.id}>{formatIngredient(i)}</span>
      ))}
    </span>
  );
}
