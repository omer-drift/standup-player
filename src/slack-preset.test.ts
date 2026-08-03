// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearSlackPreset,
  isSlackPresetConfigured,
  loadSlackPreset,
  saveSlackPreset,
} from "./lib/storage";
import { buildSlackTestMessage, isSlackIncomingWebhookUrl } from "./lib/sendSlack";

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
}

describe("Slack localStorage preset", () => {
  beforeEach(installStorage);
  afterEach(() => {
    localStorage.clear();
  });

  it("round-trips webhook + channel name", () => {
    expect(loadSlackPreset()).toBeNull();
    saveSlackPreset({
      webhookUrl:
        "https://hooks.slack.com/services/T000/B000/XXX",
      channelName: "#eng-daily",
    });
    expect(loadSlackPreset()).toEqual({
      webhookUrl:
        "https://hooks.slack.com/services/T000/B000/XXX",
      channelName: "#eng-daily",
    });
    expect(isSlackPresetConfigured(loadSlackPreset())).toBe(true);
  });

  it("clears the preset", () => {
    saveSlackPreset({
      webhookUrl: "https://hooks.slack.com/services/T000/B000/XXX",
      channelName: "#x",
    });
    clearSlackPreset();
    expect(loadSlackPreset()).toBeNull();
  });

  it("rejects incomplete saves", () => {
    saveSlackPreset({ webhookUrl: "", channelName: "#eng-daily" });
    expect(loadSlackPreset()).toBeNull();
  });
});

describe("Slack webhook URL shape", () => {
  it("accepts Incoming Webhook URLs only", () => {
    expect(
      isSlackIncomingWebhookUrl(
        "https://hooks.slack.com/services/T000/B000/XXXXXXXX",
      ),
    ).toBe(true);
    expect(isSlackIncomingWebhookUrl("https://example.com/hook")).toBe(false);
    expect(isSlackIncomingWebhookUrl("http://hooks.slack.com/services/T/B/X")).toBe(
      false,
    );
  });

  it("builds a short test message", () => {
    expect(buildSlackTestMessage("#eng-daily")).toContain("#eng-daily");
    expect(buildSlackTestMessage("#eng-daily")).toContain("Slack integration test");
  });
});
