"use client";

import { useId } from "react";

const HALVES = Array.from({ length: 10 }, (_, i) => (i + 1) / 2);
const STAR = "polygon(50% 4%, 63% 37%, 98% 38%, 70% 60%, 80% 94%, 50% 74%, 20% 94%, 30% 60%, 2% 38%, 37% 37%)";

/** Ten radio buttons, each half a star wide. */
export function StarRating({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-muted">
        {value ? `Your rating: ${value} of 5` : "Your rating"}
      </legend>
      <div className="mt-2 flex items-center gap-4">
        <div className="flex">
          {HALVES.map((n) => {
            const right = Number.isInteger(n);
            return (
              <label
                key={n}
                className="relative block h-11 w-[22px] cursor-pointer overflow-hidden has-focus-visible:outline-2 has-focus-visible:outline-ink"
              >
                <input
                  type="radio"
                  className="sr-only"
                  name={name}
                  checked={value === n}
                  onChange={() => onChange(n)}
                  aria-label={`${n} of 5`}
                />
                <span
                  aria-hidden
                  className={`absolute top-0 h-11 w-11 ${right ? "right-0" : "left-0"} ${value && n <= value ? "bg-gold" : "bg-edge/50"}`}
                  style={{ clipPath: STAR }}
                />
              </label>
            );
          })}
        </div>
        {value && (
          <button type="button" className="link min-h-11" onClick={() => onChange(null)}>
            Clear
          </button>
        )}
      </div>
    </fieldset>
  );
}
