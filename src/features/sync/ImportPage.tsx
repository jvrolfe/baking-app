// Opened from a transfer link: shows what's in it and, once you confirm, replaces
// this device's recipes and bake day with it.
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { replaceAllRecipes } from "../../storage/recipeStore";
import { saveBakeDay } from "../bakeday/bakeDayStore";
import { decodeSnapshot, type Snapshot } from "./transfer";

export function ImportPage() {
  const { data } = useParams();
  const navigate = useNavigate();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!data) return;
    decodeSnapshot(data).then(setSnapshot, (e: Error) => setError(e.message));
  }, [data]);

  async function importIt() {
    if (!snapshot) return;
    await replaceAllRecipes(snapshot.recipes);
    saveBakeDay(snapshot.bakeDay);
    navigate("/", { replace: true }); // replace: Back won't offer to import again
  }

  if (error) return <p className="empty card">😕 {error}</p>;
  if (!snapshot) return <p className="empty">Unpacking…</p>;

  const sent = snapshot.exportedAt
    ? new Date(snapshot.exportedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })
    : "an earlier date";

  return (
    <section className="card center">
      <p className="big-emoji">📦</p>
      <h1>Copy to this device?</h1>
      <p>
        <strong>{snapshot.recipes.length} recipes</strong> and a bake day with{" "}
        <strong>{snapshot.bakeDay.choices.length} bakes</strong>, sent {sent}.
      </p>
      <p className="muted">This replaces the recipes and bake day on this device.</p>
      <div className="row" style={{ justifyContent: "center" }}>
        <button type="button" className="primary" onClick={importIt}>
          ✨ Yes, copy it here
        </button>
        <button type="button" onClick={() => navigate("/", { replace: true })}>
          No thanks
        </button>
      </div>
    </section>
  );
}
