# Daily Brief

A beautiful, keyboard-first **Daily Brief Previewer** — a Vite SPA that loads a
local `DailyBrief` JSON file and runs an interactive standup ritual that replaces
Jira's person-walker standup. Production deploys on Vercel stay mostly static;
optional `/api/send-slack` proxies action-item posts to a Slack Incoming Webhook.

The ritual has two phases:

1. **Insights** — a warm-up card stack (activity, shipped, watchouts, …).
2. **People walker** — a left rail of people plus the current speaker's enriched
   agenda and a per-person countdown timer.

The loaded JSON is the source of truth for presentation: colors, icons,
highlights, and talk tracks all come from the data, so the previewer stays dumb.

## Quick start

```bash
pnpm install
pnpm dev
```

Then open the printed local URL. To jump straight into a bundled demo brief,
append a `demo` query param:

- `?demo=1` — the full-feature example brief.
- `?demo=leaderboard` — a brief that showcases the leaderboard visualization.

### Build a static bundle

```bash
pnpm build      # type-checks then emits dist/
pnpm preview    # serve the built dist/ locally
```

The output in `dist/` is fully static and can be hosted anywhere.

## Loading a brief

You can load a `DailyBrief` JSON in four ways:

1. **Drag & drop** a `.json` file anywhere onto the page.
2. **Load .json file** button (file picker).
3. **Paste JSON** into the load dialog's textarea.
4. **`?demo=1`** / **`?demo=leaderboard`** query params load the bundled examples
   (also available as **Try the demo** and **Leaderboard demo** buttons).

The last successfully loaded brief and in-progress walker state are persisted to
`localStorage`, so a refresh restores the current person, order, completed
checkmarks, and skipped people. Invalid JSON or schema violations show a friendly
error listing the offending path and message. An agenda item that references an
unknown scope key renders a visible warning chip instead of crashing.

Selecting **End standup** first opens a recap. You can download exact JSON
metadata, copy a readable Markdown summary, resume, or confirm ending. Confirming
clears the brief and session and returns to the initial load screen; the timer
preset is intentionally retained.

### Slack action items

Configure a Slack Incoming Webhook once in the player UI (**Configure Slack** on
the load screen, the Slack icon in the ritual header, or **Slack** / the hint in
the end-standup recap). Channel name + webhook are stored in `localStorage` and
survive reloads — they are **not** part of the brief JSON.

When both are set, the recap shows **Send to #channel** (with the Slack logo)
alongside **Copy for Slack**. The player formats a polished Slack mrkdwn / Block
Kit payload (bold title & owners, `•` bullets, `<@USER_ID>` when
`people[].slackUserId` is set) and POSTs it through `/api/send-slack` so the
browser never talks to `hooks.slack.com` directly (CORS). Without a local
preset, only **Copy for Slack** is shown (with a hint to configure). Use
**Test** in the config dialog to verify the webhook.

Locally, `pnpm dev` / `pnpm preview` mount the same proxy via a Vite middleware.
On Vercel, `api/send-slack.js` handles it. See
[`docs/brief-schema-changelog-prompt.md`](./docs/brief-schema-changelog-prompt.md)
for the generator-facing schema notes (`people[].slackUserId` only).

## Standup panel

The People phase uses a compact Jira-inspired panel:

- The per-person timer defaults to **1:00**, ignores the brief's suggested
  duration, and remembers edits as your local preset. Click the clock to enter
  `m:ss`; editing restores a full paused timer.
- Moving to another person marks the previous person done. If the old timer was
  running or had ended, the fresh timer starts automatically; if it had never
  started, the fresh timer stays paused.
- Click a checked person to reopen them. This removes their checkmark and restores
  a full timer that waits for **Play**.
- Hover a person and use **×** to remove them; use **+** in the Skipped group to
  add them back.
- Drag people to reorder, use `Alt` + `↑`/`↓` from the keyboard, or shuffle the
  active order. All of this progress is persisted per brief until ending.
- Avatar images fall back to initials when missing or broken.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `→` / `Space` | Next insight section / next person |
| `←` | Previous |
| `N` / `P` | Next / previous person (People phase) |
| `I` | Jump back to Insights |
| `S` | Remove current person from this standup |
| `T` | Toggle the speaker timer |
| `Alt` + `↑` / `↓` | Reorder a focused person |
| `L` | Open the load / paste dialog |
| `Enter` | Advance from the last insight section into People |
| `?` | Toggle the shortcuts cheatsheet |

Shortcuts are ignored while you're typing in an input or textarea.

## The contract

This app implements **Daily Brief schema v2** (`schemaVersion: 2`). v2 adds an
optional `visualization` to insight cards (currently a `leaderboard` renderer);
standard cards are unchanged. The schema and full-feature examples are vendored:

- Schema: [`schema/daily-brief.schema.json`](./schema/daily-brief.schema.json) — JSON Schema (draft 2020-12)
- Downloadable schema: [`public/schema/daily-brief.schema.json`](./public/schema/daily-brief.schema.json) — synchronized byte-for-byte from the canonical schema
- Example: [`public/demo/daily-brief.example.json`](./public/demo/daily-brief.example.json)
- Leaderboard example: [`public/demo/daily-brief.leaderboard.example.json`](./public/demo/daily-brief.leaderboard.example.json)

Loaded JSON is validated at runtime with [Ajv](https://ajv.js.org/) against the
vendored schema. The empty screen and load dialog include a **Download JSON
schema** control so the exact same schema can be attached as context to an LLM.

### Root shape

```ts
DailyBrief = {
  schemaVersion: 2
  meta: Meta
  ritual: Ritual          // flow: ["insights", "people"]
  scopes: Scope[]         // catalog: key, label, icon, color, sortOrder
  insights: InsightSection[]
  people: Person[]
  extras?: Record<string, unknown>
}
```

- Agenda items reference `scopes[].key`.
- Person `status`: `active` | `skipped` | `ooo`.
- Scope / accent colors use the tokens `teal`, `red`, `amber`, `blue`, `violet`,
  `slate`, mapped to CSS variables.
- Icon strings (scope `icon`, section `icon`) map to
  [lucide-react](https://lucide.dev/) icons; unknown names fall back to `Circle`.

### Leaderboard visualization (v2)

An insight card may carry `visualization: { type: "leaderboard", entries: [...] }`
to render a ranked showcase instead of the standard card. The renderer:

- Chooses a `layout` (`podium`, `ranked_list`, `podium_and_list`) — defaulting from
  entry count — and automatically falls back to a ranked list when ranks tie.
- Preserves the author-provided entry order (it never re-sorts).
- Derives sensible defaults for `showScores` / `showMovement` from the data, and
  honors `showRank`, `showAvatars`, `maxVisible` (with a **Show all** control), and
  `density`.
- Renders movement with an icon **and** text (never color alone), and resolves each
  avatar through an image → emoji → initials fallback (a broken image URL never
  shows a broken-image icon).
- Runs `celebration` (`subtle` / `confetti`) as a one-shot entrance that is disabled
  under `prefers-reduced-motion`.
- Is keyboard accessible: focus an entry, `j`/`k` to move between entries,
  `Enter`/`Space`/`d` to expand its detail, `o` to open its link. Ritual navigation
  keys do not fire while an entry is focused.

To change the schema, bump `schemaVersion` and document the change — the previewer
is a read-only tool and never edits or saves the brief.

## Tech stack

- **Vite + React + TypeScript**
- **Ajv** (+ `ajv-formats`) for JSON Schema validation
- **lucide-react** for icons
- Package manager: **pnpm**

## Project layout

```
schema/                     vendored JSON Schema (v2)
public/demo/                bundled example briefs (default + leaderboard)
public/schema/              downloadable exact schema copy
public/assets/              static images (e.g. Slack logo)
api/send-slack.js           Vercel proxy for Slack Incoming Webhooks
server/slackSendProxy.mjs   shared proxy logic (Vite middleware + API)
docs/brief-schema-changelog-prompt.md
                            pasteable generator prompt + full schema
scripts/sync-schema.mjs     keeps the public schema byte-identical
src/
  App.tsx                   top-level orchestration + load/drag-drop
  types.ts                  TypeScript mirror of the schema
  lib/                      validation, sorting, storage, icons, leaderboard, Slack
  hooks/                    keyboard + timer + reduced-motion hooks
  components/               ritual, insights, people walker, cards, timer, leaderboard
  styles/                   design tokens + global + component CSS
```
