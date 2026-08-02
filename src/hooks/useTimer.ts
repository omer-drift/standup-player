import { useCallback, useEffect, useRef, useState } from "react";
import { unlockTimerAudio } from "../lib/timerSounds";

export interface TimerState {
  duration: number;
  remaining: number;
  running: boolean;
  /** True once the countdown has passed zero (counting up as overtime). */
  overtime: boolean;
  /** True at or past zero — the speaker's slot is used up. */
  ended: boolean;
  /** True while the timer has not been started since the last reset. */
  idle: boolean;
  start: () => void;
  pause: () => void;
  toggle: () => void;
  /** Back to a full, un-started countdown for the current person. */
  stop: () => void;
  setDuration: (seconds: number) => void;
  /** Begin a fresh countdown for a new person, optionally already running. */
  resetFor: (autoStart: boolean) => void;
}

// Countdown timer that ticks once per second while running. It keeps going past
// zero into negative "overtime" so a speaker can see how far over they are.
export function useTimer(initialSeconds: number): TimerState {
  const [duration, setDurationState] = useState(initialSeconds);
  const [remaining, setRemaining] = useState(initialSeconds);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const intervalRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  runningRef.current = running;

  const clear = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!running) {
      clear();
      return;
    }
    clear();
    intervalRef.current = window.setInterval(() => setRemaining((r) => r - 1), 1000);
    return clear;
  }, [running, clear]);

  const start = useCallback(() => {
    void unlockTimerAudio();
    setStarted(true);
    setRunning(true);
  }, []);

  const pause = useCallback(() => setRunning(false), []);

  const toggle = useCallback(() => {
    if (!runningRef.current) void unlockTimerAudio();
    setRunning((r) => {
      if (!r) setStarted(true);
      return !r;
    });
  }, []);

  const stop = useCallback(() => {
    setRunning(false);
    setStarted(false);
    setRemaining(duration);
  }, [duration]);

  const setDuration = useCallback((seconds: number) => {
    setDurationState(seconds);
    // A duration edit is an explicit reset for the current speaker: show the
    // complete new slot and wait for Play.
    setRemaining(seconds);
    setRunning(false);
    setStarted(false);
  }, []);

  const resetFor = useCallback(
    (autoStart: boolean) => {
      setRemaining(duration);
      setRunning(autoStart);
      setStarted(autoStart);
    },
    [duration],
  );

  return {
    duration,
    remaining,
    running,
    overtime: remaining < 0,
    ended: remaining <= 0,
    idle: !started,
    start,
    pause,
    toggle,
    stop,
    setDuration,
    resetFor,
  };
}
