import { useState } from "react";
import { Link } from "react-router";
import { STARTER_RECIPES } from "../../data/starterRecipes";
import { formatNumber } from "../../domain/units";
import { saveRecipe } from "../../storage/recipeStore";
import { recipeEmoji } from "./emoji";
import { useRecipes } from "./useRecipes";

export function RecipeListPage() {
  const { recipes, reload } = useRecipes();
  const [search, setSearch] = useState("");

  async function loadStarters() {
    // Fixed ids mean this adds missing ones and refreshes existing ones, never duplicates.
    for (const r of STARTER_RECIPES) await saveRecipe(r);
    reload();
  }

  const term = search.trim().toLowerCase();
  const shown = (recipes ?? []).filter(
    (r) => !term || r.name.toLowerCase().includes(term) || r.tags.some((t) => t.includes(term)),
  );

  return (
    <>
      <header className="hero">
        <h1>My recipes 🧁</h1>
        <Link to="/recipes/new" className="button primary">+ New</Link>
      </header>

      {recipes === null ? (
        <p className="empty">Warming up the oven… 🔥</p>
      ) : recipes.length === 0 ? (
        <div className="empty card">
          <p className="big-emoji">🥣</p>
          <p>No recipes yet!</p>
          <button type="button" className="primary" onClick={loadStarters}>
            ✨ Load my {STARTER_RECIPES.length} recipes
          </button>
        </div>
      ) : (
        <>
          <input
            className="search"
            type="search"
            placeholder="🔍 Search recipes or tags"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <ul className="recipe-grid">
            {shown.map((r) => (
              <li key={r.id}>
                <Link to={`/recipes/${r.id}`} className="recipe-card">
                  <span className="card-emoji">{recipeEmoji(r)}</span>
                  <span className="card-name">{r.name}</span>
                  <span className="muted">makes {formatNumber(r.yield.quantity)} {r.yield.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="center">
            <button type="button" className="ghost" onClick={loadStarters}>
              ↻ Reload my starter recipes
            </button>
          </p>
        </>
      )}
    </>
  );
}
