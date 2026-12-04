// The day planner: turns the bake day into a timed schedule with clock times.
import { Link } from "react-router";
import { kitForDay } from "../../domain/equipment";
import { scaleFactor } from "../../domain/scaling";
import { planBakes, shiftSchedule, type ScheduledItem } from "../../domain/scheduler";
import { formatDuration } from "../recipes/format";
import { recipeEmoji } from "../recipes/emoji";
import { useChosenBakes } from "./useChosenBakes";

// A soft colour per bake, so you can follow each one down the timeline.
const COLOURS = ["#ffb3c7", "#b8e0d2", "#ffd6a5", "#cdb4db", "#a2d2ff", "#fdffb6", "#caffbf", "#ffc6ff", "#bde0fe"];
const OVEN_COLOUR = "#ff9e7a";

/** "09:30" → 570 minutes after midnight */
const toMins = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
/** 570 → "09:30". Wraps past midnight. */
const toClock = (mins: number) => {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

export function PlannerPage() {
  const { bakes, bakeDay, update } = useChosenBakes();
  const settings = bakeDay.planner;
  const setSettings = (changes: Partial<typeof settings>) => update({ planner: { ...settings, ...changes } });

  if (bakes === null) return <p className="empty">Loading…</p>;
  if (bakes.length === 0)
    return (
      <p className="empty card">
        Nothing to plan yet. <Link to="/bake-day">Pick your bakes</Link> 🧺
      </p>
    );

  // Plan from minute 0, then slide the whole thing to the chosen start or finish time.
  const raw = planBakes(bakes, { preheatMins: settings.preheatMins, ovenTrays: settings.ovenTrays });
  const offset =
    settings.mode === "start" ? toMins(settings.time) : toMins(settings.time) - raw.totalMins;
  const schedule = shiftSchedule(raw, offset);
  const startMins = offset;
  const endMins = offset + raw.totalMins;
  const handsOnMins = raw.items.filter((i) => i.kind === "active").reduce((s, i) => s + i.end - i.start, 0);

  const kit = kitForDay(raw.items, bakes.map((b) => scaleFactor(b.recipe, b.targetQuantity)), settings.ovenTrays);

  const done = new Set(bakeDay.done);
  const toggleDone = (key: string) =>
    update({ done: done.has(key) ? bakeDay.done.filter((k) => k !== key) : [...bakeDay.done, key] });

  const colourOf = (item: ScheduledItem) => (item.bakeIndex < 0 ? OVEN_COLOUR : COLOURS[item.bakeIndex % COLOURS.length]);
  const emojiOf = (item: ScheduledItem) => (item.bakeIndex < 0 ? "🔥" : recipeEmoji(bakes[item.bakeIndex].recipe));

  return (
    <>
      <header className="hero">
        <h1>Plan my day ⏰</h1>
      </header>

      <section className="card planner-settings">
        <div className="segmented">
          <button type="button" className={settings.mode === "start" ? "on" : ""} onClick={() => setSettings({ mode: "start" })}>
            Start at
          </button>
          <button type="button" className={settings.mode === "readyBy" ? "on" : ""} onClick={() => setSettings({ mode: "readyBy" })}>
            All ready by
          </button>
        </div>
        <div className="row">
          <input type="time" value={settings.time} onChange={(e) => setSettings({ time: e.target.value })} />
          <label className="muted">
            Preheat{" "}
            <input
              type="number"
              className="short"
              min={0}
              value={settings.preheatMins}
              onChange={(e) => setSettings({ preheatMins: Math.max(0, Number(e.target.value) || 0) })}
            />{" "}
            min
          </label>
          <label className="muted">
            Oven fits{" "}
            <input
              type="number"
              className="short"
              min={1}
              value={settings.ovenTrays}
              onChange={(e) => setSettings({ ovenTrays: Math.max(1, Number(e.target.value) || 1) })}
            />{" "}
            trays
          </label>
        </div>
      </section>

      <section className="summary">
        <div><strong>{toClock(startMins)}</strong><span>start</span></div>
        <div><strong>{toClock(endMins)}</strong><span>all done</span></div>
        <div><strong>{formatDuration(handsOnMins)}</strong><span>hands-on</span></div>
      </section>

      <div className="legend">
        {bakes.map((b, i) => (
          <span key={b.recipe.id} className="chip" style={{ background: COLOURS[i % COLOURS.length] }}>
            {recipeEmoji(b.recipe)} {b.recipe.name}
          </span>
        ))}
      </div>

      <KitCard kit={kit} />

      <Gantt items={schedule.items} start={startMins} total={raw.totalMins} colourOf={colourOf} />

      <ol className="timeline">
        {schedule.items.map((item) => (
          <li key={item.key} className={done.has(item.key) ? "done" : ""}>
            <button type="button" className="timeline-item" onClick={() => toggleDone(item.key)}>
              <span className="time">{toClock(item.start)}</span>
              <span className="dot" style={{ background: colourOf(item) }}>{emojiOf(item)}</span>
              <span className="what">
                <span className="label">{item.label}</span>
                <span className="muted small-text">
                  {item.recipeName} · {formatDuration(item.end - item.start)} ·{" "}
                  {item.ovenTempC !== undefined
                    ? `🔥 ${item.ovenTempC} °C`
                    : item.kind === "active"
                      ? "🙌 hands-on"
                      : "⏳ waiting"}{" "}
                  · until {toClock(item.end)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="center muted small-text">Tap a step to tick it off as you go.</p>
    </>
  );
}

/** What to get out before you start, with how many of each you'll have in use at once. */
function KitCard({ kit }: { kit: ReturnType<typeof kitForDay> }) {
  return (
    <details className="card kit" open>
      <summary>
        <strong>🧰 Kit for the day</strong> <span className="muted small-text">a rough guide, read from the steps</span>
      </summary>
      <ul className="kit-list">
        {kit.map((line) => (
          <li key={line.equipment.id} title={line.recipes.join(", ")}>
            <span className="kit-emoji">{line.equipment.emoji}</span>
            <span>
              <strong>
                {line.needed} {line.needed === 1 ? line.equipment.name : line.equipment.plural}
              </strong>
              {line.note && <span className="muted small-text">{line.note}</span>}
              {line.withoutWashingUp > line.needed && (
                <span className="muted small-text">or {line.withoutWashingUp} if you don't wash up as you go</span>
              )}
            </span>
          </li>
        ))}
        <li>
          <span className="kit-emoji">⚖️</span>
          <span>
            <strong>Basics</strong>
            <span className="muted small-text">scales, measuring spoons, spatula, baking paper</span>
          </span>
        </li>
      </ul>
    </details>
  );
}

/** A small bar chart: one lane per bake (plus the oven), bars where each step happens. */
function Gantt({
  items,
  start,
  total,
  colourOf,
}: {
  items: ScheduledItem[];
  start: number;
  total: number;
  colourOf: (i: ScheduledItem) => string;
}) {
  if (total === 0) return null;
  const lanes = [...new Set(items.map((i) => i.bakeIndex))].sort((a, b) => a - b);
  // Hour marks along the top
  const firstHour = Math.ceil(start / 60) * 60;
  const hours: number[] = [];
  for (let h = firstHour; h <= start + total; h += 60) hours.push(h);

  return (
    <div className="gantt" aria-hidden="true">
      <div className="gantt-hours">
        {hours.map((h) => (
          <span key={h} style={{ left: `${((h - start) / total) * 100}%` }}>{toClock(h).slice(0, 2)}</span>
        ))}
      </div>
      {lanes.map((lane) => (
        <div key={lane} className="gantt-lane">
          {items
            .filter((i) => i.bakeIndex === lane)
            .map((i) => (
              <span
                key={i.key}
                className={`gantt-bar ${i.kind}`}
                title={i.label}
                style={{
                  left: `${((i.start - start) / total) * 100}%`,
                  width: `${Math.max(((i.end - i.start) / total) * 100, 0.8)}%`,
                  background: colourOf(i),
                }}
              />
            ))}
        </div>
      ))}
    </div>
  );
}
