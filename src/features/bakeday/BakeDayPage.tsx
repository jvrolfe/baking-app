// Pick which recipes you're making and how many of each.
import { Link } from "react-router";
import { QuantityStepper } from "../../components/QuantityStepper";
import { recipeEmoji } from "../recipes/emoji";
import { useRecipes } from "../recipes/useRecipes";
import { useBakeDay } from "./bakeDayStore";

export function BakeDayPage() {
  const { recipes } = useRecipes();
  const [bakeDay, update] = useBakeDay();

  if (recipes === null) return <p className="empty">Loading…</p>;
  if (recipes.length === 0)
    return (
      <p className="empty card">
        No recipes yet. <Link to="/">Add or load some first</Link> 🥣
      </p>
    );

  const quantityOf = (id: string) => bakeDay.choices.find((c) => c.recipeId === id)?.quantity;

  function toggle(id: string, defaultQuantity: number) {
    const chosen = quantityOf(id) !== undefined;
    update({
      choices: chosen
        ? bakeDay.choices.filter((c) => c.recipeId !== id)
        : [...bakeDay.choices, { recipeId: id, quantity: defaultQuantity }],
    });
  }

  function setQuantity(id: string, quantity: number) {
    update({ choices: bakeDay.choices.map((c) => (c.recipeId === id ? { ...c, quantity } : c)) });
  }

  function toggleEvening(id: string) {
    update({ choices: bakeDay.choices.map((c) => (c.recipeId === id ? { ...c, evening: !c.evening } : c)) });
  }

  const count = bakeDay.choices.length;

  return (
    <>
      <header className="hero">
        <h1>Bake day 🧺</h1>
      </header>
      <p className="muted">Tap the bakes you're making, then set how many of each.</p>

      <ul className="pick-list">
        {recipes.map((r) => {
          const quantity = quantityOf(r.id);
          const chosen = quantity !== undefined;
          const evening = !!bakeDay.choices.find((c) => c.recipeId === r.id)?.evening;
          return (
            <li key={r.id} className={`pick card ${chosen ? "chosen" : ""}`}>
              <button type="button" className="pick-toggle" onClick={() => toggle(r.id, r.yield.quantity)}>
                <span className="tickbox">{chosen ? "✓" : ""}</span>
                <span className="card-emoji">{recipeEmoji(r)}</span>
                <span className="card-name">{r.name}</span>
              </button>
              {chosen && (
                <QuantityStepper value={quantity} onChange={(q) => setQuantity(r.id, q)} label={r.yield.label} />
              )}
              {chosen && (
                <button
                  type="button"
                  className={`evening-toggle ${evening ? "on" : ""}`}
                  aria-pressed={evening}
                  onClick={() => toggleEvening(r.id)}
                >
                  {/* Recipes with a prep point get started the night before; others are baked in full. */}
                  {r.makeAhead
                    ? evening ? "🌙 Starting the evening before" : "🌙 Start the evening before?"
                    : evening ? "🌙 Baking it the evening before" : "🌙 Bake it the evening before?"}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {count > 0 && (
        <div className="sticky-actions">
          <span className="muted">{count} bake{count === 1 ? "" : "s"} picked</span>
          <Link to="/shopping" className="button">🛒 Shopping list</Link>
          <Link to="/plan" className="button primary">⏰ Plan my day</Link>
        </div>
      )}
    </>
  );
}
