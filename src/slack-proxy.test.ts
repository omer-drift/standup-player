// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  isSlackIncomingWebhookUrl,
  parseSlackSendBody,
} from "../server/slackSendProxy.mjs";

describe("Slack webhook proxy helpers", () => {
  it("accepts only https hooks.slack.com/services URLs", () => {
    expect(
      isSlackIncomingWebhookUrl(
        "https://hooks.slack.com/services/T000/B000/XXX",
      ),
    ).toBe(true);
    expect(isSlackIncomingWebhookUrl("https://example.com/hooks")).toBe(false);
    expect(
      isSlackIncomingWebhookUrl("http://hooks.slack.com/services/T000/B000/XXX"),
    ).toBe(false);
  });

  it("parses text + blocks payloads", () => {
    const parsed = parseSlackSendBody({
      webhookUrl: "https://hooks.slack.com/services/T000/B000/XXX",
      text: "*Daily's action items*",
      blocks: [{ type: "header", text: { type: "plain_text", text: "Hi" } }],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.slackBody.text).toContain("Daily's action items");
    expect(parsed.slackBody.blocks).toHaveLength(1);
  });

  it("rejects missing webhook or empty content", () => {
    expect(parseSlackSendBody({ text: "hi" }).ok).toBe(false);
    expect(
      parseSlackSendBody({
        webhookUrl: "https://hooks.slack.com/services/T000/B000/XXX",
      }).ok,
    ).toBe(false);
  });
});
