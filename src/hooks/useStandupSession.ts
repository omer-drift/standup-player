import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Person } from "../types";
import {
  createActionItemId,
  normalizeActionItemMessage,
  personDisplayName,
  type ActionItem,
} from "../lib/actionItems";
import { SegmentTimer } from "../lib/metrics";
import {
  clampTimerSeconds,
  loadSession,
  loadTimerPreset,
  saveSession,
  saveTimerPreset,
} from "../lib/storage";
import { overtimeShameActive } from "../lib/timerUrgency";
import { useTimer, type TimerState } from "./useTimer";

export interface StandupSession {
  /** Everyone still in the standup, in display order. */
  active: Person[];
  /** Removed from the standup (data-level skipped/OOO plus manual removals). */
  skipped: Person[];
  current: Person | null;
  currentIndex: number;
  /** True when the current speaker is the last one left to cover. */
  atLastPerson: boolean;
  doneIds: Set<string>;
  skippedIds: Set<string>;
  /** Speakers who crossed +60s overtime this session (shame badge). */
  overtimeShameIds: Set<string>;
  actionItems: ActionItem[];
  timer: TimerState;
  presetSeconds: number;
  next: () => void;
  prev: () => void;
  select: (id: string) => void;
  /** Explicitly mark an active person as covered. */
  markDone: (id: string) => void;
  /** Explicitly clear completion; reset the timer only for the current person. */
  reopen: (id: string) => void;
  skip: (id: string) => void;
  unskip: (id: string) => void;
  shuffle: () => void;
  moveTo: (id: string, targetIndex: number) => void;
  setTimerSeconds: (seconds: number) => void;
  addActionItem: (ownerId: string, message: string) => ActionItem | null;
  updateActionItem: (
    id: string,
    patch: { ownerId?: string; message?: string },
  ) => ActionItem | null;
  removeActionItem: (id: string) => void;
  personMs: () => Record<string, number>;
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function useStandupSession(
  people: Person[],
  briefId: string,
  trackingActive: boolean,
): StandupSession {
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  // Restore a previous session for this brief; otherwise seed from the data,
  // treating non-active people as already removed from the standup.
  const [orderIds, setOrderIds] = useState<string[]>(() => {
    const ids = people.map((p) => p.id);
    const stored = loadSession(briefId);
    if (!stored) return ids;
    const known = stored.order.filter((id) => ids.includes(id));
    return [...known, ...ids.filter((id) => !known.includes(id))];
  });
  const [skippedIds, setSkippedIds] = useState<Set<string>>(() => {
    const stored = loadSession(briefId);
    if (stored) return new Set(stored.skipped.filter((id) => people.some((p) => p.id === id)));
    return new Set(people.filter((p) => p.status !== "active").map((p) => p.id));
  });
  const [doneIds, setDoneIds] = useState<Set<string>>(() => {
    const stored = loadSession(briefId);
    if (stored) return new Set(stored.done.filter((id) => people.some((p) => p.id === id)));
    return new Set<string>();
  });
  const [currentId, setCurrentId] = useState<string | null>(() => {
    const stored = loadSession(briefId);
    return stored?.currentId ?? null;
  });
  const [actionItems, setActionItems] = useState<ActionItem[]>(() => {
    const stored = loadSession(briefId);
    return stored?.actionItems ?? [];
  });
  const [overtimeShameIds, setOvertimeShameIds] = useState<Set<string>>(() => {
    const stored = loadSession(briefId);
    if (stored) {
      return new Set(stored.overtimeShame.filter((id) => people.some((p) => p.id === id)));
    }
    return new Set<string>();
  });

  const [presetSeconds, setPresetSeconds] = useState<number>(() => loadTimerPreset());
  const timer = useTimer(presetSeconds);
  const timerRef = useRef(timer);
  timerRef.current = timer;

  const markOvertimeShame = useCallback((id: string) => {
    if (!id) return;
    setOvertimeShameIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const ordered = useMemo(
    () => orderIds.map((id) => byId.get(id)).filter((p): p is Person => Boolean(p)),
    [orderIds, byId],
  );
  const active = useMemo(() => ordered.filter((p) => !skippedIds.has(p.id)), [ordered, skippedIds]);
  const skipped = useMemo(() => ordered.filter((p) => skippedIds.has(p.id)), [ordered, skippedIds]);

  const resolvedCurrentId =
    currentId && !skippedIds.has(currentId) && byId.has(currentId)
      ? currentId
      : (active[0]?.id ?? null);
  const current = resolvedCurrentId ? (byId.get(resolvedCurrentId) ?? null) : null;
  const activeIds = useMemo(() => active.map((p) => p.id), [active]);
  const currentIndex = resolvedCurrentId ? activeIds.indexOf(resolvedCurrentId) : -1;
  const atLastPerson = currentIndex >= 0 && currentIndex === active.length - 1;

  // Wall-clock time per speaker, paused whenever the walker isn't on screen.
  const personTimer = useRef(new SegmentTimer());
  useEffect(() => {
    personTimer.current.mark(trackingActive ? resolvedCurrentId : null);
  }, [resolvedCurrentId, trackingActive]);

  // Latch shame once the active speaker crosses +60s overtime.
  useEffect(() => {
    if (!resolvedCurrentId) return;
    if (overtimeShameActive(timer.remaining)) {
      markOvertimeShame(resolvedCurrentId);
    }
  }, [resolvedCurrentId, timer.remaining, markOvertimeShame]);

  useEffect(() => {
    saveSession({
      briefId,
      order: orderIds,
      skipped: [...skippedIds],
      done: [...doneIds],
      currentId: resolvedCurrentId,
      actionItems,
      overtimeShame: [...overtimeShameIds],
    });
  }, [
    briefId,
    orderIds,
    skippedIds,
    doneIds,
    resolvedCurrentId,
    actionItems,
    overtimeShameIds,
  ]);

  const markDone = useCallback(
    (id: string) => {
      if (!byId.has(id) || skippedIds.has(id)) return;
      if (id === resolvedCurrentId && overtimeShameActive(timerRef.current.remaining)) {
        markOvertimeShame(id);
      }
      setDoneIds((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev);
        next.add(id);
        return next;
      });
    },
    [byId, skippedIds, resolvedCurrentId, markOvertimeShame],
  );

  const clearDone = useCallback((id: string) => {
    setDoneIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  // Moving on restarts the countdown, and keeps it running when the previous
  // speaker's timer was already running or had run out. Next/select auto-mark
  // the person being left as done only if their timer was actually started.
  const goTo = useCallback(
    (id: string | null, options?: { markLeavingDone?: boolean }) => {
      if (!id || id === resolvedCurrentId) return;
      const t = timerRef.current;
      if (resolvedCurrentId && overtimeShameActive(t.remaining)) {
        markOvertimeShame(resolvedCurrentId);
      }
      if (options?.markLeavingDone && resolvedCurrentId && !t.idle) {
        markDone(resolvedCurrentId);
      }
      const autoStart = t.running || t.ended;
      setCurrentId(id);
      t.resetFor(autoStart);
    },
    [resolvedCurrentId, markDone, markOvertimeShame],
  );

  const next = useCallback(() => {
    const target = activeIds[currentIndex + 1];
    if (target) goTo(target, { markLeavingDone: true });
  }, [activeIds, currentIndex, goTo]);

  const prev = useCallback(() => {
    goTo(activeIds[currentIndex - 1] ?? null);
  }, [activeIds, currentIndex, goTo]);

  const select = useCallback((id: string) => goTo(id, { markLeavingDone: true }), [goTo]);

  const reopen = useCallback(
    (id: string) => {
      if (!byId.has(id) || skippedIds.has(id)) return;
      clearDone(id);
      if (id === resolvedCurrentId) {
        timerRef.current.resetFor(false);
      }
    },
    [byId, skippedIds, clearDone, resolvedCurrentId],
  );

  const skip = useCallback(
    (id: string) => {
      clearDone(id);
      setSkippedIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
      if (id === resolvedCurrentId) {
        const target = activeIds[currentIndex + 1] ?? activeIds[currentIndex - 1] ?? null;
        const t = timerRef.current;
        if (target) {
          setCurrentId(target);
          t.resetFor(t.running || t.ended);
        } else {
          t.stop();
        }
      }
    },
    [resolvedCurrentId, activeIds, currentIndex, clearDone],
  );

  const unskip = useCallback(
    (id: string) => {
      clearDone(id);
      setSkippedIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    },
    [clearDone],
  );

  const shuffle = useCallback(() => {
    setOrderIds((prev) => {
      const activeNow = prev.filter((id) => !skippedIds.has(id));
      const skippedNow = prev.filter((id) => skippedIds.has(id));
      return [...shuffled(activeNow), ...skippedNow];
    });
  }, [skippedIds]);

  const moveTo = useCallback(
    (id: string, targetIndex: number) => {
      setOrderIds((prev) => {
        const activeNow = prev.filter((i) => !skippedIds.has(i));
        const skippedNow = prev.filter((i) => skippedIds.has(i));
        const from = activeNow.indexOf(id);
        if (from === -1) return prev;
        activeNow.splice(from, 1);
        const to = Math.max(0, Math.min(activeNow.length, targetIndex));
        activeNow.splice(to, 0, id);
        return [...activeNow, ...skippedNow];
      });
    },
    [skippedIds],
  );

  const setTimerSeconds = useCallback((seconds: number) => {
    const clamped = clampTimerSeconds(seconds);
    setPresetSeconds(clamped);
    saveTimerPreset(clamped);
    timerRef.current.setDuration(clamped);
  }, []);

  const addActionItem = useCallback(
    (ownerId: string, message: string): ActionItem | null => {
      const owner = byId.get(ownerId);
      const normalized = normalizeActionItemMessage(message);
      if (!owner || !normalized) return null;
      const item: ActionItem = {
        id: createActionItemId(),
        message: normalized,
        ownerId: owner.id,
        ownerName: personDisplayName(owner),
        createdAt: new Date().toISOString(),
      };
      setActionItems((prev) => [...prev, item]);
      return item;
    },
    [byId],
  );

  const updateActionItem = useCallback(
    (id: string, patch: { ownerId?: string; message?: string }): ActionItem | null => {
      const current = actionItems.find((item) => item.id === id);
      if (!current) return null;

      let next = current;
      if (patch.message !== undefined) {
        const normalized = normalizeActionItemMessage(patch.message);
        if (!normalized) return null;
        next = { ...next, message: normalized };
      }
      if (patch.ownerId !== undefined) {
        const owner = byId.get(patch.ownerId);
        if (!owner) return null;
        next = {
          ...next,
          ownerId: owner.id,
          ownerName: personDisplayName(owner),
        };
      }

      setActionItems((prev) => prev.map((item) => (item.id === id ? next : item)));
      return next;
    },
    [actionItems, byId],
  );

  const removeActionItem = useCallback((id: string) => {
    setActionItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const personMs = useCallback(() => personTimer.current.snapshot(), []);

  return {
    active,
    skipped,
    current,
    currentIndex,
    atLastPerson,
    doneIds,
    skippedIds,
    overtimeShameIds,
    actionItems,
    timer,
    presetSeconds,
    next,
    prev,
    select,
    markDone,
    reopen,
    skip,
    unskip,
    shuffle,
    moveTo,
    setTimerSeconds,
    addActionItem,
    updateActionItem,
    removeActionItem,
    personMs,
  };
}
