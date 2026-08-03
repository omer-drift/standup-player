// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import demo from "../public/demo/daily-brief.example.json";
import { App } from "./App";

const STORAGE_KEY = "daily-brief:last";
const SESSION_KEY = "daily-brief:session";
const SLACK_PRESET_KEY = "daily-brief:slack-preset";
const OPENING_PROMPT = demo.ritual.openingPrompt;

function installStorage() {
  const values = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
  });
  Object.defineProperty(window, "localStorage", {
    value: storage,
    configurable: true,
  });
}

function seedBrief(session: { skipped: string[]; done: string[]; currentId: string | null }) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      briefId: demo.meta.id,
      order: demo.people.map((person) => person.id),
      ...session,
    }),
  );
  window.history.replaceState({}, "", "/");
}

describe("insights phase", () => {
  beforeEach(() => {
    installStorage();
    seedBrief({ skipped: [], done: [], currentId: demo.people[0]?.id ?? null });
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("does not render the ritual opening prompt", async () => {
    render(<App />);

    await screen.findByRole("tab", { name: "Insights" });
    expect(screen.queryByText(OPENING_PROMPT)).not.toBeInTheDocument();
  });
});

describe("ending a standup", () => {
  beforeEach(() => {
    installStorage();
    seedBrief({ skipped: [], done: [], currentId: demo.people[0]?.id ?? null });
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("offers resume before clearing the brief and session", async () => {
    render(<App />);

    const peopleTab = await screen.findByRole("tab", { name: "People" });
    fireEvent.click(peopleTab);
    fireEvent.click(screen.getByRole("button", { name: /^end standup$/i }));

    const dialog = screen.getByRole("dialog", { name: "End standup" });
    expect(within(dialog).getByRole("button", { name: /export metadata/i })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: /copy summary/i })).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: /resume/i }));
    expect(screen.queryByRole("dialog", { name: "End standup" })).not.toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^end standup$/i }));
    const confirmation = screen.getByRole("dialog", { name: "End standup" });
    fireEvent.click(within(confirmation).getByRole("button", { name: /^end standup$/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /walk the room/i })).toBeInTheDocument();
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(screen.queryByText("Standup complete")).not.toBeInTheDocument();
  });

  it("surfaces Send to Slack from the local Slack preset once action items exist", async () => {
    localStorage.setItem(
      SLACK_PRESET_KEY,
      JSON.stringify({
        webhookUrl:
          "https://hooks.slack.com/services/T000/B000/XXX",
        channelName: "#example-daily",
      }),
    );
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        briefId: demo.meta.id,
        order: demo.people.map((person) => person.id),
        skipped: [],
        done: [],
        currentId: demo.people[0]?.id ?? null,
        actionItems: [
          {
            id: "a1",
            ownerId: demo.people[0]?.id,
            ownerName: demo.people[0]?.displayName ?? demo.people[0]?.name,
            message: "Ship the demo fix",
            createdAt: "2026-08-03T10:00:00Z",
          },
        ],
      }),
    );

    render(<App />);

    fireEvent.click(await screen.findByRole("tab", { name: "People" }));
    fireEvent.click(screen.getByRole("button", { name: /^end standup$/i }));

    const dialog = screen.getByRole("dialog", { name: "End standup" });
    expect(
      within(dialog).getByRole("button", { name: /send to #example-daily/i }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: /^copy$/i })).toBeInTheDocument();
  });
});

describe("global shortcuts while modals are open", () => {
  beforeEach(() => {
    installStorage();
    seedBrief({ skipped: [], done: [], currentId: demo.people[0]?.id ?? null });
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("ignores ritual shortcuts like I→Insights while Action items is open", async () => {
    render(<App />);

    const peopleTab = await screen.findByRole("tab", { name: "People" });
    fireEvent.click(peopleTab);
    expect(peopleTab).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(window, { key: "a" });
    expect(screen.getByRole("dialog", { name: "Action items" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "i" });
    expect(peopleTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Insights" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    expect(screen.getByRole("dialog", { name: "Action items" })).toBeInTheDocument();
  });

  it("still jumps to Insights with I when no modal is open", async () => {
    render(<App />);

    const peopleTab = await screen.findByRole("tab", { name: "People" });
    fireEvent.click(peopleTab);

    fireEvent.keyDown(window, { key: "i" });
    expect(screen.getByRole("tab", { name: "Insights" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});

describe("finishing on the last person", () => {
  beforeEach(() => {
    installStorage();
    // person-three is the last active speaker; four and five sit out.
    seedBrief({
      skipped: ["person-four", "person-five"],
      done: [],
      currentId: "person-three",
    });
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("marks the last speaker done and opens the end standup confirmation", async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole("tab", { name: "People" }));

    // The timer was never played, but Done is an explicit completion.
    const done = screen.getByRole("button", { name: "Done" });
    expect(done).toBeEnabled();
    fireEvent.click(done);

    const dialog = screen.getByRole("dialog", { name: "End standup" });
    expect(within(dialog).getByText("Covered").previousElementSibling).toHaveTextContent("1");

    fireEvent.click(within(dialog).getByRole("button", { name: /resume/i }));

    fireEvent.contextMenu(screen.getByRole("button", { name: "Person Three" }));
    expect(screen.getByRole("menuitem", { name: "Mark as undone" })).toBeInTheDocument();
  });
});
