# Neutral Demo, Schema Download, and Reset Design

## Goal

Remove organization-specific material from the repository, provide the exact runtime schema as a downloadable LLM context file, and return to a clean empty state when a standup ends.

## Data and privacy

- The schema identifier uses a neutral `example.com` URI.
- The bundled demo contains only clearly synthetic people (`Person One`, etc.), generic organizations, generic work, `TASK-*` issue keys, and `example.com` URLs.
- The demo remains feature-rich: metrics, highlights, links, labels, talk tracks, active/skipped/OOO people, and all scope types remain represented.
- A repository-wide case-insensitive scan verifies that prior organization, customer, person, and project terms are absent outside generated/dependency directories.

## Schema download

`schema/daily-brief.schema.json` remains the canonical validation schema. A byte-for-byte copy is published at `public/schema/daily-brief.schema.json`, and UI links download that file as `daily-brief.schema.json`.

The copy is synchronized before development and production builds, and an automated test compares both files as raw bytes. This prevents the LLM context download from diverging from the schema Ajv actually imports.

Download controls appear on both the empty load screen and the load dialog.

## End behavior

`PeopleWalker` calls an `onEnd` callback when the user selects **End standup**. `App` handles it by:

1. clearing the persisted brief from `localStorage`;
2. clearing the in-memory brief;
3. resetting phase and transient dialog/error state.

The completion overlay is removed. The initial load screen appears immediately, and refreshing remains empty.

## Verification

- Component test: ending from the walker returns to the load screen and clears stored data.
- Artifact test: public and canonical schemas are byte-identical.
- Content test: bundled demo validates and contains none of the prohibited terms.
- Production build must complete with zero TypeScript errors.
