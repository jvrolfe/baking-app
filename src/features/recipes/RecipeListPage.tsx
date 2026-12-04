import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Recipe } from "../../domain/types";
import { listRecipes } from "../../storage/recipeStore";
import { formatNumber } from "../../domain/units";

export function RecipeListPage() {
  // null = still loading; [] = loaded but empty
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);

  // Runs once when the page first shows. The empty [] means "no dependencies, don't re-run".
  useEffect(() => {
    listRecipes().then(setRecipes);
  }, []);

  return (
    <>
      <div className="row page-head">
        <h1>Recipes</h1>
        <Link to="/recipes/new" className="button primary">+ Add recipe</Link>
      </div>
      {recipes === null ? (
        <p>Loading…</p>
      ) : recipes.length === 0 ? (
        <p>No recipes yet. Add your first one.</p>
      ) : (
        <ul className="recipe-list">
          {recipes.map((r) => (
            <li key={r.id}>
              <Link to={`/recipes/${r.id}`}>{r.name}</Link>
              <span className="muted">
                {" "}makes {formatNumber(r.yield.quantity)} {r.yield.label}
                {r.tags.length > 0 && ` · ${r.tags.join(", ")}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
