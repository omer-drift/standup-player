import { useEffect, useState } from "react";
import { Check, Copy, Download, Flag, Undo2 } from "lucide-react";
import {
  formatDuration,
  metadataFilename,
  metadataToMarkdown,
  type StandupMetadata,
} from "../lib/metrics";
import { copyText, downloadText } from "../lib/clipboard";

interface Props {
  metadata: StandupMetadata;
  onResume: () => void;
  onEnd: () => void;
}

export function EndStandupDialog({ metadata, onResume, onEnd }: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onResume();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onResume]);

  const covered = metadata.people.filter((p) => p.outcome === "covered").length;
  const skipped = metadata.people.filter(
    (p) => p.outcome === "skipped" || p.outcome === "ooo",
  ).length;
  const notReached = metadata.people.filter((p) => p.outcome === "not reached").length;

  const copySummary = async () => {
    await copyText(metadataToMarkdown(metadata));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="End standup">
      <div className="modal__backdrop" onClick={onResume} />
      <div className="modal__panel modal__panel--tight">
        <header className="modal__head">
          <h2>End standup?</h2>
        </header>

        <div className="modal__body">
          <p className="modal__lede">
            Ending clears this session and returns to the empty load screen. Export the
            recap first if you want to keep it.
          </p>

          <div className="recap">
            <div className="recap__stat">
              <span className="recap__value">{formatDuration(metadata.totals.standupSeconds)}</span>
              <span className="recap__label">Total</span>
            </div>
            <div className="recap__stat">
              <span className="recap__value">
                {formatDuration(metadata.totals.insightsSeconds)}
              </span>
              <span className="recap__label">Insights</span>
            </div>
            <div className="recap__stat">
              <span className="recap__value">{formatDuration(metadata.totals.peopleSeconds)}</span>
              <span className="recap__label">People</span>
            </div>
            <div className="recap__stat">
              <span className="recap__value">{covered}</span>
              <span className="recap__label">Covered</span>
            </div>
            <div className="recap__stat">
              <span className="recap__value">{skipped}</span>
              <span className="recap__label">Skipped</span>
            </div>
            <div className="recap__stat">
              <span className="recap__value">{notReached}</span>
              <span className="recap__label">Not reached</span>
            </div>
          </div>

          <div className="modal__row">
            <button
              className="btn"
              onClick={() =>
                downloadText(metadataFilename(metadata), `${JSON.stringify(metadata, null, 2)}\n`)
              }
            >
              <Download size={18} aria-hidden />
              Export metadata (.json)
            </button>
            <button className="btn btn--ghost" onClick={() => void copySummary()}>
              {copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
              {copied ? "Copied" : "Copy summary"}
            </button>
          </div>
        </div>

        <footer className="modal__foot">
          <button className="btn btn--ghost" onClick={onResume} autoFocus>
            <Undo2 size={17} aria-hidden />
            Resume
          </button>
          <button className="btn btn--danger" onClick={onEnd}>
            <Flag size={17} aria-hidden />
            End standup
          </button>
        </footer>
      </div>
    </div>
  );
}
