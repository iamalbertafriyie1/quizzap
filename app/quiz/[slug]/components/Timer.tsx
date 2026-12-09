// app/quiz/[slug]/components/Timer.tsx
"use client";

// Renders and ticks down the countdown, calling onTimeUp to trigger
// auto-submission. Isolated so its interval logic doesn't entangle with
// the rest of the page's state.
//
// Derives secondsLeft from wall-clock time (startedAt + durationMinutes)
// rather than decrementing a counter on each tick. Two reasons:
//   1. A backgrounded tab throttles timers, so a naive per-tick decrement
//      drifts behind real elapsed time — recomputing from Date.now() each
//      tick keeps it accurate regardless of how late a tick actually fires.
//   2. QuizFlow can restore an in-progress attempt after a reload (see its
//      sessionStorage persistence) with the *original* startedAt — this
//      component must then show the real remaining time, not a fresh full
//      countdown from durationMinutes.

import { useEffect, useState } from "react";

export interface TimerProps {
  startedAt: string;
  durationMinutes: number;
  onTimeUp: () => void;
}

function computeSecondsLeft(
  startedAt: string,
  durationMinutes: number,
): number {
  const deadline = new Date(startedAt).getTime() + durationMinutes * 60_000;
  return Math.max(0, Math.round((deadline - Date.now()) / 1000));
}

export default function Timer({
  startedAt,
  durationMinutes,
  onTimeUp,
}: TimerProps) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    computeSecondsLeft(startedAt, durationMinutes),
  );

  useEffect(() => {
    if (secondsLeft <= 0) {
      onTimeUp();
      return;
    }
    const id = setTimeout(() => {
      setSecondsLeft(computeSecondsLeft(startedAt, durationMinutes));
    }, 1000);
    return () => clearTimeout(id);
  }, [secondsLeft, startedAt, durationMinutes, onTimeUp]);

  const mm = Math.floor(secondsLeft / 60)
    .toString()
    .padStart(2, "0");
  const ss = (secondsLeft % 60).toString().padStart(2, "0");
  const isLow = secondsLeft <= 60;

  return (
    <div
      className={`timer${isLow ? " timer-warning" : ""}`}
    >{`${mm}:${ss}`}</div>
  );
}
