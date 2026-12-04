// Building blocks for the Plan page, used for both the evening and the bake day.
import type { KitLine } from "../../domain/equipment";
import type { ScheduledItem } from "../../domain/scheduler";
import type { Ingredient } from "../../domain/types";
import { StepUses } from "../recipes/StepUses";
import { formatDuration } from "../recipes/format";

// A soft colour per bake, so you can follow each one down the timeline.
export const COLOURS = ["#ffb3c7", "#b8e0d2", "#ffd6a5", "#cdb4db", "#a2d2ff", "#fdffb6", "#caffbf", "#ffc6ff", "#bde0fe", "#e2ece9"];
export const OVEN_COLOUR = "#ff9e7a";

/** "09:30" → 570 minutes after midnight */
export const toMins = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** 570 → "09:30". Wraps past midnight. */
export const toClock = (mins: number) => {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

type TimelineProps = {
  items: ScheduledItem[];
  done: Set<string>;
  /** Keeps evening and day ticks apart, since both can have an item "0:s1" */
  keyPrefix: string;
  onToggle: (key: string) => void;
  colourOf: (item: ScheduledItem) => string;
  emojiOf: (item: ScheduledItem) => string;
  /** Steps that carry on overnight (shown as "leave overnight" instead of an end time) */
  overnight?: Set<string>;
  /** The step's text (amounts scaled) and what to weigh out for it */
  detailOf: (item: ScheduledItem) => { label: string; uses: Ingredient[] };
};

export function Timeline({ items, done, keyPrefix, onToggle, colourOf, emojiOf, overnight, detailOf }: TimelineProps) {
  return (
    <ol className="timeline">
      {items.map((item) => {
        const key = keyPrefix + item.key;
        const isOvernight = overnight?.has(item.key);
        const detail = detailOf(item);
        return (
          <li key={key} className={done.has(key) ? "done" : ""}>
            <button type="button" className="timeline-item" onClick={() => onToggle(key)}>
              <span className="time">{toClock(item.start)}</span>
              <span className="dot" style={{ background: colourOf(item) }}>{emojiOf(item)}</span>
              <span className="what">
                <span className="label">{detail.label}</span>
                <StepUses uses={detail.uses} />
                <span className="muted small-text">
                  {item.recipeName} ·{" "}
                  {isOvernight ? (
                    "🌙 leave overnight"
                  ) : (
                    <>
                      {formatDuration(item.end - item.start)} ·{" "}
                      {item.ovenTempC !== undefined
                        ? `🔥 ${item.ovenTempC} °C`
                        : item.kind === "active"
                          ? "🙌 hands-on"
                          : "⏳ waiting"}{" "}
                      · until {toClock(item.end)}
                    </>
                  )}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** What to get out before you start, with how many of each you'll have in use at once. */
export function KitCard({ kit, title }: { kit: KitLine[]; title: string }) {
  return (
    <details className="card kit" open>
      <summary>
        <strong>🧰 {title}</strong> <span className="muted small-text">a rough guide, read from the steps</span>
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
export function Gantt({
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
