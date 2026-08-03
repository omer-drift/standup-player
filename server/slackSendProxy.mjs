/**
 * Shared Slack Incoming Webhook proxy for Vite middleware and Vercel /api.
 * Validates the webhook host, then POSTs the payload server-side (avoids CORS).
 */

const SLACK_HOOKS_HOST = "hooks.slack.com";
const SLACK_HOOKS_PATH_PREFIX = "/services/";

export function isSlackIncomingWebhookUrl(value) {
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
 * @param {{ webhookUrl: unknown, text?: unknown, blocks?: unknown, payload?: unknown }} body
 * @returns {{ ok: true, webhookUrl: string, slackBody: Record<string, unknown> } | { ok: false, status: number, error: string }}
 */
export function parseSlackSendBody(body) {
  if (!body || typeof body !== "object") {
    return { ok: false, status: 400, error: "Expected JSON body" };
  }

  const webhookUrl =
    typeof body.webhookUrl === "string" ? body.webhookUrl.trim() : "";
  if (!isSlackIncomingWebhookUrl(webhookUrl)) {
    return {
      ok: false,
      status: 400,
      error: "webhookUrl must be an https://hooks.slack.com/services/… URL",
    };
  }

  const nested =
    body.payload && typeof body.payload === "object" ? body.payload : null;
  const text =
    typeof body.text === "string"
      ? body.text
      : nested && typeof nested.text === "string"
        ? nested.text
        : "";
  const blocks = Array.isArray(body.blocks)
    ? body.blocks
    : nested && Array.isArray(nested.blocks)
      ? nested.blocks
      : undefined;

  if (!text.trim() && (!blocks || blocks.length === 0)) {
    return {
      ok: false,
      status: 400,
      error: "Provide text and/or blocks to post",
    };
  }

  /** @type {Record<string, unknown>} */
  const slackBody = {};
  if (text) slackBody.text = text;
  if (blocks && blocks.length > 0) slackBody.blocks = blocks;

  return { ok: true, webhookUrl, slackBody };
}

/**
 * @param {string} webhookUrl
 * @param {Record<string, unknown>} slackBody
 */
export async function postToSlackWebhook(webhookUrl, slackBody) {
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(slackBody),
  });
  const responseText = await response.text();
  if (!response.ok) {
    return {
      ok: false,
      status: 502,
      error: `Slack webhook failed (${response.status}): ${responseText.slice(0, 200) || response.statusText}`,
    };
  }
  return { ok: true, status: 200, slack: responseText || "ok" };
}

/**
 * Connect-style middleware used by Vite dev/preview.
 * @returns {(req: import('http').IncomingMessage, res: import('http').ServerResponse, next: () => void) => void}
 */
export function createSlackSendMiddleware() {
  return (req, res, next) => {
    const url = req.url?.split("?")[0] ?? "";
    if (url !== "/api/send-slack") {
      next();
      return;
    }

    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.end();
      return;
    }

    if (req.method !== "POST") {
      res.statusCode = 405;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Allow", "POST, OPTIONS");
      res.end(JSON.stringify({ ok: false, error: "Method not allowed" }));
      return;
    }

    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      void (async () => {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Access-Control-Allow-Origin", "*");

        let body;
        try {
          const raw = Buffer.concat(chunks).toString("utf8");
          body = raw ? JSON.parse(raw) : {};
        } catch {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: "Invalid JSON body" }));
          return;
        }

        const parsed = parseSlackSendBody(body);
        if (!parsed.ok) {
          res.statusCode = parsed.status;
          res.end(JSON.stringify({ ok: false, error: parsed.error }));
          return;
        }

        try {
          const result = await postToSlackWebhook(
            parsed.webhookUrl,
            parsed.slackBody,
          );
          res.statusCode = result.status;
          res.end(
            JSON.stringify(
              result.ok
                ? { ok: true, slack: result.slack }
                : { ok: false, error: result.error },
            ),
          );
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          res.statusCode = 502;
          res.end(
            JSON.stringify({
              ok: false,
              error: `Failed to reach Slack: ${message}`,
            }),
          );
        }
      })();
    });
  };
}
