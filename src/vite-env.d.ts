/// <reference types="vite/client" />

declare module "*slackSendProxy.mjs" {
  export function isSlackIncomingWebhookUrl(value: unknown): boolean;

  export function parseSlackSendBody(body: unknown):
    | { ok: true; webhookUrl: string; slackBody: Record<string, unknown> }
    | { ok: false; status: number; error: string };

  export function postToSlackWebhook(
    webhookUrl: string,
    slackBody: Record<string, unknown>,
  ): Promise<
    | { ok: true; status: number; slack: string }
    | { ok: false; status: number; error: string }
  >;

  export function createSlackSendMiddleware(): (
    req: import("node:http").IncomingMessage,
    res: import("node:http").ServerResponse,
    next: (err?: unknown) => void,
  ) => void;
}
