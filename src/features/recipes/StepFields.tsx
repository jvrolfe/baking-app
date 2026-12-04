// One step in the method section of the recipe form.
import type { TimeScaling } from "../../domain/types";
import type { StepDraft } from "./recipeDraft";

type Props = {
  step: StepDraft;
  number: number; // 1-based position, for display
  // Steps listed above this one. A step can only wait for earlier steps,
  // which means you can never make a loop (A waits for B waits for A).
  earlierSteps: StepDraft[];
  onChange: (changes: Partial<StepDraft>) => void;
  onRemove: () => void;
};

export function StepFields({ step, number, earlierSteps, onChange, onRemove }: Props) {
  const toggleAfter = (id: string) =>
    onChange({
      after: step.after.includes(id) ? step.after.filter((a) => a !== id) : [...step.after, id],
    });

  return (
    <fieldset className="step">
      <legend>Step {number}</legend>
      <textarea
        aria-label="Instruction"
        placeholder="What do you do?"
        rows={2}
        value={step.instruction}
        onChange={(e) => onChange({ instruction: e.target.value })}
      />
      <div className="row">
        <label>
          Minutes{" "}
          <input
            inputMode="numeric"
            className="short"
            value={step.durationMins}
            onChange={(e) => onChange({ durationMins: e.target.value })}
          />
        </label>
        <label>
          <input
            type="radio"
            name={`kind-${step.id}`}
            checked={step.kind === "active"}
            onChange={() => onChange({ kind: "active" })}
          />{" "}
          Hands-on
        </label>
        <label>
          <input
            type="radio"
            name={`kind-${step.id}`}
            checked={step.kind === "passive"}
            onChange={() => onChange({ kind: "passive" })}
          />{" "}
          Waiting
        </label>
      </div>
      <div className="row">
        <label>
          <input
            type="checkbox"
            checked={step.usesOven}
            // Oven steps are almost always waiting, so default to that.
            onChange={(e) => onChange({ usesOven: e.target.checked, ...(e.target.checked && { kind: "passive" }) })}
          />{" "}
          Uses the oven
        </label>
        {step.usesOven && (
          <>
            <input
              aria-label="Oven temperature"
              inputMode="numeric"
              className="short"
              value={step.ovenTemp}
              onChange={(e) => onChange({ ovenTemp: e.target.value })}
            />
            <select
              aria-label="Temperature unit"
              value={step.ovenTempUnit}
              onChange={(e) => onChange({ ovenTempUnit: e.target.value as "C" | "F" })}
            >
              <option value="C">°C</option>
              <option value="F">°F (convert)</option>
            </select>
          </>
        )}
      </div>
      <label className="muted">
        Bigger batch?{" "}
        <select
          value={step.timeScaling}
          onChange={(e) => onChange({ timeScaling: e.target.value as TimeScaling })}
        >
          <option value="fixed">same time</option>
          <option value="little">takes a bit longer</option>
          <option value="lot">takes a lot longer (per cookie/piece)</option>
        </select>
      </label>
      {earlierSteps.length > 0 && (
        <div className="row after">
          <span>Starts after:</span>
          {earlierSteps.map((earlier, i) => (
            <label key={earlier.id}>
              <input
                type="checkbox"
                checked={step.after.includes(earlier.id)}
                onChange={() => toggleAfter(earlier.id)}
              />{" "}
              step {i + 1}
            </label>
          ))}
        </div>
      )}
      <button type="button" className="remove" onClick={onRemove}>
        Remove step
      </button>
    </fieldset>
  );
}
