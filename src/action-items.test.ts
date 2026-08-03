// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  activeMentionQuery,
  buildSlackActionItemsPayload,
  buildSlackUserIdByName,
  filterMentionCandidates,
  formatActionItemsForSlack,
  formatActionItemsPlain,
  groupActionItemsByOwner,
  insertMention,
  normalizeActionItemMessage,
  personDisplayName,
  replaceMentionsForSlack,
  splitMentionSegments,
  type ActionItem,
} from "./lib/actionItems";
import { buildMetadata, metadataToMarkdown } from "./lib/metrics";
import { validateBrief } from "./lib/validate";
import type { DailyBrief, Person } from "./types";
import demo from "../public/demo/daily-brief.example.json";

const people: Person[] = [
  {
    id: "p1",
    name: "Omri Siniver",
    displayName: "Omri Siniver",
    slackUserId: "U11111111",
    status: "active",
    agenda: [],
  },
  {
    id: "p2",
    name: "Person Two",
    displayName: "Person Two",
    slackUserId: "U22222222",
    status: "active",
    agenda: [],
  },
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

describe("plain-text clipboard format", () => {
  it("formats readable @Name owners and * bullets without Slack user IDs", () => {
    expect(formatActionItemsPlain(items)).toBe(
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
    expect(formatActionItemsPlain(items)).not.toContain("<@");
  });
});

describe("Slack mrkdwn format", () => {
  it("formats bold title/owners with • bullets and Slack user mentions", () => {
    expect(formatActionItemsForSlack(items, people)).toBe(
      [
        "*Daily's action items*",
        "",
        "*<@U11111111>*",
        "• Ship the deploy with <@U22222222>",
        "• Follow up on reviews",
        "",
        "*<@U22222222>*",
        "• Ping design",
        "",
      ].join("\n"),
    );
  });

  it("falls back to plain owner/mention names when slackUserId is missing", () => {
    const noIds: Person[] = people.map(({ slackUserId: _id, ...rest }) => rest);
    const text = formatActionItemsForSlack(items, noIds);
    expect(text).toContain("*Omri Siniver*");
    expect(text).toContain("• Ship the deploy with @Person Two");
    expect(text).not.toContain("<@");
  });

  it("builds a Block Kit webhook payload with header + owner sections", () => {
    const payload = buildSlackActionItemsPayload(items, people);
    expect(payload.text).toContain("*Daily's action items*");
    expect(payload.blocks[0]).toEqual({
      type: "header",
      text: { type: "plain_text", text: "Daily's action items", emoji: true },
    });
    expect(payload.blocks[1]).toMatchObject({
      type: "section",
      text: {
        type: "mrkdwn",
        text: expect.stringContaining("*<@U11111111>*"),
      },
    });
    expect(payload.blocks[1]?.text?.text).toContain(
      "• Ship the deploy with <@U22222222>",
    );
  });

  it("replaces @Full Name mentions with <@ID> using longest-name-first matching", () => {
    const map = new Map([
      ["person two", "U22222222"],
      ["omri siniver", "U11111111"],
    ]);
    expect(replaceMentionsForSlack("Ask @Omri Siniver and @Person Two", map)).toBe(
      "Ask <@U11111111> and <@U22222222>",
    );
  });

  it("converts screenshot-style owners + @mentions when people have slackUserId", () => {
    const roster: Person[] = [
      {
        id: "aviv",
        name: "Aviv Atedgi",
        displayName: "Aviv Atedgi",
        slackUserId: "U0AVIV0001",
        status: "active",
        agenda: [],
      },
      {
        id: "omer",
        name: "Omer Chen",
        displayName: "Omer Chen",
        slackUserId: "U0OMER0001",
        status: "active",
        agenda: [],
      },
      {
        id: "omri",
        name: "Omri Siniver",
        displayName: "Omri Siniver",
        slackUserId: "U0OMRI0001",
        status: "active",
        agenda: [],
      },
      {
        id: "tom",
        name: "Tom Weiss",
        displayName: "Tom Weiss",
        slackUserId: "U0TOM00001",
        status: "active",
        agenda: [],
      },
      {
        id: "shimon",
        name: "Shimon Moyal",
        displayName: "Shimon Moyal",
        slackUserId: "U0SHIM0001",
        status: "active",
        agenda: [],
      },
    ];
    const captured: ActionItem[] = [
      {
        id: "a1",
        message: "Talk with @Omer Chen and with @Omri Siniver about something",
        ownerId: "aviv",
        ownerName: "Aviv Atedgi",
        createdAt: "2026-08-03T00:00:00.000Z",
      },
      {
        id: "a2",
        message: "Talk with @Tom Weiss",
        ownerId: "shimon",
        ownerName: "Shimon Moyal",
        createdAt: "2026-08-03T00:01:00.000Z",
      },
    ];

    const text = formatActionItemsForSlack(captured, roster);
    expect(text).toContain("*<@U0AVIV0001>*");
    expect(text).toContain("*<@U0SHIM0001>*");
    expect(text).toContain("• Talk with <@U0OMER0001> and with <@U0OMRI0001> about something");
    expect(text).toContain("• Talk with <@U0TOM00001>");
    expect(text).not.toContain("@Omer Chen");
    expect(text).not.toContain("*Aviv Atedgi*");

    const payload = buildSlackActionItemsPayload(captured, roster);
    expect(payload.blocks[1]?.text?.text).toBe(
      "*<@U0AVIV0001>*\n• Talk with <@U0OMER0001> and with <@U0OMRI0001> about something",
    );
    expect(payload.blocks[2]?.text?.text).toBe(
      "*<@U0SHIM0001>*\n• Talk with <@U0TOM00001>",
    );
  });

  it("matches @mentions with NBSP / odd spacing and resolves owners by name fallback", () => {
    const roster: Person[] = [
      {
        id: "p-omer",
        name: "Omer Chen",
        displayName: "Omer\u00a0Chen",
        slackUserId: "U0OMER0001",
        status: "active",
        agenda: [],
      },
      {
        id: "p-aviv",
        name: "Aviv Atedgi",
        slackUserId: "U0AVIV0001",
        status: "active",
        agenda: [],
      },
    ];
    const map = buildSlackUserIdByName(roster);
    expect(replaceMentionsForSlack("Ping @Omer  Chen please", map)).toBe(
      "Ping <@U0OMER0001> please",
    );

    // ownerId missing from roster map, but ownerName still matches.
    const orphanOwned: ActionItem[] = [
      {
        id: "x1",
        message: "Follow up",
        ownerId: "stale-id",
        ownerName: "Aviv Atedgi",
        createdAt: "2026-08-03T00:00:00.000Z",
      },
    ];
    expect(formatActionItemsForSlack(orphanOwned, roster)).toContain("*<@U0AVIV0001>*");
  });
});

describe("mention chips", () => {
  it("splits known @mentions into chip segments", () => {
    expect(splitMentionSegments("Ship with @Person Two today", people)).toEqual([
      { type: "text", text: "Ship with " },
      { type: "mention", name: "Person Two" },
      { type: "text", text: " today" },
    ]);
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

  it("treats a trailing space after @Name as a completed mention (menu closed)", () => {
    const inserted = insertMention("Talk to @Omri", 13, "Omri Siniver");
    expect(inserted).toEqual({
      text: "Talk to @Omri Siniver ",
      cursor: 22,
    });
    expect(activeMentionQuery(inserted.text, inserted.cursor)).toBeNull();
    // Cursor still inside the name (before the trailing space) should also not
    // matter for the completed-insert path — the space at the end of `before`
    // is what closes it when the caret sits after the insert.
    expect(activeMentionQuery("Talk to @Omri Siniver ", 22)).toBeNull();
    expect(activeMentionQuery("Talk to @Omri Siniver", 21)).toEqual({
      start: 8,
      query: "Omri Siniver",
    });
  });

  it("ranks earlier name matches above substring matches (raz → Raz before Komraz)", () => {
    const roster: Person[] = [
      {
        id: "boris",
        name: "Boris Komraz",
        displayName: "Boris Komraz",
        status: "active",
        agenda: [],
      },
      {
        id: "raz",
        name: "Raz Ben Simon",
        displayName: "Raz Ben Simon",
        status: "active",
        agenda: [],
      },
      {
        id: "other",
        name: "Someone Else",
        displayName: "Someone Else",
        status: "active",
        agenda: [],
      },
    ];
    expect(filterMentionCandidates(roster, "raz").map((p) => p.id)).toEqual([
      "raz",
      "boris",
    ]);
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

describe("brief Slack schema fields", () => {
  it("accepts people[].slackUserId on the demo brief (no meta.slack)", () => {
    const result = validateBrief(demo);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.brief.meta).not.toHaveProperty("slack");
    expect(result.brief.people[0]?.slackUserId).toBe("U00000001");
    expect(result.brief.people[1]?.slackUserId).toBe("U00000002");
  });

  it("rejects malformed slackUserId values", () => {
    const bad = structuredClone(demo) as Record<string, unknown>;
    const peopleList = bad.people as Array<Record<string, unknown>>;
    peopleList[0]!.slackUserId = "not-a-slack-id";
    const result = validateBrief(bad);
    expect(result.ok).toBe(false);
  });

  it("strips deprecated meta.slack so old briefs still validate", () => {
    const withLegacy = structuredClone(demo) as Record<string, unknown>;
    withLegacy.meta = {
      ...(withLegacy.meta as object),
      slack: {
        webhookUrl:
          "https://hooks.slack.com/services/T000/B000/XXX",
        channelName: "#example-daily",
      },
    };
    const result = validateBrief(withLegacy);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.brief.meta).not.toHaveProperty("slack");
  });
});
