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

/** Collapse NBSP/odd whitespace so `@Full Name` matches roster names reliably. */
export function normalizePersonName(value: string): string {
  return value.replace(/[\u00a0\s]+/g, " ").trim();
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

/** Map lowercase display/full names → Slack member ID (longest names first for replace). */
export function buildSlackUserIdByName(people: Person[]): Map<string, string> {
  const entries: { name: string; id: string }[] = [];
  for (const person of people) {
    const slackId = person.slackUserId?.trim();
    if (!slackId) continue;
    const names = new Set(
      [personDisplayName(person), person.name, person.displayName]
        .filter((n): n is string => Boolean(n && normalizePersonName(n)))
        .map((n) => normalizePersonName(n)),
    );
    for (const name of names) {
      entries.push({ name, id: slackId });
    }
  }
  entries.sort((a, b) => b.name.length - a.name.length);
  const map = new Map<string, string>();
  for (const { name, id } of entries) {
    const key = name.toLowerCase();
    if (!map.has(key)) map.set(key, id);
  }
  return map;
}

/** Slack mrkdwn mention token for a roster person, or plain `@Name` fallback. */
export function formatSlackUserMention(
  name: string,
  slackUserId: string | undefined,
): string {
  const id = slackUserId?.trim();
  if (id) return `<@${id}>`;
  return `@${name}`;
}

/**
 * Convert `@Full Name` tokens in free text to `<@USER_ID>` when the roster
 * has a matching person with `slackUserId`. Unmatched mentions stay as `@Name`.
 * Longest name wins so `@Alex Reed` is preferred over `@Alex`.
 */
export function replaceMentionsForSlack(
  text: string,
  slackUserIdByName: Map<string, string>,
): string {
  if (!text || slackUserIdByName.size === 0) return text;

  const names = [...slackUserIdByName.keys()].sort((a, b) => b.length - a.length);
  if (names.length === 0) return text;

  const escaped = names.map((n) =>
    n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  );
  // Allow flexible whitespace inside multi-word names (NBSP / double spaces).
  const flexible = escaped.map((n) => n.replace(/ /g, "[\\u00a0\\s]+"));
  const re = new RegExp(`@(${flexible.join("|")})(?![\\w])`, "gi");
  return text.replace(re, (match, rawName: string) => {
    const id = slackUserIdByName.get(normalizePersonName(rawName).toLowerCase());
    return id ? `<@${id}>` : match;
  });
}

export type MentionSegment =
  | { type: "text"; text: string }
  | { type: "mention"; name: string };

/**
 * Split a message into plain text and `@Name` mention chips for UI rendering.
 * Known roster names (longest first) win; unknown `@word` tokens stay as text.
 */
export function splitMentionSegments(
  text: string,
  people: Person[],
): MentionSegment[] {
  if (!text) return [];

  const names = [
    ...new Set(
      people
        .flatMap((p) => [personDisplayName(p), p.name, p.displayName ?? ""])
        .map((n) => n.trim())
        .filter(Boolean),
    ),
  ].sort((a, b) => b.length - a.length);

  if (names.length === 0) return [{ type: "text", text }];

  const escaped = names.map((n) =>
    n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  );
  const re = new RegExp(`@(${escaped.join("|")})(?![\\w])`, "gi");
  const segments: MentionSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(re)) {
    const start = match.index ?? 0;
    if (start > last) {
      segments.push({ type: "text", text: text.slice(last, start) });
    }
    segments.push({ type: "mention", name: match[1]! });
    last = start + match[0].length;
  }
  if (last < text.length) {
    segments.push({ type: "text", text: text.slice(last) });
  }
  return segments.length > 0 ? segments : [{ type: "text", text }];
}

/** Slack Block Kit section/header blocks for an Incoming Webhook payload. */
export interface SlackBlock {
  type: string;
  text?: { type: string; text: string; emoji?: boolean };
}

export interface SlackActionItemsPayload {
  /** Fallback / notifications text for Incoming Webhooks. */
  text: string;
  blocks: SlackBlock[];
}

function ownerSlackHeader(
  ownerName: string,
  ownerId: string,
  peopleById: Map<string, Person>,
  slackUserIdByName: Map<string, string>,
): string {
  const person = peopleById.get(ownerId);
  const byId = person?.slackUserId?.trim();
  if (byId) return `*<@${byId}>*`;
  // Fallback: match captured ownerName against roster display/full names.
  const byName = slackUserIdByName.get(normalizePersonName(ownerName).toLowerCase());
  if (byName) return `*<@${byName}>*`;
  return `*${ownerName}*`;
}

/**
 * Plain-text action items for clipboard copy — readable `@Name` mentions, no Slack IDs.
 *
 * ```
 * Daily's action items:
 * @Owner Name:
 * * item 1
 * * item 2
 * ```
 */
export function formatActionItemsPlain(items: ActionItem[]): string {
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

/**
 * Slack mrkdwn for action items — bold title/owners, • bullets, `<@ID>` mentions.
 * Used for webhook notification fallback text (not clipboard copy).
 */
export function formatActionItemsForSlack(
  items: ActionItem[],
  people: Person[] = [],
): string {
  const slackUserIdByName = buildSlackUserIdByName(people);
  const peopleById = new Map(people.map((p) => [p.id, p]));

  if (items.length === 0) {
    return "*Daily's action items*\n";
  }

  const lines: string[] = ["*Daily's action items*"];
  const groups = groupActionItemsByOwner(items);

  for (let i = 0; i < groups.length; i += 1) {
    const group = groups[i]!;
    lines.push("");
    lines.push(
      ownerSlackHeader(group.ownerName, group.ownerId, peopleById, slackUserIdByName),
    );
    for (const item of group.items) {
      const message = replaceMentionsForSlack(item.message, slackUserIdByName);
      lines.push(`• ${message}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

/**
 * Incoming Webhook payload with Block Kit sections for a polished channel post.
 * `text` mirrors the mrkdwn body (notification fallback).
 */
export function buildSlackActionItemsPayload(
  items: ActionItem[],
  people: Person[] = [],
): SlackActionItemsPayload {
  const text = formatActionItemsForSlack(items, people);
  const slackUserIdByName = buildSlackUserIdByName(people);
  const peopleById = new Map(people.map((p) => [p.id, p]));
  const blocks: SlackBlock[] = [
    {
      type: "header",
      text: { type: "plain_text", text: "Daily's action items", emoji: true },
    },
  ];

  if (items.length === 0) {
    blocks.push({
      type: "section",
      text: { type: "mrkdwn", text: "_No action items captured this daily._" },
    });
    return { text, blocks };
  }

  const groups = groupActionItemsByOwner(items);
  for (const group of groups) {
    const header = ownerSlackHeader(
      group.ownerName,
      group.ownerId,
      peopleById,
      slackUserIdByName,
    );
    const bullets = group.items
      .map((item) => `• ${replaceMentionsForSlack(item.message, slackUserIdByName)}`)
      .join("\n");
    blocks.push({
      type: "section",
      text: { type: "mrkdwn", text: `${header}\n${bullets}` },
    });
  }

  return { text, blocks };
}

/** Rank how well `name` matches `query` (both already lowercased). Lower is better. */
function mentionMatchRank(name: string, query: string): [number, number, number, number, string] {
  const startsWithName = name.startsWith(query) ? 0 : 1;
  const tokenStarts = name.split(/\s+/).some((token) => token.startsWith(query)) ? 0 : 1;
  const index = name.indexOf(query);
  return [startsWithName, tokenStarts, index, name.length, name];
}

function compareMentionMatch(aName: string, bName: string, query: string): number {
  const a = mentionMatchRank(aName.toLowerCase(), query);
  const b = mentionMatchRank(bName.toLowerCase(), query);
  for (let i = 0; i < a.length; i += 1) {
    const left = a[i]!;
    const right = b[i]!;
    if (left < right) return -1;
    if (left > right) return 1;
  }
  return 0;
}

/**
 * Filter daily participants for @-mention autocomplete.
 * Prefers earlier matches: name prefix, then token prefix, then index, then length/alpha.
 */
export function filterMentionCandidates(
  people: Person[],
  query: string,
): Person[] {
  const q = query.trim().toLowerCase();
  if (!q) return people;
  return people
    .filter((person) => personDisplayName(person).toLowerCase().includes(q))
    .sort((a, b) =>
      compareMentionMatch(personDisplayName(a), personDisplayName(b), q),
    );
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
  // Newlines end the mention. A trailing space means the mention was completed
  // (autocomplete insert or the user moved on) — do not keep the menu open on
  // `@Full Name ` even though the trimmed name would still match the roster.
  if (query.includes("\n") || /\s$/.test(query)) return null;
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
