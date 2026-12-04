import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { QuantityStepper } from "../../components/QuantityStepper";
import { splitForEvening } from "../../domain/makeAhead";
import { scaleIngredients, scaleSteps } from "../../domain/scaling";
import { amountsByStep } from "../../domain/stepIngredients";
import type { Recipe, Step } from "../../domain/types";
import { deleteRecipe, getRecipe } from "../../storage/recipeStore";
import { useBakeDay } from "../bakeday/bakeDayStore";
import { recipeEmoji } from "./emoji";
import { formatDuration, formatIngredient } from "./format";
import { StepUses } from "./StepUses";

export function RecipeViewPage() {
  const { id } = useParams(); // the :id part of the URL
  const navigate = useNavigate();
  // undefined = loading, null = not found
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined);
  const [makes, setMakes] = useState(1);
  const [bakeDay, updateBakeDay] = useBakeDay();

  useEffect(() => {
    if (!id) return;
    getRecipe(id).then((r) => {
      setRecipe(r ?? null);
      if (r) setMakes(r.yield.quantity); // start at the recipe's own yield
    });
  }, [id]); // re-run if the URL's id changes

  if (recipe === undefined) return <p className="empty">Loading…</p>;
  if (recipe === null) return <p className="empty">Recipe not found. <Link to="/">Back to recipes</Link></p>;

  const scaled = scaleIngredients(recipe, makes);
  const steps = scaleSteps(recipe, makes); // times adjusted for the batch size
  const stepAmounts = amountsByStep(recipe, makes); // what to weigh out at each step
  const isScaled = makes !== recipe.yield.quantity;
  const inBakeDay = bakeDay.choices.some((c) => c.recipeId === recipe.id);
  const totalMins = steps.reduce((sum, s) => sum + s.durationMins, 0);
  // Which step numbers can happen the evening before, e.g. [1, 2, 3]
  const eveningIds = new Set(splitForEvening(recipe).evening?.steps.map((s) => s.id) ?? []);
  const eveningNumbers = recipe.steps.flatMap((s, i) => (eveningIds.has(s.id) ? [i + 1] : []));

  async function handleDelete() {
    if (!recipe || !window.confirm(`Delete "${recipe.name}"? This can't be undone.`)) return;
    await deleteRecipe(recipe.id);
    navigate("/");
  }

  function addToBakeDay() {
    if (!recipe) return;
    const others = bakeDay.choices.filter((c) => c.recipeId !== recipe.id);
    updateBakeDay({ choices: [...others, { recipeId: recipe.id, quantity: makes }] });
  }

  return (
    <article>
      <p><Link to="/">← Recipes</Link></p>
      <header className="recipe-head">
        <span className="big-emoji">{recipeEmoji(recipe)}</span>
        <h1>{recipe.name}</h1>
        <div className="chips">
          {recipe.tags.map((t) => (
            <span key={t} className="chip">{t}</span>
          ))}
        </div>
        <p className="muted">⏱ about {formatDuration(totalMins)} of steps in total</p>
        {eveningNumbers.length > 0 && (
          <p className="chip evening-chip">
            🌙 {eveningNumbers.length === recipe.steps.length
              ? "Can all be made the evening before"
              : `Steps ${eveningNumbers.join(", ")} can be done the evening before`}
          </p>
        )}
      </header>

      <section className="card">
        <div className="row">
          <strong>Make</strong>
          <QuantityStepper value={makes} onChange={setMakes} label={recipe.yield.label} />
          {isScaled && (
            <button type="button" className="ghost small" onClick={() => setMakes(recipe.yield.quantity)}>
              reset
            </button>
          )}
        </div>
        <button type="button" className={inBakeDay ? "" : "primary"} onClick={addToBakeDay}>
          {inBakeDay ? "✓ On your bake day (tap to update amount)" : "🧺 Add to bake day"}
        </button>
      </section>

      <h2>Ingredients {isScaled && <span className="chip accent">×{Math.round((makes / recipe.yield.quantity) * 100) / 100}</span>}</h2>
      <ul className="ingredients">
        {scaled.map((i) => (
          <li key={i.id}>{formatIngredient(i)}</li>
        ))}
      </ul>

      <h2>Method {isScaled && <span className="chip accent">times adjusted</span>}</h2>
      <ol className="steps">
        {steps.map((step, index) => (
          <li key={step.id} className={eveningIds.has(step.id) ? "evening-step" : ""}>
            {eveningIds.has(step.id) && "🌙 "}
            {stepAmounts.get(step.id)?.instruction ?? step.instruction}
            <StepUses uses={stepAmounts.get(step.id)?.uses ?? []} />
            <div className="muted">
              {step.ovenTempC !== undefined ? "🔥" : step.kind === "active" ? "🙌" : "⏳"}{" "}
              {formatDuration(step.durationMins)} · {step.kind === "active" ? "hands-on" : "waiting"}
              {step.ovenTempC !== undefined && ` · oven ${step.ovenTempC} °C`}
              {startsAfterText(step, index, steps)}
            </div>
          </li>
        ))}
      </ol>

      {recipe.notes && (
        <>
          <h2>Notes</h2>
          <p className="notes card">{recipe.notes}</p>
        </>
      )}

      <div className="row actions">
        <Link to={`/recipes/${recipe.id}/edit`} className="button">✏️ Edit</Link>
        <button type="button" className="danger" onClick={handleDelete}>🗑 Delete</button>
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
