"use client";

/** A row of pressed/unpressed buttons for one choice. */
export function Seg<T extends string | number>({
  label, value, options, onChange, disabled,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
  disabled?: (v: T) => boolean;
}) {
  return (
    <div className="grid gap-2">
      <span className="t-label">{label}</span>
      <div className="seg" role="group" aria-label={label}>
        {options.map(([v, text]) => (
          <button key={String(v)} type="button" aria-pressed={v === value} disabled={disabled?.(v)} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
