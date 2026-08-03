import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Save, Trash2, X } from "lucide-react";
import {
  clearSlackPreset,
  isValidSlackWebhookUrl,
  loadSlackPreset,
  saveSlackPreset,
  type SlackPreset,
} from "../lib/storage";
import { buildSlackTestMessage, sendSlackMessage } from "../lib/sendSlack";

interface Props {
  onClose: () => void;
  onSaved: (preset: SlackPreset | null) => void;
}

export function SlackConfigDialog({ onClose, onSaved }: Props) {
  const existing = loadSlackPreset();
  const [channelName, setChannelName] = useState(existing?.channelName ?? "");
  const [webhookUrl, setWebhookUrl] = useState(existing?.webhookUrl ?? "");
  const [saveState, setSaveState] = useState<"idle" | "saved">("idle");
  const [testState, setTestState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(
    null,
  );
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      const top = dialogs[dialogs.length - 1];
      if (top && top !== dialogRef.current) return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const trimmedChannel = channelName.trim();
  const trimmedWebhook = webhookUrl.trim();
  const webhookOk = !trimmedWebhook || isValidSlackWebhookUrl(trimmedWebhook);
  const canSave = Boolean(trimmedChannel && trimmedWebhook && webhookOk);
  const canTest = canSave;

  const persist = (): SlackPreset | null => {
    if (!canSave) return null;
    const preset = { webhookUrl: trimmedWebhook, channelName: trimmedChannel };
    saveSlackPreset(preset);
    onSaved(preset);
    return preset;
  };

  const handleSave = () => {
    if (!canSave) {
      setFeedback({
        kind: "error",
        text: !webhookOk
          ? "Webhook URL must be https://hooks.slack.com/services/…"
          : "Enter both a channel name and webhook URL.",
      });
      return;
    }
    persist();
    setSaveState("saved");
    setFeedback({ kind: "ok", text: "Saved. This preset survives reloads." });
    window.setTimeout(() => setSaveState("idle"), 1600);
  };

  const handleTest = async () => {
    if (!canTest || testState === "sending") return;
    if (!webhookOk) {
      setFeedback({
        kind: "error",
        text: "Webhook URL must be https://hooks.slack.com/services/…",
      });
      return;
    }
    const preset = persist();
    if (!preset) return;
    setTestState("sending");
    setFeedback(null);
    const result = await sendSlackMessage({
      webhookUrl: preset.webhookUrl,
      text: buildSlackTestMessage(preset.channelName),
    });
    if (result.ok) {
      setTestState("sent");
      setFeedback({
        kind: "ok",
        text: `Test message sent to ${preset.channelName}.`,
      });
      window.setTimeout(() => setTestState("idle"), 2200);
    } else {
      setTestState("error");
      setFeedback({ kind: "error", text: result.error });
    }
  };

  const handleClear = () => {
    clearSlackPreset();
    setChannelName("");
    setWebhookUrl("");
    setSaveState("idle");
    setTestState("idle");
    setFeedback({ kind: "ok", text: "Slack integration cleared." });
    onSaved(null);
  };

  return (
    <div
      ref={dialogRef}
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-label="Configure Slack Integration"
    >
      <div className="modal__backdrop" onClick={onClose} />
      <div className="modal__panel modal__panel--narrow">
        <header className="modal__head">
          <div className="modal__head-title">
            <img
              src={`${import.meta.env.BASE_URL}assets/slack-logo.png`}
              alt=""
              width={36}
              height={36}
              className="modal__head-slack-logo"
            />
            <h2>Configure Slack Integration</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <div className="modal__body">
          <p className="modal__lede">
            Stored in this browser only. Used for <strong>Send to #channel</strong> at end of
            standup — not part of the brief JSON.
          </p>

          <label className="modal__label" htmlFor="slack-channel-name">
            Channel name
          </label>
          <input
            id="slack-channel-name"
            className="modal__input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder="#eng-daily"
            value={channelName}
            onChange={(e) => {
              setChannelName(e.target.value);
              setFeedback(null);
            }}
          />

          <label className="modal__label" htmlFor="slack-webhook-url">
            Webhook URL
          </label>
          <input
            id="slack-webhook-url"
            className="modal__input modal__input--mono"
            type="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://hooks.slack.com/services/…"
            value={webhookUrl}
            onChange={(e) => {
              setWebhookUrl(e.target.value);
              setFeedback(null);
            }}
          />
          {trimmedWebhook && !webhookOk && (
            <p className="modal__field-hint modal__field-hint--error" role="alert">
              Must be an https://hooks.slack.com/services/… URL
            </p>
          )}

          {feedback && (
            <p
              className={
                feedback.kind === "ok"
                  ? "recap-actions__feedback recap-actions__feedback--ok"
                  : "recap-actions__feedback recap-actions__feedback--error"
              }
              role={feedback.kind === "error" ? "alert" : "status"}
            >
              {feedback.text}
            </p>
          )}
        </div>

        <footer className="modal__foot">
          {(existing || trimmedChannel || trimmedWebhook) && (
            <button type="button" className="btn btn--ghost" onClick={handleClear}>
              <Trash2 size={16} aria-hidden />
              Clear
            </button>
          )}
          <button
            type="button"
            className="btn btn--ghost"
            disabled={!canTest || testState === "sending"}
            onClick={() => void handleTest()}
          >
            {testState === "sending" ? (
              <Loader2 size={16} className="is-spinning" aria-hidden />
            ) : testState === "sent" ? (
              <Check size={16} aria-hidden />
            ) : null}
            {testState === "sending" ? "Testing…" : testState === "sent" ? "Sent" : "Test"}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!canSave}
            onClick={handleSave}
          >
            {saveState === "saved" ? <Check size={16} aria-hidden /> : <Save size={16} aria-hidden />}
            {saveState === "saved" ? "Saved" : "Save"}
          </button>
        </footer>
      </div>
    </div>
  );
}
