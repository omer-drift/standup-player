import { useEffect, useRef } from "react";
import { playTimerSound, unlockTimerAudio } from "../lib/timerSounds";
import {
  soundEventKey,
  soundEventsBetween,
  urgencyVisual,
  type TimerSoundEvent,
  type UrgencyVisual,
} from "../lib/timerUrgency";

function dispatchSounds(events: TimerSoundEvent[], fired: Set<string>): void {
  for (const event of events) {
    const key = soundEventKey(event);
    if (fired.has(key)) continue;
    fired.add(key);
    playTimerSound(
      event.kind,
      event.kind === "ping" || event.kind === "countdown" || event.kind === "boo"
        ? event.value
        : undefined,
    );
  }
}

/**
 * Drives countdown cue sounds + returns the progress-bar urgency level.
 * Sounds fire once per threshold crossing while the timer is running.
 */
export function useTimerUrgency(remaining: number, running: boolean): UrgencyVisual {
  const prevRemainingRef = useRef<number | null>(null);
  const wasRunningRef = useRef(false);
  const firedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (running) void unlockTimerAudio();
  }, [running]);

  useEffect(() => {
    const prevRemaining = prevRemainingRef.current;
    const wasRunning = wasRunningRef.current;
    prevRemainingRef.current = remaining;
    wasRunningRef.current = running;

    if (prevRemaining === null) return;

    // Reset / duration change: clear fired markers, no cues.
    if (remaining > prevRemaining) {
      firedRef.current.clear();
      return;
    }

    if (!running) return;

    // Fresh start (or resume) sitting exactly on a cue second — e.g. a 20s slot.
    if (!wasRunning) {
      dispatchSounds(soundEventsBetween(remaining + 1, remaining), firedRef.current);
      return;
    }

    if (remaining === prevRemaining) return;

    dispatchSounds(soundEventsBetween(prevRemaining, remaining), firedRef.current);
  }, [remaining, running]);

  return urgencyVisual(remaining);
}
