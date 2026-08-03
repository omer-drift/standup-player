import { useRef } from "react";
import { FileJson, ClipboardPaste, Download, Play, Trophy } from "lucide-react";
import type { ValidationIssue } from "../lib/validate";
import { ValidationErrorPanel } from "./ValidationErrorPanel";

const SCHEMA_URL = `${import.meta.env.BASE_URL}schema/daily-brief.schema.json`;

interface Props {
  onOpenLoad: () => void;
  onOpenSlackConfig: () => void;
  onLoadDemo: () => void;
  onLoadLeaderboard: () => void;
  onPickFile: (file: File) => void;
  issues: ValidationIssue[] | null;
}

export function LoadScreen({
  onOpenLoad,
  onOpenSlackConfig,
  onLoadDemo,
  onLoadLeaderboard,
  onPickFile,
  issues,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <main className="load-screen">
      <div className="load-screen__mark">Daily Brief</div>
      <h1 className="load-screen__title">
        Walk the room,<br />
        <em>not the board.</em>
      </h1>
      <p className="load-screen__lede">
        A keyboard-first standup ritual. Load a Daily Brief and run it: a warm-up
        insight stack, then a person-by-person walker with talk tracks and a timer.
      </p>

      <div className="load-screen__actions">
        <button className="btn btn--primary" onClick={() => fileRef.current?.click()}>
          <FileJson size={18} aria-hidden />
          Load .json file
        </button>
        <button className="btn" onClick={onOpenLoad}>
          <ClipboardPaste size={18} aria-hidden />
          Paste JSON
        </button>
        <button className="btn btn--ghost" onClick={onLoadDemo}>
          <Play size={18} aria-hidden />
          Try the demo
        </button>
        <button className="btn btn--ghost" onClick={onLoadLeaderboard}>
          <Trophy size={18} aria-hidden />
          Leaderboard demo
        </button>
        <button className="btn btn--ghost" onClick={onOpenSlackConfig}>
          <img
            src={`${import.meta.env.BASE_URL}assets/slack-logo.png`}
            alt=""
            width={30}
            height={30}
            className="btn__slack-logo"
          />
          Configure Slack
        </button>
        <a
          className="btn btn--ghost"
          href={SCHEMA_URL}
          download="daily-brief.schema.json"
        >
          <Download size={18} aria-hidden />
          Download JSON schema
        </a>
      </div>

      <p className="load-screen__hint">
        or drag a <code>.json</code> anywhere onto this page · press <kbd>?</kbd> for
        shortcuts
      </p>

      {issues && issues.length > 0 && (
        <ValidationErrorPanel
          className="load-screen__error"
          issues={issues}
          title="That file didn’t match the Daily Brief schema (v2)."
          previewLimit={6}
        />
      )}

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onPickFile(file);
          e.target.value = "";
        }}
      />
    </main>
  );
}
