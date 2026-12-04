import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { Recipe, Step } from "../../domain/types";
import { formatNumber } from "../../domain/units";
import { deleteRecipe, getRecipe } from "../../storage/recipeStore";
import { formatDuration, formatIngredient } from "./format";

export function RecipeViewPage() {
  const { id } = useParams(); // the :id part of the URL
  const navigate = useNavigate();
  // undefined = loading, null = not found
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined);

  useEffect(() => {
    if (id) getRecipe(id).then((r) => setRecipe(r ?? null));
  }, [id]); // re-run if the URL's id changes

  if (recipe === undefined) return <p>Loading…</p>;
  if (recipe === null) return <p>Recipe not found. <Link to="/">Back to recipes</Link></p>;

  async function handleDelete() {
    if (!recipe || !window.confirm(`Delete "${recipe.name}"? This can't be undone.`)) return;
    await deleteRecipe(recipe.id);
    navigate("/");
  }

  return (
    <article>
      <p><Link to="/">← Recipes</Link></p>
      <h1>{recipe.name}</h1>
      <p className="muted">
        Makes {formatNumber(recipe.yield.quantity)} {recipe.yield.label}
        {recipe.tags.length > 0 && ` · ${recipe.tags.join(", ")}`}
      </p>

      <h2>Ingredients</h2>
      <ul>
        {recipe.ingredients.map((i) => (
          <li key={i.id}>{formatIngredient(i)}</li>
        ))}
      </ul>

      <h2>Method</h2>
      <ol className="steps">
        {recipe.steps.map((step, index) => (
          <li key={step.id}>
            {step.instruction}
            <div className="muted">
              {formatDuration(step.durationMins)} · {step.kind === "active" ? "hands-on" : "waiting"}
              {step.ovenTempC !== undefined && ` · oven ${step.ovenTempC} °C`}
              {startsAfterText(step, index, recipe.steps)}
            </div>
          </li>
        ))}
      </ol>

      {recipe.notes && (
        <>
          <h2>Notes</h2>
          <p className="notes">{recipe.notes}</p>
        </>
      )}

      <div className="row actions">
        <Link to={`/recipes/${recipe.id}/edit`} className="button primary">Edit</Link>
        <button type="button" className="danger" onClick={handleDelete}>Delete</button>
      </div>
    </article>
  );
}

/** Only mention dependencies when they aren't simply "the step before". */
function startsAfterText(step: Step, index: number, steps: Step[]): string {
  const previousId = steps[index - 1]?.id;
  const isSimple = index === 0 ? step.after.length === 0 : step.after.length === 1 && step.after[0] === previousId;
  if (isSimple) return "";
  if (step.after.length === 0) return " · can start straight away";
  const numbers = step.after.map((id) => steps.findIndex((s) => s.id === id) + 1).sort((a, b) => a - b);
  return ` · after step ${numbers.join(" & ")}`;
}
