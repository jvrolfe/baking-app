// The merged shopping list for the bake day, with big tick-off buttons for the shop.
import { Link } from "react-router";
import { CATEGORY_ORDER } from "../../domain/categories";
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

  // Group into sections in aisle order; within each, unticked first so what's left is at the top.
  const sections = CATEGORY_ORDER.map((category) => ({
    category,
    lines: lines
      .filter((l) => l.category.id === category.id)
      .sort((a, b) => Number(ticked.has(a.key)) - Number(ticked.has(b.key))),
  })).filter((s) => s.lines.length > 0);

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

      {sections.map(({ category, lines: sectionLines }) => {
        const left = sectionLines.filter((l) => !ticked.has(l.key)).length;
        return (
          <section key={category.id} className={`shop-section ${left === 0 ? "section-done" : ""}`}>
            <h2 className="section-head">
              <span>{category.emoji} {category.name}</span>
              <span className="chip">{left === 0 ? "done ✓" : `${left} to get`}</span>
            </h2>
            <ul className="shopping-list">
              {sectionLines.map((line) => (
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
          </section>
        );
      })}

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
