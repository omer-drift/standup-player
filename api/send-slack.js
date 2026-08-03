/**
 * Vercel serverless proxy: browser → /api/send-slack → Slack Incoming Webhook.
 * Avoids browser CORS blocks on hooks.slack.com.
 */
import {
  parseSlackSendBody,
  postToSlackWebhook,
} from "../server/slackSendProxy.mjs";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  const parsed = parseSlackSendBody(req.body);
  if (!parsed.ok) {
    res.status(parsed.status).json({ ok: false, error: parsed.error });
    return;
  }

  try {
    const result = await postToSlackWebhook(parsed.webhookUrl, parsed.slackBody);
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    res.status(200).json({ ok: true, slack: result.slack });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(502).json({ ok: false, error: `Failed to reach Slack: ${message}` });
  }
}
