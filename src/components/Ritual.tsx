import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Flag, FolderInput, Keyboard, ListChecks, Sparkles, Users } from "lucide-react";
import type { DailyBrief, Phase, Scope } from "../types";
import { sortSections, sortPeople } from "../lib/sort";
import { SegmentTimer, buildMetadata, type StandupMetadata } from "../lib/metrics";
import type { SlackPreset } from "../lib/storage";
import { useKeyboard } from "../hooks/useKeyboard";
import { useStandupSession } from "../hooks/useStandupSession";
import { ActionItemsDialog } from "./ActionItemsDialog";
import { InsightsPhase } from "./InsightsPhase";
import { PeopleWalker } from "./PeopleWalker";
import { EndStandupDialog } from "./EndStandupDialog";
import { Footer } from "./Footer";

interface Props {
  brief: DailyBrief;
  phase: Phase;
  onPhaseChange: (phase: Phase) => void;
  onOpenLoad: () => void;
  onOpenShortcuts: () => void;
  onOpenSlackConfig: () => void;
  slackPreset: SlackPreset | null;
  onEnd: () => void;
  modalOpen: boolean;
}

export function Ritual({
  brief,
  phase,
  onPhaseChange,
  onOpenLoad,
  onOpenShortcuts,
  onOpenSlackConfig,
  slackPreset,
  onEnd,
  modalOpen,
}: Props) {
  const sections = useMemo(() => sortSections(brief.insights), [brief.insights]);
  const people = useMemo(() => sortPeople(brief.people), [brief.people]);

  const [endMeta, setEndMeta] = useState<StandupMetadata | null>(null);
  const [actionItemsOpen, setActionItemsOpen] = useState(false);
  const trackingPaused = modalOpen || endMeta !== null || actionItemsOpen;
  const session = useStandupSession(
    people,
    brief.meta.id,
    phase === "people" && !trackingPaused,
  );

  // Wall-clock accounting for the recap.
  const phaseTimer = useRef(new SegmentTimer());
  const sectionTimer = useRef(new SegmentTimer());
  useEffect(() => {
    phaseTimer.current.mark(trackingPaused ? null : phase);
  }, [phase, trackingPaused]);

  const onSectionChange = useCallback(
    (id: string | null) => {
      sectionTimer.current.mark(phase === "insights" && !trackingPaused ? id : null);
    },
    [phase, trackingPaused],
  );
  useEffect(() => {
    if (phase !== "insights" || trackingPaused) sectionTimer.current.mark(null);
  }, [phase, trackingPaused]);

  const scopeMap = useMemo(() => {
    const map = new Map<string, Scope>();
    for (const scope of brief.scopes) map.set(scope.key, scope);
    return map;
  }, [brief.scopes]);

  const blockerScopeKeys = useMemo(() => {
    const set = new Set<string>();
    for (const scope of brief.scopes) {
      if (scope.key === "blocker" || scope.color === "red") set.add(scope.key);
    }
    return set;
  }, [brief.scopes]);

  const dateLabel = useMemo(() => {
    const d = new Date(`${brief.meta.date}T00:00:00`);
    if (Number.isNaN(d.getTime())) return brief.meta.date;
    return d.toLocaleDateString(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric",
    });
  }, [brief.meta.date]);

  // `extraDoneIds` covers people marked done in the same event that opens the
  // recap, whose state update has not been applied to `session.doneIds` yet.
  const requestEnd = useCallback(
    (extraDoneIds?: readonly string[]) => {
      const doneIds = extraDoneIds?.length
        ? new Set([...session.doneIds, ...extraDoneIds])
        : session.doneIds;
      setActionItemsOpen(false);
      setEndMeta(
        buildMetadata({
          brief,
          people,
          sectionMs: sectionTimer.current.snapshot(),
          personMs: session.personMs(),
          phaseMs: phaseTimer.current.snapshot(),
          doneIds,
          skippedIds: session.skippedIds,
          timerPresetSeconds: session.presetSeconds,
          actionItems: session.actionItems,
        }),
      );
    },
    [brief, people, session],
  );

  // Finishing on the last speaker covers them even if their timer never ran:
  // it is an explicit completion, not the incidental auto-done of moving on.
  const finishStandup = useCallback(() => {
    const last = session.current;
    if (!last) return requestEnd();
    session.markDone(last.id);
    requestEnd([last.id]);
  }, [session, requestEnd]);

  const anyModalOpen = modalOpen || endMeta !== null || actionItemsOpen;

  const ritualKeys = useMemo(
    () => ({
      a: () => setActionItemsOpen(true),
    }),
    [],
  );
  useKeyboard(ritualKeys, !anyModalOpen);

  return (
    <div className="ritual">
      <header className="chrome">
        <div className="chrome__brand">
          <span className="chrome__mark">Daily Brief</span>
          <span className="chrome__team">{brief.meta.team.name}</span>
        </div>

        <div className="chrome__center">
          <div className="chrome__title">{brief.meta.title ?? "Daily standup"}</div>
          <div className="chrome__date">{dateLabel}</div>
        </div>

        <div className="chrome__right">
          <div className="phase-switch" role="tablist" aria-label="Ritual phase">
            <button
              role="tab"
              aria-selected={phase === "insights"}
              className={`phase-switch__btn${phase === "insights" ? " is-active" : ""}`}
              onClick={() => onPhaseChange("insights")}
            >
              <Sparkles size={15} aria-hidden />
              Insights
            </button>
            <button
              role="tab"
              aria-selected={phase === "people"}
              className={`phase-switch__btn${phase === "people" ? " is-active" : ""}`}
              onClick={() => onPhaseChange("people")}
            >
              <Users size={15} aria-hidden />
              People
            </button>
          </div>
          <button
            className="icon-btn icon-btn--badge"
            onClick={() => setActionItemsOpen(true)}
            aria-label="Action items"
            title="Action items (A)"
          >
            <ListChecks size={18} />
            {session.actionItems.length > 0 && (
              <span className="icon-btn__badge">{session.actionItems.length}</span>
            )}
          </button>
          <button
            className="icon-btn"
            onClick={onOpenSlackConfig}
            aria-label="Configure Slack Integration"
            title="Configure Slack"
          >
            <img
              src={`${import.meta.env.BASE_URL}assets/slack-logo.png`}
              alt=""
              width={30}
              height={30}
              className="icon-btn__slack-logo"
            />
          </button>
          <button className="icon-btn" onClick={onOpenShortcuts} aria-label="Keyboard shortcuts">
            <Keyboard size={18} />
          </button>
          <button className="icon-btn" onClick={onOpenLoad} aria-label="Load another brief">
            <FolderInput size={18} />
          </button>
          <button className="btn btn--primary btn--compact" onClick={() => requestEnd()}>
            <Flag size={16} aria-hidden />
            End standup
          </button>
        </div>
      </header>

      <div className="ritual__stage">
        {phase === "insights" ? (
          <InsightsPhase
            sections={sections}
            onFinish={() => onPhaseChange("people")}
            onSectionChange={onSectionChange}
            keyboardEnabled={!anyModalOpen}
          />
        ) : (
          <PeopleWalker
            session={session}
            scopeMap={scopeMap}
            blockerScopeKeys={blockerScopeKeys}
            keyboardEnabled={!anyModalOpen}
            onFinish={finishStandup}
          />
        )}
      </div>

      <Footer phase={phase} />

      {actionItemsOpen && (
        <ActionItemsDialog
          people={people}
          items={session.actionItems}
          defaultOwnerId={session.current?.id ?? people[0]?.id ?? null}
          onAdd={session.addActionItem}
          onUpdate={session.updateActionItem}
          onRemove={session.removeActionItem}
          onClose={() => setActionItemsOpen(false)}
        />
      )}

      {endMeta && (
        <EndStandupDialog
          metadata={endMeta}
          people={people}
          slackPreset={slackPreset}
          onConfigureSlack={onOpenSlackConfig}
          onResume={() => setEndMeta(null)}
          onEnd={onEnd}
        />
      )}
    </div>
  );
}
