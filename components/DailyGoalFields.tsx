"use client";

import { useState } from "react";

export function DailyGoalFields({ minimum, target }: { minimum: number; target: number }) {
  const [min, setMin] = useState(minimum);
  const [max, setMax] = useState(Math.max(minimum, target));

  return (
    <>
      <label>
        At least
        <input
          name="daily_signal_goal_min"
          type="number"
          min="0"
          max="20"
          value={min}
          onChange={(event) => {
            const next = Number(event.target.value);
            setMin(next);
            if (Number.isFinite(next) && next > max) setMax(next);
          }}
        />
        <span>good signals</span>
      </label>
      <label>
        Aim for
        <input
          name="daily_signal_goal_max"
          type="number"
          min={Math.max(1, min)}
          max="50"
          value={max}
          onChange={(event) => setMax(Math.max(min, Number(event.target.value)))}
        />
        <span>never lower than “At least”</span>
      </label>
    </>
  );
}
