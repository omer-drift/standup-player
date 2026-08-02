// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  activeMentionQuery,
  filterMentionCandidates,
  formatActionItemsForSlack,
  groupActionItemsByOwner,
  insertMention,
  normalizeActionItemMessage,
  personDisplayName,
  type ActionItem,
} from "./lib/actionItems";
import { buildMetadata, metadataToMarkdown } from "./lib/metrics";
import type { DailyBrief, Person } from "./types";
import demo from "../public/demo/daily-brief.example.json";

const people: Person[] = [
  { id: "p1", name: "Omri Siniver", displayName: "Omri Siniver", status: "active", agenda: [] },
  { id: "p2", name: "Person Two", displayName: "Person Two", status: "active", agenda: [] },
  { id: "p3", name: "Alex Reed", status: "active", agenda: [] },
];

const items: ActionItem[] = [
  {
    id: "a1",
    message: "Ship the deploy with @Person Two",
    ownerId: "p1",
    ownerName: "Omri Siniver",
    createdAt: "2026-08-03T10:00:00.000Z",
  },
  {
    id: "a2",
    message: "Ping design",
    ownerId: "p2",
    ownerName: "Person Two",
    createdAt: "2026-08-03T10:01:00.000Z",
  },
  {
    id: "a3",
    message: "Follow up on reviews",
    ownerId: "p1",
    ownerName: "Omri Siniver",
    createdAt: "2026-08-03T10:02:00.000Z",
  },
];

describe("action item grouping", () => {
  it("groups by owner while preserving first-seen owner order and item order", () => {
    expect(groupActionItemsByOwner(items)).toEqual([
      {
        ownerId: "p1",
        ownerName: "Omri Siniver",
        items: [items[0], items[2]],
      },
      {
        ownerId: "p2",
        ownerName: "Person Two",
        items: [items[1]],
      },
    ]);
  });
});

describe("Slack copy format", () => {
  it("formats plain text grouped by owner with * bullets and blank lines", () => {
    expect(formatActionItemsForSlack(items)).toBe(
      [
        "Daily's action items:",
        "@Omri Siniver:",
        "* Ship the deploy with @Person Two",
        "* Follow up on reviews",
        "",
        "@Person Two:",
        "* Ping design",
        "",
      ].join("\n"),
    );
  });

  it("keeps spaces inside @ mentions (not slugified)", () => {
    const text = formatActionItemsForSlack(items);
    expect(text).toContain("@Omri Siniver:");
    expect(text).toContain("@Person Two");
    expect(text).not.toContain("@omri-siniver");
    expect(text).not.toContain("@OmriSiniver");
  });
});

describe("@ mention helpers", () => {
  it("uses full names with spaces for display and insertion", () => {
    expect(personDisplayName(people[0]!)).toBe("Omri Siniver");
    expect(insertMention("Ask ", 4, "Omri Siniver")).toEqual({
      text: "Ask @Omri Siniver ",
      cursor: 18,
    });
  });

  it("detects an active mention query that may include spaces", () => {
    expect(activeMentionQuery("Talk to @Omri Sin", 17)).toEqual({
      start: 8,
      query: "Omri Sin",
    });
    expect(filterMentionCandidates(people, "omri s").map((p) => p.id)).toEqual(["p1"]);
    expect(filterMentionCandidates(people, "reed").map((p) => p.id)).toEqual(["p3"]);
  });

  it("rejects empty or oversized messages", () => {
    expect(normalizeActionItemMessage("   ")).toBeNull();
    expect(normalizeActionItemMessage("x".repeat(201))).toBeNull();
    expect(normalizeActionItemMessage("  Ship it  ")).toBe("Ship it");
  });
});

describe("JSON export shape", () => {
  it("includes actionItems on standup metadata", () => {
    const brief = demo as unknown as DailyBrief;
    const first = brief.people[0]!;
    const metadata = buildMetadata({
      brief,
      people: [first],
      sectionMs: {},
      personMs: {},
      phaseMs: { insights: 0, people: 0 },
      doneIds: new Set(),
      skippedIds: new Set(),
      timerPresetSeconds: 60,
      actionItems: items,
    });

    expect(metadata.actionItems).toEqual(items);
    expect(JSON.parse(JSON.stringify(metadata)).actionItems).toEqual([
      {
        id: "a1",
        message: "Ship the deploy with @Person Two",
        ownerId: "p1",
        ownerName: "Omri Siniver",
        createdAt: "2026-08-03T10:00:00.000Z",
      },
      {
        id: "a2",
        message: "Ping design",
        ownerId: "p2",
        ownerName: "Person Two",
        createdAt: "2026-08-03T10:01:00.000Z",
      },
      {
        id: "a3",
        message: "Follow up on reviews",
        ownerId: "p1",
        ownerName: "Omri Siniver",
        createdAt: "2026-08-03T10:02:00.000Z",
      },
    ]);
    expect(metadataToMarkdown(metadata)).toContain("## Action items");
    expect(metadataToMarkdown(metadata)).toContain(
      "- @Omri Siniver: Ship the deploy with @Person Two",
    );
  });
});
