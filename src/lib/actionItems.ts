import type { Person } from "../types";

/** A captured follow-up owned by one daily participant. */
export interface ActionItem {
  id: string;
  message: string;
  ownerId: string;
  ownerName: string;
  createdAt: string;
}

export interface ActionItemOwnerGroup {
  ownerId: string;
  ownerName: string;
  items: ActionItem[];
}

/** Prefer displayName when present — same rule as the walker and recap. */
export function personDisplayName(person: Person): string {
  return person.displayName || person.name;
}

export function createActionItemId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ai-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Group items by owner, preserving first-seen owner order and item order. */
export function groupActionItemsByOwner(items: ActionItem[]): ActionItemOwnerGroup[] {
  const groups: ActionItemOwnerGroup[] = [];
  const indexByOwner = new Map<string, number>();

  for (const item of items) {
    const existing = indexByOwner.get(item.ownerId);
    if (existing === undefined) {
      indexByOwner.set(item.ownerId, groups.length);
      groups.push({
        ownerId: item.ownerId,
        ownerName: item.ownerName,
        items: [item],
      });
    } else {
      groups[existing]!.items.push(item);
    }
  }

  return groups;
}

/**
 * Plain-text Slack paste format — no markdown.
 * Mentions keep `@Full Name` with spaces.
 */
export function formatActionItemsForSlack(items: ActionItem[]): string {
  if (items.length === 0) {
    return "Daily's action items:\n";
  }

  const lines: string[] = ["Daily's action items:"];
  const groups = groupActionItemsByOwner(items);

  for (let i = 0; i < groups.length; i += 1) {
    const group = groups[i]!;
    if (i > 0) lines.push("");
    lines.push(`@${group.ownerName}:`);
    for (const item of group.items) {
      lines.push(`* ${item.message}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

/** Filter daily participants for @-mention autocomplete. */
export function filterMentionCandidates(
  people: Person[],
  query: string,
): Person[] {
  const q = query.trim().toLowerCase();
  if (!q) return people;
  return people.filter((person) => personDisplayName(person).toLowerCase().includes(q));
}

/**
 * Active @-mention query ending at `cursor` in `text`.
 * Query may include spaces (names are not slugified).
 */
export function activeMentionQuery(
  text: string,
  cursor: number,
): { start: number; query: string } | null {
  const before = text.slice(0, Math.max(0, Math.min(cursor, text.length)));
  const at = before.lastIndexOf("@");
  if (at === -1) return null;
  // Mention must start at beginning or after whitespace / punctuation.
  if (at > 0) {
    const prev = before[at - 1]!;
    if (/[A-Za-z0-9_]/.test(prev)) return null;
  }
  const query = before.slice(at + 1);
  // A completed mention followed by more text shouldn't reopen after a trailing space
  // once the user has moved on — but while typing "Omri Sin" we keep the query open.
  if (query.includes("\n")) return null;
  return { start: at, query };
}

/** Replace the active `@query` with `@Full Name` (spaces kept) plus a trailing space. */
export function insertMention(
  text: string,
  cursor: number,
  fullName: string,
): { text: string; cursor: number } {
  const active = activeMentionQuery(text, cursor);
  if (!active) {
    const mention = `@${fullName} `;
    const next = `${text.slice(0, cursor)}${mention}${text.slice(cursor)}`;
    return { text: next, cursor: cursor + mention.length };
  }
  const mention = `@${fullName} `;
  const next = `${text.slice(0, active.start)}${mention}${text.slice(cursor)}`;
  return { text: next, cursor: active.start + mention.length };
}

export const MAX_ACTION_ITEM_MESSAGE_LENGTH = 200;

export function normalizeActionItemMessage(raw: string): string | null {
  const message = raw.replace(/\s+/g, " ").trim();
  if (!message) return null;
  if (message.length > MAX_ACTION_ITEM_MESSAGE_LENGTH) return null;
  return message;
}
