// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EndStandupDialog } from "./components/EndStandupDialog";
import type { StandupMetadata } from "./lib/metrics";
import type { SlackPreset } from "./lib/storage";
import type { Person } from "./types";

const people: Person[] = [
  {
    id: "p1",
    name: "Aviv Atedgi",
    displayName: "Aviv Atedgi",
    slackUserId: "U11111111",
    status: "active",
    agenda: [],
  },
];

const baseMeta: StandupMetadata = {
  generatedAt: "2026-08-03T10:00:00Z",
  brief: { id: "daily-test", date: "2026-08-03", title: "Sunday Daily", team: "Product" },
  totals: { standupSeconds: 6, insightsSeconds: 2, peopleSeconds: 4 },
  timerPresetSeconds: 60,
  sections: [],
  people: [{ id: "p1", name: "Aviv Atedgi", seconds: 4, outcome: "not reached" }],
  actionItems: [
    {
      id: "a1",
      ownerId: "p1",
      ownerName: "Aviv Atedgi",
      message: "Follow up with @Aviv Atedgi",
      createdAt: "2026-08-03T10:00:00Z",
    },
  ],
};

const slackPreset: SlackPreset = {
  webhookUrl: "https://hooks.slack.com/services/T000/B000/XXX",
  channelName: "#example-daily",
};

const hintMatcher = (_content: string, element: Element | null) =>
  Boolean(element?.classList.contains("recap-actions__hint"));

afterEach(cleanup);

describe("EndStandupDialog Slack actions", () => {
  it("shows Send to #channel (with Slack logo) when a local Slack preset is configured", () => {
    render(
      <EndStandupDialog
        metadata={baseMeta}
        people={people}
        slackPreset={slackPreset}
        onConfigureSlack={() => {}}
        onResume={() => {}}
        onEnd={() => {}}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "End standup" });
    const copy = within(dialog).getByRole("button", { name: /^copy$/i });
    const send = within(dialog).getByRole("button", { name: /send to #example-daily/i });
    expect(send).toBeInTheDocument();
    expect(send.querySelector("img.btn__slack-logo")).toHaveAttribute(
      "src",
      expect.stringContaining("assets/slack-logo.png"),
    );
    expect(copy.compareDocumentPosition(send) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      within(dialog).queryByRole("button", { name: /configure slack/i }),
    ).not.toBeInTheDocument();
    expect(within(dialog).queryByText(hintMatcher)).not.toBeInTheDocument();
  });

  it("hides Send and keeps Copy as primary fallback when no local preset", () => {
    render(
      <EndStandupDialog
        metadata={baseMeta}
        people={people}
        slackPreset={null}
        onConfigureSlack={() => {}}
        onResume={() => {}}
        onEnd={() => {}}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "End standup" });
    expect(within(dialog).queryByRole("button", { name: /send to/i })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: /^copy$/i })).toBeInTheDocument();
    expect(within(dialog).getByText(hintMatcher)).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: /configure slack/i }),
    ).toBeInTheDocument();
  });

  it("hides Send when webhookUrl or channelName is blank", () => {
    render(
      <EndStandupDialog
        metadata={baseMeta}
        people={people}
        slackPreset={{ webhookUrl: "  ", channelName: "#example-daily" }}
        onConfigureSlack={() => {}}
        onResume={() => {}}
        onEnd={() => {}}
      />,
    );

    expect(screen.queryByRole("button", { name: /send to/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^copy$/i })).toBeInTheDocument();
  });

  it("renders a clean owner/bullet summary without mention chips", () => {
    render(
      <EndStandupDialog
        metadata={baseMeta}
        people={people}
        slackPreset={slackPreset}
        onConfigureSlack={() => {}}
        onResume={() => {}}
        onEnd={() => {}}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "End standup" });
    expect(dialog.querySelector(".mention-chip")).toBeNull();
    expect(within(dialog).getByText("@Aviv Atedgi")).toBeInTheDocument();
    expect(within(dialog).getByText("Follow up with @Aviv Atedgi")).toBeInTheDocument();
  });

  it("copies plain-text action items with @Name (no Slack user IDs)", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(
      <EndStandupDialog
        metadata={baseMeta}
        people={people}
        slackPreset={slackPreset}
        onConfigureSlack={() => {}}
        onResume={() => {}}
        onEnd={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^copy$/i }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        [
          "Daily's action items:",
          "@Aviv Atedgi:",
          "* Follow up with @Aviv Atedgi",
          "",
        ].join("\n"),
      );
    });
    expect(writeText.mock.calls[0]?.[0]).not.toContain("<@");
  });
});

