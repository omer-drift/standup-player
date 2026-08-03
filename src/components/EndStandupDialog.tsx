import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Flag, Loader2, Undo2 } from "lucide-react";
import {
  buildSlackActionItemsPayload,
  formatActionItemsPlain,
  groupActionItemsByOwner,
} from "../lib/actionItems";
import { sendActionItemsToSlack } from "../lib/sendSlack";
import {
  formatDuration,
  metadataFilename,
  metadataToMarkdown,
  type StandupMetadata,
} from "../lib/metrics";
import { copyText, downloadText } from "../lib/clipboard";
import { isSlackPresetConfigured, type SlackPreset } from "../lib/storage";
import type { Person } from "../types";

interface Props {
  metadata: StandupMetadata;
  people: Person[];
  slackPreset: SlackPreset | null;
  onConfigureSlack: () => void;
  onResume: () => void;
  onEnd: () => void;
}

export function EndStandupDialog({
  metadata,
  people,
  slackPreset,
  onConfigureSlack,
  onResume,
  onEnd,
}: Props) {
  const [copied, setCopied] = useState<"summary" | "actions" | null>(null);
  const [sendState, setSendState] = useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");
  const [sendError, setSendError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      const top = dialogs[dialogs.length - 1];
      if (top && top !== dialogRef.current) return;
      e.stopPropagation();
      onResume();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onResume]);

  const covered = metadata.people.filter((p) => p.outcome === "covered").length;
  const skipped = metadata.people.filter(
    (p) => p.outcome === "skipped" || p.outcome === "ooo",
  ).length;
  const notReached = metadata.people.filter((p) => p.outcome === "not reached").length;
  const actionGroups = groupActionItemsByOwner(metadata.actionItems);
  const canSendToSlack = isSlackPresetConfigured(slackPreset);
  const channelLabel = slackPreset?.channelName?.trim() ?? "";

  const flashCopied = (kind: "summary" | "actions") => {
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1600);
  };

  const copySummary = async () => {
    await copyText(metadataToMarkdown(metadata));
    flashCopied("summary");
  };

  const copyActionItems = async () => {
    await copyText(formatActionItemsPlain(metadata.actionItems));
    flashCopied("actions");
  };

  const sendActionItems = async () => {
    if (!slackPreset?.webhookUrl || sendState === "sending") return;
    setSendState("sending");
    setSendError(null);
    const payload = buildSlackActionItemsPayload(metadata.actionItems, people);
    const result = await sendActionItemsToSlack({
      webhookUrl: slackPreset.webhookUrl,
      payload,
    });
    if (result.ok) {
      setSendState("sent");
      window.setTimeout(() => setSendState("idle"), 2200);
    } else {
      setSendState("error");
      setSendError(result.error);
    }
  };

  return (
    <div
      ref={dialogRef}
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-label="End standup"
    >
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

          <section className="recap-actions" aria-label="Action items">
            <div className="recap-actions__head">
              <h3>Action items</h3>
              {metadata.actionItems.length > 0 && (
                <div className="recap-actions__actions">
                  <button
                    type="button"
                    className={
                      canSendToSlack
                        ? "btn btn--ghost btn--compact"
                        : "btn btn--compact"
                    }
                    onClick={() => void copyActionItems()}
                  >
                    {copied === "actions" ? (
                      <Check size={16} aria-hidden />
                    ) : (
                      <Copy size={16} aria-hidden />
                    )}
                    {copied === "actions" ? "Copied" : "Copy"}
                  </button>
                  {canSendToSlack && (
                    <button
                      type="button"
                      className="btn btn--compact btn--slack"
                      disabled={sendState === "sending"}
                      onClick={() => void sendActionItems()}
                    >
                      {sendState === "sending" ? (
                        <Loader2 size={18} className="is-spinning" aria-hidden />
                      ) : sendState === "sent" ? (
                        <Check size={18} aria-hidden />
                      ) : (
                        <img
                          src={`${import.meta.env.BASE_URL}assets/slack-logo.png`}
                          alt=""
                          width={30}
                          height={30}
                          className="btn__slack-logo"
                        />
                      )}
                      {sendState === "sending"
                        ? "Sending…"
                        : sendState === "sent"
                          ? "Sent"
                          : `Send to ${channelLabel}`}
                    </button>
                  )}
                </div>
              )}
            </div>
            {!canSendToSlack && metadata.actionItems.length > 0 && (
              <p className="recap-actions__hint">
                <button type="button" className="link-btn" onClick={onConfigureSlack}>
                  Configure Slack
                </button>{" "}
                to enable Send (channel + webhook, saved in this browser).
              </p>
            )}
            {sendState === "error" && sendError && (
              <p className="recap-actions__feedback recap-actions__feedback--error" role="alert">
                {sendError}
              </p>
            )}
            {sendState === "sent" && (
              <p className="recap-actions__feedback recap-actions__feedback--ok" role="status">
                Posted to {channelLabel}
              </p>
            )}
            {actionGroups.length === 0 ? (
              <p className="recap-actions__empty">No action items captured this daily.</p>
            ) : (
              <div className="recap-actions__groups">
                {actionGroups.map((group) => (
                  <div key={group.ownerId} className="recap-actions__group">
                    <div className="recap-actions__owner">@{group.ownerName}</div>
                    <ul>
                      {group.items.map((item) => (
                        <li key={item.id}>{item.message}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>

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
              {copied === "summary" ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
              {copied === "summary" ? "Copied" : "Copy summary"}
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
