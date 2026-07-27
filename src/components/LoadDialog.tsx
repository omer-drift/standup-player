import { useRef, useState } from "react";
import { X, FileJson, Download, Play, Trophy } from "lucide-react";
import type { ValidationIssue } from "../lib/validate";
import { ValidationErrorPanel } from "./ValidationErrorPanel";

const SCHEMA_URL = `${import.meta.env.BASE_URL}schema/daily-brief.schema.json`;

interface Props {
  onClose: () => void;
  onSubmitText: (text: string) => void;
  onPickFile: (file: File) => void;
  onLoadDemo: () => void;
  onLoadLeaderboard: () => void;
  issues: ValidationIssue[] | null;
}

export function LoadDialog({
  onClose,
  onSubmitText,
  onPickFile,
  onLoadDemo,
  onLoadLeaderboard,
  issues,
}: Props) {
  const [text, setText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Load a Daily Brief">
      <div className="modal__backdrop" onClick={onClose} />
      <div className="modal__panel">
        <header className="modal__head">
          <h2>Load a Daily Brief</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <div className="modal__body">
          <div className="modal__row">
            <button className="btn" onClick={() => fileRef.current?.click()}>
              <FileJson size={18} aria-hidden />
              Choose .json file
            </button>
            <button className="btn btn--ghost" onClick={onLoadDemo}>
              <Play size={18} aria-hidden />
              Load demo
            </button>
            <button className="btn btn--ghost" onClick={onLoadLeaderboard}>
              <Trophy size={18} aria-hidden />
              Leaderboard demo
            </button>
            <a
              className="btn btn--ghost"
              href={SCHEMA_URL}
              download="daily-brief.schema.json"
            >
              <Download size={18} aria-hidden />
              Download schema
            </a>
          </div>

          <label className="modal__label" htmlFor="paste-json">
            …or paste JSON
          </label>
          <textarea
            id="paste-json"
            className="modal__textarea"
            spellCheck={false}
            placeholder='{ "schemaVersion": 2, "meta": { … }, … }'
            value={text}
            onChange={(e) => setText(e.target.value)}
          />

          {issues && issues.length > 0 && (
            <ValidationErrorPanel
              issues={issues}
              title="Validation failed against Daily Brief schema v2"
              previewLimit={8}
            />
          )}
        </div>

        <footer className="modal__foot">
          <button className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn--primary"
            disabled={text.trim().length === 0}
            onClick={() => onSubmitText(text)}
          >
            Load pasted JSON
          </button>
        </footer>
      </div>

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
    </div>
  );
}
