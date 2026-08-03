# Daily Brief JSON generator prompt

Paste everything below the line into a Cursor chat that generates Daily Brief JSON for the standup player.

---

# Role

You generate a single valid **Daily Brief schema v2** JSON document for the Daily Brief Previewer (standup-player). Output **only** the JSON object (no markdown fences unless asked). The JSON must validate against the schema embedded below (Ajv / draft 2020-12, `additionalProperties: false` everywhere it is set).

# Changelog (read this first)

These rules supersede any older Daily Brief generator instructions you may have.

## REMOVED from the brief JSON

Do **not** emit any of the following (they are no longer part of the schema):

- `meta.slack`
- `meta.slack.webhookUrl`
- `meta.slack.channelName`

**Why:** Slack Incoming Webhook URL + destination channel name are configured in the **player UI**, not generated into the brief. The facilitator sets them once under **Configure Slack Integration** (load screen Slack control, ritual header Slack icon, or end-standup recap). That preset is stored in browser `localStorage` and powers **Send to #channel** / **Test**. The browser never POSTs to Slack directly; the player proxies via `/api/send-slack`. Without a local preset, the UI falls back to **Copy for Slack**.

If you still see old examples with `meta.slack`, ignore them. The player's validator strips deprecated `meta.slack` for backward compatibility, but new briefs must not include it.

## ADDED / emphasize: `people[].slackUserId`

Optional per person in the schema, but **required for working Slack tags**. When present, action-item posts convert:

- Owner headers → `*<@USER_ID>*`
- In-message `@Full Name` → `<@USER_ID>` when the name matches that person's `displayName` or `name`

When absent, owner headers stay `*Full Name*` and mentions stay as `@Full Name`.

**Do not pre-format action-item messages for Slack** — the player builds polished Slack mrkdwn + Block Kit at send time. Store people with plain display names; action items captured in the UI use `@Full Name` mentions. Do **not** put `<@U…>`, `*bold*`, or Block Kit JSON inside agenda copy, and do **not** invent action items in the brief (they are captured during the ritual).

## Still optional (docs only): `meta.channel`

Optional string hint for automation/docs (e.g. `#eng-daily`). **Not used for Send** — the player uses the local webhook/channel preset.

# Brief property paths (Slack-related)

| Path | Required? | Type | Purpose |
|------|-----------|------|---------|
| `people[].slackUserId` | optional in schema; **needed for tags** | string | Slack member ID for `<@U…>` mentions |
| `meta.channel` | optional | string | Docs/automation hint only — **not** used for Send |

Player-side only (never put in JSON): webhook URL + channel name for Send.

# Rules for `people[].slackUserId`

1. Pattern (must match schema): `^[UW][A-Z0-9]{8,}$`
   - Examples: `U012ABCDEF`, enterprise workspace users `W…`
2. Source: Slack → user profile → ⋯ → **Copy member ID** (not the `@handle`, not email).
3. Prefer setting it for every active person when you know the IDs — that is what makes `@Full Name` become a real Slack tag.
4. Omit the field (do not invent fake IDs) when unknown.
5. Invalid IDs fail Ajv validation — do not use lowercase, `@U…` wrappers, or short placeholders.

# Example (Slack mention fields)

Illustrative fragment — real briefs also need `schemaVersion`, `ritual`, `scopes`, `insights`, and real `agenda` items:

```json
{
  "meta": {
    "id": "daily-2026-08-03",
    "date": "2026-08-03",
    "timezone": "Asia/Jerusalem",
    "generatedAt": "2026-08-03T07:30:00+03:00",
    "title": "Monday Team Daily",
    "team": { "key": "product", "name": "Product Engineering" },
    "sources": ["jira", "github", "slack"],
    "channel": "#eng-daily"
  },
  "people": [
    {
      "id": "alex.reed",
      "name": "Alex Reed",
      "displayName": "Alex Reed",
      "slackUserId": "U012ABCDEF",
      "status": "active",
      "sortOrder": 1,
      "agenda": []
    },
    {
      "id": "sam.lee",
      "name": "Sam Lee",
      "displayName": "Sam Lee",
      "status": "active",
      "sortOrder": 2,
      "agenda": []
    }
  ]
}
```

Notes:
- Alex has `slackUserId` → Slack posts mention `<@U012ABCDEF>`.
- Sam has no id → owner/mentions stay as plain name / `@Sam Lee`.
- There is **no** `meta.slack` — Send still requires the player user to **Configure Slack Integration** locally.
- `meta.channel` is optional documentation only.
- `agenda: []` is only for illustration; real briefs should include agenda items.

# Other generation rules

- `schemaVersion` must be `2`.
- `ritual.flow` must be exactly `["insights", "people"]`; `insightsMode`: `"cards"`; `peopleMode`: `"walker"`.
- Every `agenda[].scope` must match a `scopes[].key`.
- Colors: `teal` | `red` | `amber` | `blue` | `violet` | `slate`.
- Icons: lucide-style names (unknown names fall back in the UI).
- `additionalProperties: false` — do not invent unknown keys (including `meta.slack`).
- Optional `insight.cards[].visualization` with `type: "leaderboard"` is supported.

# Full JSON Schema (source of truth)

The player validates with Ajv against this exact schema (`schema/daily-brief.schema.json`):

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/schemas/daily-brief/v2.json",
  "title": "DailyBriefV2",
  "description": "Versioned daily standup brief: insights-first cards, then per-person enriched agendas for a Jira-standup replacement walker UI.",
  "type": "object",
  "additionalProperties": false,
  "required": ["schemaVersion", "meta", "ritual", "scopes", "insights", "people"],
  "properties": {
    "schemaVersion": {
      "type": "integer",
      "const": 2
    },
    "meta": {
      "$ref": "#/$defs/Meta"
    },
    "ritual": {
      "$ref": "#/$defs/Ritual"
    },
    "scopes": {
      "type": "array",
      "minItems": 1,
      "items": {
        "$ref": "#/$defs/Scope"
      }
    },
    "insights": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/InsightSection"
      }
    },
    "people": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/Person"
      }
    },
    "extras": {
      "type": "object",
      "description": "Forward-compat escape hatch for board snapshots and other non-core data.",
      "additionalProperties": true
    }
  },
  "$defs": {
    "ColorToken": {
      "type": "string",
      "enum": ["teal", "red", "amber", "blue", "violet", "slate"]
    },
    "Priority": {
      "type": "string",
      "enum": ["highest", "high", "medium", "low", "lowest"]
    },
    "PersonStatus": {
      "type": "string",
      "enum": ["active", "skipped", "ooo"]
    },
    "Metric": {
      "type": "object",
      "additionalProperties": false,
      "required": ["label", "value"],
      "properties": {
        "label": {
          "type": "string",
          "minLength": 1
        },
        "value": {
          "oneOf": [
            {
              "type": "string"
            },
            {
              "type": "number"
            }
          ]
        }
      }
    },
    "Meta": {
      "type": "object",
      "additionalProperties": false,
      "required": ["id", "date", "timezone", "generatedAt", "team", "sources"],
      "properties": {
        "id": {
          "type": "string",
          "minLength": 1,
          "description": "Stable brief id, e.g. daily-2026-07-27"
        },
        "date": {
          "type": "string",
          "format": "date",
          "description": "ISO date of the standup day"
        },
        "timezone": {
          "type": "string",
          "minLength": 1,
          "description": "IANA timezone, e.g. Asia/Jerusalem"
        },
        "generatedAt": {
          "type": "string",
          "format": "date-time"
        },
        "title": {
          "type": "string"
        },
        "subtitle": {
          "type": "string"
        },
        "team": {
          "type": "object",
          "additionalProperties": false,
          "required": ["key", "name"],
          "properties": {
            "key": {
              "type": "string",
              "minLength": 1
            },
            "name": {
              "type": "string",
              "minLength": 1
            }
          }
        },
        "sources": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1
          },
          "description": "Systems that contributed, e.g. jira, github, slack, amplitude"
        },
        "channel": {
          "type": "string",
          "description": "Optional Slack channel hint for automation or docs. Not used for Send — the player stores webhook/channel in a local preset."
        }
      }
    },
    "Ritual": {
      "type": "object",
      "additionalProperties": false,
      "required": ["flow", "insightsMode", "peopleMode", "defaultSecondsPerPerson"],
      "properties": {
        "flow": {
          "type": "array",
          "const": ["insights", "people"],
          "description": "Fixed v1 facilitation order"
        },
        "insightsMode": {
          "type": "string",
          "const": "cards"
        },
        "peopleMode": {
          "type": "string",
          "const": "walker"
        },
        "defaultSecondsPerPerson": {
          "type": "integer",
          "minimum": 30,
          "maximum": 600
        },
        "openingPrompt": {
          "type": "string"
        },
        "closingPrompt": {
          "type": "string"
        }
      }
    },
    "Scope": {
      "type": "object",
      "additionalProperties": false,
      "required": ["key", "label", "icon", "color", "sortOrder"],
      "properties": {
        "key": {
          "type": "string",
          "minLength": 1,
          "pattern": "^[a-z][a-z0-9_]*$"
        },
        "label": {
          "type": "string",
          "minLength": 1
        },
        "icon": {
          "type": "string",
          "minLength": 1,
          "description": "Lucide-style icon name"
        },
        "color": {
          "$ref": "#/$defs/ColorToken"
        },
        "description": {
          "type": "string"
        },
        "sortOrder": {
          "type": "integer"
        }
      }
    },
    "InsightSection": {
      "type": "object",
      "additionalProperties": false,
      "required": ["id", "title", "cards"],
      "properties": {
        "id": {
          "type": "string",
          "minLength": 1
        },
        "title": {
          "type": "string",
          "minLength": 1
        },
        "subtitle": {
          "type": "string"
        },
        "icon": {
          "type": "string"
        },
        "accent": {
          "$ref": "#/$defs/ColorToken"
        },
        "priority": {
          "type": "integer",
          "description": "Lower = earlier in the insight stack"
        },
        "cards": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/InsightCard"
          }
        }
      }
    },
    "InsightCard": {
      "type": "object",
      "additionalProperties": false,
      "required": ["id", "title", "summary"],
      "properties": {
        "id": {
          "type": "string",
          "minLength": 1
        },
        "title": {
          "type": "string",
          "minLength": 1
        },
        "summary": {
          "type": "string",
          "minLength": 1
        },
        "url": {
          "type": "string",
          "format": "uri"
        },
        "emoji": {
          "type": "string"
        },
        "highlight": {
          "type": "boolean"
        },
        "metrics": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Metric"
          }
        },
        "tags": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "source": {
          "type": "string",
          "description": "Origin system, e.g. amplitude, jira, github, slack"
        },
        "visualization": {
          "$ref": "#/$defs/CardVisualization",
          "description": "Optional specialized renderer. Omit for the standard insight-card layout."
        }
      }
    },
    "CardVisualization": {
      "oneOf": [
        {
          "$ref": "#/$defs/LeaderboardVisualization"
        }
      ]
    },
    "LeaderboardVisualization": {
      "type": "object",
      "additionalProperties": false,
      "required": ["type", "entries"],
      "properties": {
        "type": {
          "type": "string",
          "const": "leaderboard"
        },
        "rankingLabel": {
          "type": "string",
          "description": "Short label for what is ranked, e.g. Customer impact"
        },
        "methodology": {
          "type": "string",
          "description": "Human-readable explanation of how entries were ranked"
        },
        "periodLabel": {
          "type": "string",
          "description": "Display period, e.g. Shipped today or Since yesterday's daily"
        },
        "scoreLabel": {
          "type": "string",
          "description": "Meaning of score values when present"
        },
        "display": {
          "$ref": "#/$defs/LeaderboardDisplay"
        },
        "entries": {
          "type": "array",
          "minItems": 1,
          "items": {
            "$ref": "#/$defs/LeaderboardEntry"
          }
        }
      }
    },
    "LeaderboardDisplay": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "layout": {
          "type": "string",
          "enum": ["podium", "ranked_list", "podium_and_list"],
          "description": "Controlled responsive composition preset"
        },
        "density": {
          "type": "string",
          "enum": ["comfortable", "compact"]
        },
        "showRank": {
          "type": "boolean"
        },
        "showAvatars": {
          "type": "boolean"
        },
        "showScores": {
          "type": "boolean"
        },
        "showMovement": {
          "type": "boolean"
        },
        "maxVisible": {
          "type": "integer",
          "minimum": 1,
          "maximum": 25
        },
        "celebration": {
          "type": "string",
          "enum": ["none", "subtle", "confetti"],
          "description": "One-shot entrance treatment; must respect reduced motion"
        }
      }
    },
    "LeaderboardEntry": {
      "type": "object",
      "additionalProperties": false,
      "required": ["id", "rank", "name", "headline"],
      "properties": {
        "id": {
          "type": "string",
          "minLength": 1
        },
        "rank": {
          "type": "integer",
          "minimum": 1,
          "description": "Equal ranks are allowed for ties"
        },
        "rankLabel": {
          "type": "string",
          "description": "Optional rank override such as Joint 2nd"
        },
        "name": {
          "type": "string",
          "minLength": 1
        },
        "displayName": {
          "type": "string"
        },
        "personId": {
          "type": "string",
          "minLength": 1,
          "description": "Optional cross-link to people[].id for jump-to-person later"
        },
        "avatarUrl": {
          "type": "string",
          "format": "uri"
        },
        "emoji": {
          "type": "string"
        },
        "headline": {
          "type": "string",
          "minLength": 1,
          "description": "Concise impact statement, ideally 5–8 words"
        },
        "detail": {
          "type": "string",
          "description": "Optional supporting explanation"
        },
        "score": {
          "type": "number"
        },
        "scoreDisplay": {
          "type": "string",
          "description": "Formatted score such as 9.4 or 3 big wins"
        },
        "movement": {
          "type": "string",
          "enum": ["up", "down", "same", "new"]
        },
        "movementDelta": {
          "type": "integer",
          "minimum": 1,
          "description": "Number of positions moved; omit for same/new"
        },
        "badge": {
          "$ref": "#/$defs/LeaderboardBadge"
        },
        "accent": {
          "$ref": "#/$defs/ColorToken"
        },
        "highlights": {
          "type": "array",
          "maxItems": 5,
          "items": {
            "type": "string",
            "minLength": 1
          },
          "description": "Short evidence bullets supporting the rank"
        },
        "stats": {
          "type": "array",
          "maxItems": 4,
          "items": {
            "$ref": "#/$defs/Metric"
          }
        },
        "url": {
          "type": "string",
          "format": "uri"
        }
      }
    },
    "LeaderboardBadge": {
      "type": "object",
      "additionalProperties": false,
      "required": ["label"],
      "properties": {
        "label": {
          "type": "string",
          "minLength": 1
        },
        "icon": {
          "type": "string",
          "description": "Lucide-style icon name"
        },
        "color": {
          "$ref": "#/$defs/ColorToken"
        }
      }
    },
    "Person": {
      "type": "object",
      "additionalProperties": false,
      "required": ["id", "name", "status", "sortOrder", "agenda"],
      "properties": {
        "id": {
          "type": "string",
          "minLength": 1,
          "description": "Stable id (email, slack, or jira account id)"
        },
        "name": {
          "type": "string",
          "minLength": 1
        },
        "displayName": {
          "type": "string"
        },
        "avatarUrl": {
          "type": "string",
          "format": "uri"
        },
        "role": {
          "type": "string"
        },
        "slackUserId": {
          "type": "string",
          "pattern": "^[UW][A-Z0-9]{8,}$",
          "description": "Slack member ID (e.g. U012ABCDEF) required for working <@U…> tags when posting action items. Without it, owners stay *Full Name* and in-message @Full Name mentions stay plain text. Webhook/channel are configured in the player UI, not here."
        },
        "status": {
          "$ref": "#/$defs/PersonStatus"
        },
        "skipReason": {
          "type": "string"
        },
        "sortOrder": {
          "type": "integer"
        },
        "opener": {
          "type": "string",
          "description": "One-line focus for the day"
        },
        "agenda": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/AgendaItem"
          }
        }
      }
    },
    "AgendaItem": {
      "type": "object",
      "additionalProperties": false,
      "required": ["id", "scope", "title", "summary"],
      "properties": {
        "id": {
          "type": "string",
          "minLength": 1
        },
        "scope": {
          "type": "string",
          "minLength": 1,
          "description": "Must match a scopes[].key in the same brief"
        },
        "title": {
          "type": "string",
          "minLength": 1
        },
        "summary": {
          "type": "string",
          "minLength": 1
        },
        "url": {
          "type": "string",
          "format": "uri"
        },
        "jiraKey": {
          "type": "string"
        },
        "prUrl": {
          "type": "string",
          "format": "uri"
        },
        "status": {
          "type": "string"
        },
        "daysInStatus": {
          "type": "number",
          "minimum": 0
        },
        "labels": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "priority": {
          "$ref": "#/$defs/Priority"
        },
        "emoji": {
          "type": "string"
        },
        "highlight": {
          "type": "boolean"
        },
        "talkTrack": {
          "type": "string",
          "description": "Speaker tip; not the primary card copy"
        },
        "sortOrder": {
          "type": "integer"
        }
      }
    }
  }
}
```

# Output

Emit one complete DailyBrief JSON object that validates against the schema above.
