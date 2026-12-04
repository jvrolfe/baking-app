// A − [number] + control for choosing how many to make.
type Props = {
  value: number;
  onChange: (value: number) => void;
  step?: number;
  label?: string;
};

export function QuantityStepper({ value, onChange, step = 1, label }: Props) {
  const set = (v: number) => onChange(Math.max(step, Math.round(v * 100) / 100));
  return (
    <span className="stepper">
      <button type="button" aria-label="Fewer" onClick={() => set(value - step)}>−</button>
      <input
        type="number"
        min={0}
        aria-label="How many"
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (n > 0) onChange(n);
        }}
      />
      <button type="button" aria-label="More" onClick={() => set(value + step)}>+</button>
      {label && <span className="stepper-label">{label}</span>}
    </span>
  );
}
