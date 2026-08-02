/** Visual urgency for the timer progress bar (pre-deadline only). */
export type UrgencyVisual = "none" | "warn" | "critical";

export type TimerSoundEvent =
  | { kind: "ping"; value: 20 | 10 }
  | { kind: "countdown"; value: number }
  | { kind: "gong" }
  | { kind: "boo"; value: number };

/** Seconds past deadline before the person-view red alarm starts. */
export const OVERTIME_ALARM_AFTER_SEC = 30;

/** Seconds past deadline before agenda cards start a continuous subtle shake. */
export const OVERTIME_SHAKE_AFTER_SEC = 0;

/** Seconds past deadline before the speaker earns the 💩 shame badge. */
export const OVERTIME_SHAME_AFTER_SEC = 60;

/**
 * Progress-bar urgency from remaining seconds.
 * Overtime keeps using the existing `is-over` styling.
 */
export function urgencyVisual(remaining: number): UrgencyVisual {
  if (remaining <= 0) return "none";
  if (remaining <= 5) return "critical";
  if (remaining <= 20) return "warn";
  return "none";
}

/**
 * True when the speaker is far enough past deadline for the shame-alarm wash.
 * Driven by remaining time so stop/reset/next person clear it automatically.
 */
export function overtimeAlarmActive(remaining: number): boolean {
  return remaining <= -OVERTIME_ALARM_AFTER_SEC;
}

/**
 * True when overtime has started (or is past the shake threshold) for card shake.
 * Clears automatically when remaining improves past the threshold (or next/stop).
 */
export function overtimeShakeActive(remaining: number): boolean {
  return remaining <= -OVERTIME_SHAKE_AFTER_SEC;
}

/**
 * True when overtime is long enough to award the session shame badge.
 * Cleared only by session reset — latching happens in the session hook.
 */
export function overtimeShameActive(remaining: number): boolean {
  return remaining <= -OVERTIME_SHAME_AFTER_SEC;
}

/**
 * Sound cues crossed while the clock moves from `prev` → `next`.
 * Empty when time resets/increases or does not move forward.
 */
export function soundEventsBetween(prev: number, next: number): TimerSoundEvent[] {
  if (next >= prev) return [];

  const events: TimerSoundEvent[] = [];

  if (prev > 20 && next <= 20) {
    events.push({ kind: "ping", value: 20 });
  }

  if (prev > 10 && next <= 10) {
    events.push({ kind: "ping", value: 10 });
  }

  for (let n = 5; n >= 1; n -= 1) {
    if (prev > n && next <= n) {
      events.push({ kind: "countdown", value: n });
    }
  }

  if (prev > 0 && next <= 0) {
    events.push({ kind: "gong" });
  }

  // Boo sample at −60s, −120s, −180s, … (each extra minute past deadline).
  for (let k = 1; k <= 10_000; k += 1) {
    const threshold = -60 * k;
    if (threshold < next) break;
    if (prev > threshold && next <= threshold) {
      events.push({ kind: "boo", value: k });
    }
  }

  return events;
}

/** Stable key so each threshold fires at most once per countdown. */
export function soundEventKey(event: TimerSoundEvent): string {
  switch (event.kind) {
    case "ping":
      return `ping:${event.value}`;
    case "countdown":
      return `countdown:${event.value}`;
    case "gong":
      return "gong";
    case "boo":
      return `boo:${event.value}`;
  }
}
