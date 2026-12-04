// The merged shopping list for the bake day, with big tick-off buttons for the shop.
import { Link } from "react-router";
import { buildShoppingList, type ShoppingLine } from "../../domain/shopping";
import { formatAmount, formatTeaspoonsAsSpoons } from "../../domain/units";
import { useChosenBakes } from "./useChosenBakes";

function lineText(line: ShoppingLine): string {
  // Teaspoon totals show as real spoons: 4 tsp → "1 tbsp + 1 tsp"
  const amounts = line.totals.map((t) =>
    t.unit === "tsp" ? formatTeaspoonsAsSpoons(t.quantity) : formatAmount({ quantity: t.quantity, unit: t.unit }),
  );
  if (line.totals.length === 0) return line.item;
  const amountText = amounts.join(" + ");
  return `${amountText} ${line.item}${line.alsoUnmeasured ? " (+ a little extra)" : ""}`;
}

export function ShoppingPage() {
  const { bakes, bakeDay, update } = useChosenBakes();

  if (bakes === null) return <p className="empty">Loading…</p>;
  if (bakes.length === 0)
    return (
      <p className="empty card">
        Nothing on the list yet. <Link to="/bake-day">Pick your bakes</Link> 🧺
      </p>
    );

  const lines = buildShoppingList(bakes);
  const ticked = new Set(bakeDay.ticked);
  const doneCount = lines.filter((l) => ticked.has(l.key)).length;
  const allDone = doneCount === lines.length;

  const toggle = (key: string) =>
    update({ ticked: ticked.has(key) ? bakeDay.ticked.filter((k) => k !== key) : [...bakeDay.ticked, key] });

  // Unticked first, so what's left to find is always at the top.
  const ordered = [...lines].sort((a, b) => Number(ticked.has(a.key)) - Number(ticked.has(b.key)));

  return (
    <>
      <header className="hero">
        <h1>Shopping list 🛒</h1>
      </header>
      <p className="muted">
        For {bakes.map((b) => b.recipe.name).join(", ")}. <Link to="/bake-day">Change</Link>
      </p>

      <div className="progress" aria-label={`${doneCount} of ${lines.length} in the basket`}>
        <div className="progress-fill" style={{ width: `${(doneCount / lines.length) * 100}%` }} />
        <span>{allDone ? "All in the basket! 🎉" : `${doneCount} / ${lines.length} in the basket`}</span>
      </div>

      <ul className="shopping-list">
        {ordered.map((line) => (
          <li key={line.key}>
            <button
              type="button"
              className={`shop-item ${ticked.has(line.key) ? "ticked" : ""}`}
              onClick={() => toggle(line.key)}
            >
              <span className="tickbox">{ticked.has(line.key) ? "✓" : ""}</span>
              <span>
                <span className="shop-text">{lineText(line)}</span>
                <span className="muted small-text">{line.recipes.join(" · ")}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {doneCount > 0 && (
        <p className="center">
          <button type="button" className="ghost" onClick={() => update({ ticked: [] })}>
            Untick everything
          </button>
        </p>
      )}
    </>
  );
}
