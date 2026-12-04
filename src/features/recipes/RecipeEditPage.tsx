// Used for both "add" (/recipes/new, no id) and "edit" (/recipes/:id/edit).
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import type { Recipe } from "../../domain/types";
import { getRecipe, saveRecipe } from "../../storage/recipeStore";
import { RecipeForm } from "./RecipeForm";
import { emptyDraft, recipeToDraft, type RecipeDraft } from "./recipeDraft";

export function RecipeEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [initial, setInitial] = useState<RecipeDraft | null>(id ? null : emptyDraft());
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    getRecipe(id).then((r) => (r ? setInitial(recipeToDraft(r)) : setNotFound(true)));
  }, [id]);

  async function handleSave(recipe: Recipe) {
    await saveRecipe(recipe);
    navigate(`/recipes/${recipe.id}`, { replace: true }); // replace: Back won't return to the form
  }

  if (notFound) return <p>Recipe not found.</p>;
  if (!initial) return <p>Loading…</p>;

  return (
    <>
      <h1>{id ? "Edit recipe" : "New recipe"}</h1>
      <RecipeForm initial={initial} onSave={handleSave} onCancel={() => navigate(-1)} />
    </>
  );
}
