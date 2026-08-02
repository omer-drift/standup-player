import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Square } from "lucide-react";
import type { TimerState } from "../hooks/useTimer";
import { useTimerUrgency } from "../hooks/useTimerUrgency";
import { DEFAULT_TIMER_SECONDS } from "../lib/storage";

interface Props {
  timer: TimerState;
  onChangeSeconds: (seconds: number) => void;
}

export function formatClock(seconds: number): string {
  const abs = Math.abs(seconds);
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  const body = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return seconds < 0 ? `+${body}` : body;
}

/** Accepts "m:ss" (or "mm:ss") and bare seconds. Returns null when unparseable. */
export function parseClock(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const match = /^(\d{1,2}):([0-5]?\d)$/.exec(trimmed);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function PanelTimer({ timer, onChangeSeconds }: Props) {
  const { remaining, running, overtime, idle, duration } = timer;
  const urgency = useTimerUrgency(remaining, running);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const beginEdit = () => {
    setDraft(formatClock(duration));
    setEditing(true);
  };

  const commit = () => {
    const parsed = parseClock(draft);
    if (parsed !== null) onChangeSeconds(parsed);
    setEditing(false);
  };

  const pct = Math.max(0, Math.min(1, remaining / Math.max(1, duration)));
  const urgencyClass =
    urgency === "warn" ? " is-warn" : urgency === "critical" ? " is-critical" : "";

  return (
    <div
      className={`panel-timer${overtime ? " is-over" : ""}${running ? " is-running" : ""}${idle ? " is-idle" : ""}${urgencyClass}`}
    >
      <div className="panel-timer__row">
        {editing ? (
          <input
            ref={inputRef}
            className="panel-timer__input"
            value={draft}
            aria-label="Time per person (m:ss)"
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") commit();
              if (e.key === "Escape") setEditing(false);
            }}
          />
        ) : (
          <button
            className="panel-timer__clock"
            onClick={beginEdit}
            title="Click to change the time per person"
            aria-label={`Time per person ${formatClock(duration)}. Click to edit.`}
          >
            {formatClock(remaining)}
          </button>
        )}

        <button
          className="panel-timer__btn"
          onClick={timer.toggle}
          aria-label={running ? "Pause timer" : "Start timer"}
        >
          {running ? <Pause size={14} /> : <Play size={14} />}
        </button>
        <button
          className="panel-timer__btn"
          onClick={timer.stop}
          disabled={idle && remaining === duration}
          aria-label="Stop and reset timer"
        >
          <Square size={13} />
        </button>

        <button
          className="panel-timer__btn panel-timer__btn--end"
          onClick={() => onChangeSeconds(DEFAULT_TIMER_SECONDS)}
          aria-label={`Reset to the default ${formatClock(DEFAULT_TIMER_SECONDS)} per person`}
          title="Reset to default (01:00)"
        >
          <RotateCcw size={14} />
        </button>
      </div>

      <span className="panel-timer__track" aria-hidden>
        <span className="panel-timer__fill" style={{ transform: `scaleX(${pct})` }} />
      </span>
    </div>
  );
}
