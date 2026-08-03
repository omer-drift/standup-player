import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DailyBrief, Phase } from "./types";
import { parseBriefText, validateBrief, type ValidationIssue } from "./lib/validate";
import {
  clearSession,
  clearStoredBrief,
  loadSlackPreset,
  loadStoredBrief,
  saveBrief,
  type SlackPreset,
} from "./lib/storage";
import { useKeyboard } from "./hooks/useKeyboard";
import { LoadScreen } from "./components/LoadScreen";
import { LoadDialog } from "./components/LoadDialog";
import { Ritual } from "./components/Ritual";
import { ShortcutsCheatsheet } from "./components/ShortcutsCheatsheet";
import { SlackConfigDialog } from "./components/SlackConfigDialog";

type DemoVariant = "default" | "leaderboard";

const DEMO_URLS: Record<DemoVariant, string> = {
  default: `${import.meta.env.BASE_URL}demo/daily-brief.example.json`,
  leaderboard: `${import.meta.env.BASE_URL}demo/daily-brief.leaderboard.example.json`,
};

// Only `types` tells an external file drag apart from an internal element drag (person
// reordering): the file list stays empty until the drop event fires.
const hasFiles = (transfer: DataTransfer | null) =>
  Array.from(transfer?.types ?? []).includes("Files");

export function App() {
  const [brief, setBrief] = useState<DailyBrief | null>(null);
  const [phase, setPhase] = useState<Phase>("insights");
  const [loadOpen, setLoadOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [slackConfigOpen, setSlackConfigOpen] = useState(false);
  const [slackPreset, setSlackPreset] = useState<SlackPreset | null>(() => loadSlackPreset());
  const [loadIssues, setLoadIssues] = useState<ValidationIssue[] | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);

  const openSlackConfig = useCallback(() => {
    setLoadOpen(false);
    setShortcutsOpen(false);
    setSlackConfigOpen(true);
  }, []);

  const acceptBrief = useCallback((next: DailyBrief) => {
    setBrief(next);
    setPhase("insights");
    setLoadIssues(null);
    setLoadOpen(false);
    saveBrief(next);
  }, []);

  const handleText = useCallback(
    (text: string) => {
      const result = parseBriefText(text);
      if (result.ok) {
        acceptBrief(result.brief);
      } else {
        setLoadIssues(result.issues);
      }
    },
    [acceptBrief],
  );

  const loadDemo = useCallback(
    async (variant: DemoVariant = "default") => {
      try {
        const res = await fetch(DEMO_URLS[variant], { cache: "no-cache" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        handleText(text);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setLoadIssues([{ path: "(demo)", message: `Could not load demo brief — ${msg}` }]);
        setLoadOpen(true);
      }
    },
    [handleText],
  );

  // Initial load: ?demo=… wins, otherwise restore the last successful brief.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const demo = params.get("demo");
    if (demo === "leaderboard") {
      void loadDemo("leaderboard");
      return;
    }
    if (demo === "1" || demo === "true") {
      void loadDemo("default");
      return;
    }
    const stored = loadStoredBrief();
    if (stored) {
      const result = validateBrief(stored);
      if (result.ok) setBrief(result.brief);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const readFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => handleText(String(reader.result ?? ""));
      reader.onerror = () =>
        setLoadIssues([{ path: "(file)", message: "Could not read the dropped file." }]);
      reader.readAsText(file);
    },
    [handleText],
  );

  // Global drag-and-drop for .json files. Non-file drops belong to whoever started them.
  const onDrop = useCallback(
    (e: React.DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        if (!loadOpen && loadIssues) setLoadIssues(null);
        readFile(file);
      }
    },
    [readFile, loadOpen, loadIssues],
  );

  const anyModalOpen = loadOpen || shortcutsOpen || slackConfigOpen;

  const endStandup = useCallback(() => {
    clearStoredBrief();
    clearSession();
    setBrief(null);
    setPhase("insights");
    setLoadIssues(null);
    setLoadOpen(false);
    setShortcutsOpen(false);
    setSlackConfigOpen(false);

    const url = new URL(window.location.href);
    if (url.searchParams.has("demo")) {
      url.searchParams.delete("demo");
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  const globalKeys = useMemo(
    () => ({
      l: () => {
        setShortcutsOpen(false);
        setSlackConfigOpen(false);
        setLoadOpen(true);
      },
      "?": () => {
        setLoadOpen(false);
        setSlackConfigOpen(false);
        setShortcutsOpen((v) => !v);
      },
      Escape: () => {
        setLoadOpen(false);
        setShortcutsOpen(false);
        setSlackConfigOpen(false);
      },
      i: () => {
        if (brief) setPhase("insights");
      },
    }),
    [brief],
  );
  useKeyboard(globalKeys);

  return (
    <div
      className={`app-shell${dragging ? " app-shell--dragging" : ""}`}
      onDragEnter={(e) => {
        if (!hasFiles(e.dataTransfer)) return;
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={(e) => {
        if (!hasFiles(e.dataTransfer)) return;
        e.preventDefault();
        setDragging(true);
      }}
      // Counting enters/leaves beats `relatedTarget`, which browsers null out mid-page.
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={onDrop}
    >
      {brief ? (
        <Ritual
          key={brief.meta.id}
          brief={brief}
          phase={phase}
          onPhaseChange={setPhase}
          onOpenLoad={() => setLoadOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenSlackConfig={openSlackConfig}
          slackPreset={slackPreset}
          onEnd={endStandup}
          modalOpen={anyModalOpen}
        />
      ) : (
        <LoadScreen
          onOpenLoad={() => setLoadOpen(true)}
          onOpenSlackConfig={openSlackConfig}
          onLoadDemo={() => void loadDemo("default")}
          onLoadLeaderboard={() => void loadDemo("leaderboard")}
          onPickFile={readFile}
          issues={loadIssues}
        />
      )}

      {loadOpen && (
        <LoadDialog
          onClose={() => setLoadOpen(false)}
          onSubmitText={handleText}
          onPickFile={readFile}
          onLoadDemo={() => void loadDemo("default")}
          onLoadLeaderboard={() => void loadDemo("leaderboard")}
          issues={loadIssues}
        />
      )}

      {shortcutsOpen && <ShortcutsCheatsheet onClose={() => setShortcutsOpen(false)} />}

      {slackConfigOpen && (
        <SlackConfigDialog
          onClose={() => setSlackConfigOpen(false)}
          onSaved={setSlackPreset}
        />
      )}

      {dragging && (
        <div className="drop-veil" aria-hidden="true">
          <div className="drop-veil__card">Drop a Daily Brief .json to load</div>
        </div>
      )}
    </div>
  );
}
