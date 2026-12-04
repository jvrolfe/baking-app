// The planner: turns the bake day into timed schedules with clock times.
// If any bakes start the evening before, there are two sessions: 🌙 evening and ☀️ the day.
import { Link } from "react-router";
import { kitForDay } from "../../domain/equipment";
import { planWithEvening, type Session } from "../../domain/makeAhead";
import { scaleFactor } from "../../domain/scaling";
import { shiftSchedule, type ScheduledItem } from "../../domain/scheduler";
import { amountsByStep, scaleAmountsInText } from "../../domain/stepIngredients";
import { formatDuration } from "../recipes/format";
import { recipeEmoji } from "../recipes/emoji";
import { COLOURS, Gantt, KitCard, OVEN_COLOUR, Timeline, toClock, toMins } from "./planParts";
import { useChosenBakes } from "./useChosenBakes";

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

  const options = { preheatMins: settings.preheatMins, ovenTrays: settings.ovenTrays };
  const plan = planWithEvening(bakes, options);

  const done = new Set(bakeDay.done);
  const toggleDone = (key: string) =>
    update({ done: done.has(key) ? bakeDay.done.filter((k) => k !== key) : [...bakeDay.done, key] });

  // What to weigh out at each step, per chosen bake (keyed by step id)
  const amounts = bakes.map((b) => amountsByStep(b.recipe, b.targetQuantity));

  // Colours and emoji follow the chosen bake, so the fudge is the same colour in both sessions.
  const lookups = (session: Session) => ({
    colourOf: (item: ScheduledItem) =>
      item.bakeIndex < 0 ? OVEN_COLOUR : COLOURS[session.origin[item.bakeIndex] % COLOURS.length],
    emojiOf: (item: ScheduledItem) =>
      item.bakeIndex < 0 ? "🔥" : recipeEmoji(bakes[session.origin[item.bakeIndex]].recipe),
    // Item keys look like "0:<step id>"; the label may end in " (2 rounds)", so scale the label itself.
    detailOf: (item: ScheduledItem) => {
      if (item.bakeIndex < 0) return { label: item.label, uses: [] }; // preheat
      const bake = bakes[session.origin[item.bakeIndex]];
      const stepId = item.key.slice(item.key.indexOf(":") + 1);
      return {
        label: scaleAmountsInText(item.label, scaleFactor(bake.recipe, bake.targetQuantity)),
        uses: amounts[session.origin[item.bakeIndex]].get(stepId)?.uses ?? [],
      };
    },
  });
  const kitFor = (session: Session) =>
    kitForDay(
      session.schedule.items,
      session.origin.map((i) => scaleFactor(bakes[i].recipe, bakes[i].targetQuantity)),
      settings.ovenTrays,
    );

  // The day: from a start time, or backwards from a ready-by time.
  const dayRaw = plan.day.schedule;
  const dayOffset = settings.mode === "start" ? toMins(settings.time) : toMins(settings.time) - dayRaw.totalMins;
  const day = shiftSchedule(dayRaw, dayOffset);
  const dayHandsOn = dayRaw.items.filter((i) => i.kind === "active").reduce((s, i) => s + i.end - i.start, 0);

  const numberInput = (value: number, min: number, onChange: (n: number) => void) => (
    <input
      type="number"
      className="short"
      min={min}
      value={value}
      onChange={(e) => onChange(Math.max(min, Number(e.target.value) || min))}
    />
  );

  return (
    <>
      <header className="hero">
        <h1>Plan my day ⏰</h1>
      </header>

      <section className="card planner-settings">
        <div className="row">
          <label className="muted">Preheat {numberInput(settings.preheatMins, 0, (n) => setSettings({ preheatMins: n }))} min</label>
          <label className="muted">Oven fits {numberInput(settings.ovenTrays, 1, (n) => setSettings({ ovenTrays: n }))} trays</label>
        </div>
      </section>

      <div className="legend">
        {bakes.map((b, i) => (
          <span key={b.recipe.id} className="chip" style={{ background: COLOURS[i % COLOURS.length] }}>
            {recipeEmoji(b.recipe)} {b.recipe.name}
            {b.evening && " 🌙"}
          </span>
        ))}
      </div>

      {plan.evening && (() => {
        const evening = plan.evening;
        const start = toMins(settings.eveningStart);
        const shifted = shiftSchedule(evening.schedule, start);
        const handsOn = evening.schedule.items.filter((i) => i.kind === "active").reduce((s, i) => s + i.end - i.start, 0);
        return (
          <section className="session evening">
            <h2 className="session-head">🌙 The evening before</h2>
            <div className="row">
              <label className="muted">
                Start at{" "}
                <input type="time" value={settings.eveningStart} onChange={(e) => setSettings({ eveningStart: e.target.value })} />
              </label>
            </div>
            <section className="summary">
              <div><strong>{toClock(start)}</strong><span>start</span></div>
              <div><strong>{toClock(start + evening.doneBy)}</strong><span>done for the night</span></div>
              <div><strong>{formatDuration(handsOn)}</strong><span>hands-on</span></div>
            </section>
            <KitCard kit={kitFor(evening)} title="Kit for the evening" />
            <Timeline
              items={shifted.items}
              done={done}
              keyPrefix="eve:"
              onToggle={toggleDone}
              overnight={evening.overnight}
              {...lookups(evening)}
            />
          </section>
        );
      })()}

      <section className="session">
        {plan.evening && <h2 className="session-head">☀️ Bake day</h2>}
        <div className="segmented">
          <button type="button" className={settings.mode === "start" ? "on" : ""} onClick={() => setSettings({ mode: "start" })}>
            Start at
          </button>
          <button type="button" className={settings.mode === "readyBy" ? "on" : ""} onClick={() => setSettings({ mode: "readyBy" })}>
            All ready by
          </button>
        </div>{" "}
        <input type="time" value={settings.time} onChange={(e) => setSettings({ time: e.target.value })} />

        {dayRaw.items.length === 0 ? (
          <p className="empty">Nothing left for the day: it's all done the evening before! 🎉</p>
        ) : (
          <>
            <section className="summary">
              <div><strong>{toClock(dayOffset)}</strong><span>start</span></div>
              <div><strong>{toClock(dayOffset + dayRaw.totalMins)}</strong><span>all done</span></div>
              <div><strong>{formatDuration(dayHandsOn)}</strong><span>hands-on</span></div>
            </section>
            <KitCard kit={kitFor(plan.day)} title="Kit for the day" />
            <Gantt items={day.items} start={dayOffset} total={dayRaw.totalMins} colourOf={lookups(plan.day).colourOf} />
            <Timeline items={day.items} done={done} keyPrefix="day:" onToggle={toggleDone} {...lookups(plan.day)} />
          </>
        )}
      </section>
      <p className="center muted small-text">Tap a step to tick it off as you go.</p>
    </>
  );
}
