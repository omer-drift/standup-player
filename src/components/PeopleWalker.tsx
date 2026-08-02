import { useCallback, useMemo, useState } from "react";
import type { Scope } from "../types";
import { sortAgenda } from "../lib/sort";
import { overtimeAlarmActive, overtimeShakeActive } from "../lib/timerUrgency";
import { useKeyboard } from "../hooks/useKeyboard";
import type { StandupSession } from "../hooks/useStandupSession";
import { StandupPanel } from "./StandupPanel";
import { AgendaCard } from "./AgendaCard";

interface Props {
  session: StandupSession;
  scopeMap: Map<string, Scope>;
  blockerScopeKeys: Set<string>;
  keyboardEnabled: boolean;
  /** Cover the last speaker and open the end-of-standup confirmation. */
  onFinish: () => void;
}

export function PeopleWalker({
  session,
  scopeMap,
  blockerScopeKeys,
  keyboardEnabled,
  onFinish,
}: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const { current, active, currentIndex, atLastPerson, timer } = session;

  const onNext = useCallback(() => {
    if (atLastPerson) onFinish();
    else session.next();
  }, [atLastPerson, onFinish, session]);

  const keys = useMemo(
    () => ({
      ArrowRight: onNext,
      " ": onNext,
      n: onNext,
      ArrowLeft: session.prev,
      p: session.prev,
      s: () => {
        if (current) session.skip(current.id);
      },
      t: timer.toggle,
    }),
    [session, current, onNext, timer.toggle],
  );
  useKeyboard(keys, keyboardEnabled);

  const agenda = useMemo(
    () => (current ? sortAgenda(current.agenda, blockerScopeKeys) : []),
    [current, blockerScopeKeys],
  );

  if (active.length === 0 && !current) {
    return (
      <section className="walker walker--empty">
        <StandupPanel
          session={session}
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((v) => !v)}
          onFinish={onFinish}
        />
        <div className="walker__main">
          <p className="empty-note">
            {session.skipped.length > 0
              ? "Everyone has been removed from the standup."
              : "No people in this brief."}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="walker">
      <StandupPanel
        session={session}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((v) => !v)}
        onFinish={onFinish}
      />

      <div className="walker__main">
        {current && (
          <div
            className={[
              "walker__center",
              overtimeAlarmActive(timer.remaining) ? "is-overtime-alarm" : "",
              overtimeShakeActive(timer.remaining) ? "is-overtime-shake" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            key={current.id}
          >
            <header className="speaker">
              <div className="speaker__idline">
                <span className="speaker__index">
                  {currentIndex + 1} / {active.length}
                </span>
                {current.role && <span className="speaker__role">{current.role}</span>}
              </div>
              <h2 className="speaker__name">{current.displayName || current.name}</h2>
              {current.opener && <p className="speaker__opener">{current.opener}</p>}
            </header>

            {agenda.length === 0 ? (
              <p className="empty-note">Nothing on the agenda today.</p>
            ) : (
              <div className="agenda">
                {agenda.map((item, i) => (
                  <AgendaCard
                    key={item.id}
                    item={item}
                    scope={scopeMap.get(item.scope)}
                    style={{ animationDelay: `${i * 55}ms` }}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
