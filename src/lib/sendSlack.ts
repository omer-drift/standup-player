import type { SlackActionItemsPayload } from "./actionItems";

export type SendSlackResult =
  | { ok: true }
  | { ok: false; error: string };

const SLACK_HOOKS_HOST = "hooks.slack.com";
const SLACK_HOOKS_PATH_PREFIX = "/services/";

/** Light client-side check matching the /api/send-slack proxy rules. */
export function isSlackIncomingWebhookUrl(value: string): boolean {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return (
      url.protocol === "https:" &&
      url.hostname === SLACK_HOOKS_HOST &&
      url.pathname.startsWith(SLACK_HOOKS_PATH_PREFIX)
    );
  } catch {
    return false;
  }
}

/**
 * POST a Slack Incoming Webhook payload through the local/Vercel `/api/send-slack`
 * proxy so the browser never talks to hooks.slack.com directly (CORS).
 */
export async function sendSlackMessage(input: {
  webhookUrl: string;
  text: string;
  blocks?: unknown[];
}): Promise<SendSlackResult> {
  let response: Response;
  try {
    response = await fetch("/api/send-slack", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        webhookUrl: input.webhookUrl,
        text: input.text,
        ...(input.blocks && input.blocks.length > 0 ? { blocks: input.blocks } : {}),
      }),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: `Network error — is the Slack proxy running? (${message})`,
    };
  }

  let data: { ok?: boolean; error?: string } = {};
  try {
    data = (await response.json()) as { ok?: boolean; error?: string };
  } catch {
    data = {};
  }

  if (!response.ok || data.ok === false) {
    return {
      ok: false,
      error: data.error?.trim() || `Send failed (${response.status})`,
    };
  }

  return { ok: true };
}

/**
 * POST action-items payload through the local/Vercel `/api/send-slack` proxy.
 * The webhook URL comes from the player's local Slack preset (localStorage).
 */
export async function sendActionItemsToSlack(input: {
  webhookUrl: string;
  payload: SlackActionItemsPayload;
}): Promise<SendSlackResult> {
  return sendSlackMessage({
    webhookUrl: input.webhookUrl,
    text: input.payload.text,
    blocks: input.payload.blocks,
  });
}

/** Short mrkdwn used by Configure Slack → Test. */
export function buildSlackTestMessage(channelName: string): string {
  const label = channelName.trim() || "channel";
  return `*Daily Brief* — Slack integration test for ${label} ✅`;
}
