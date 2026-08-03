import type { ActionItem } from "./actionItems";
import type { DailyBrief } from "../types";
import { isSlackIncomingWebhookUrl } from "./sendSlack";

const KEY = "daily-brief:last";
const PRESET_KEY = "daily-brief:timer-preset";
const SESSION_KEY = "daily-brief:session";
/** Local Slack Incoming Webhook + channel label (independent of the brief). */
const SLACK_PRESET_KEY = "daily-brief:slack-preset";

/** Persisted Slack send target configured in the player UI. */
export interface SlackPreset {
  webhookUrl: string;
  channelName: string;
}

/** Built-in per-person duration when the user has no saved preset. */
export const DEFAULT_TIMER_SECONDS = 60;
export const MIN_TIMER_SECONDS = 5;
export const MAX_TIMER_SECONDS = 60 * 60;

export function saveBrief(brief: DailyBrief): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(brief));
  } catch {
    // Storage may be unavailable (private mode / quota). Non-fatal.
  }
}

export function loadStoredBrief(): unknown | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearStoredBrief(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

export function clampTimerSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_TIMER_SECONDS;
  return Math.min(MAX_TIMER_SECONDS, Math.max(MIN_TIMER_SECONDS, Math.round(seconds)));
}

export function loadTimerPreset(): number {
  try {
    const raw = localStorage.getItem(PRESET_KEY);
    if (!raw) return DEFAULT_TIMER_SECONDS;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return DEFAULT_TIMER_SECONDS;
    return clampTimerSeconds(parsed);
  } catch {
    return DEFAULT_TIMER_SECONDS;
  }
}

export function saveTimerPreset(seconds: number): void {
  try {
    localStorage.setItem(PRESET_KEY, String(clampTimerSeconds(seconds)));
  } catch {
    // ignore
  }
}

/** Walker progress for one brief, so a mid-standup reload resumes in place. */
export interface StoredSession {
  briefId: string;
  order: string[];
  skipped: string[];
  done: string[];
  currentId: string | null;
  actionItems: ActionItem[];
  /** People who hit the +60s overtime shame threshold this session. */
  overtimeShame: string[];
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

function isActionItem(value: unknown): value is ActionItem {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.message === "string" &&
    typeof item.ownerId === "string" &&
    typeof item.ownerName === "string" &&
    typeof item.createdAt === "string"
  );
}

function parseActionItems(value: unknown): ActionItem[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isActionItem);
}

export function loadSession(briefId: string): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const s = parsed as Record<string, unknown>;
    if (s.briefId !== briefId) return null;
    if (!isStringArray(s.order) || !isStringArray(s.skipped) || !isStringArray(s.done)) {
      return null;
    }
    return {
      briefId,
      order: s.order,
      skipped: s.skipped,
      done: s.done,
      currentId: typeof s.currentId === "string" ? s.currentId : null,
      actionItems: parseActionItems(s.actionItems),
      overtimeShame: isStringArray(s.overtimeShame) ? s.overtimeShame : [],
    };
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function isSlackPresetConfigured(preset: SlackPreset | null | undefined): boolean {
  if (!preset) return false;
  return Boolean(preset.webhookUrl.trim() && preset.channelName.trim());
}

export function loadSlackPreset(): SlackPreset | null {
  try {
    const raw = localStorage.getItem(SLACK_PRESET_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const obj = parsed as Record<string, unknown>;
    const webhookUrl = typeof obj.webhookUrl === "string" ? obj.webhookUrl.trim() : "";
    const channelName = typeof obj.channelName === "string" ? obj.channelName.trim() : "";
    if (!webhookUrl || !channelName) return null;
    return { webhookUrl, channelName };
  } catch {
    return null;
  }
}

export function saveSlackPreset(preset: SlackPreset): void {
  const webhookUrl = preset.webhookUrl.trim();
  const channelName = preset.channelName.trim();
  if (!webhookUrl || !channelName) return;
  try {
    localStorage.setItem(SLACK_PRESET_KEY, JSON.stringify({ webhookUrl, channelName }));
  } catch {
    // ignore
  }
}

export function clearSlackPreset(): void {
  try {
    localStorage.removeItem(SLACK_PRESET_KEY);
  } catch {
    // ignore
  }
}

/** True when the webhook looks like a Slack Incoming Webhook URL. */
export function isValidSlackWebhookUrl(value: string): boolean {
  return isSlackIncomingWebhookUrl(value);
}
