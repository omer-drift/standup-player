# Neutral Demo, Schema Download, and Reset Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Anonymize all bundled content, expose the exact active schema for download, and reset the app to an unpersisted empty state when the standup ends.

**Architecture:** Keep `schema/daily-brief.schema.json` canonical and synchronize it into Vite's public assets before serving or building. Route end-of-standup through `PeopleWalker` → `Ritual` → `App`, where persistence and in-memory state are cleared.

**Tech Stack:** React 19, TypeScript, Vite, Ajv, Vitest, Testing Library.

## Global Constraints

- The downloadable schema must be byte-for-byte identical to the schema imported by Ajv.
- No prior organization, customer, person, or project identifiers may remain.
- The demo must continue validating against schema version 1 and exercise all presentation features.
- Ending a standup must clear local storage and display the initial load screen immediately.

---

### Task 1: Regression tests and schema publishing

**Files:**
- Modify: `package.json`
- Create: `src/app.test.tsx`
- Create: `src/artifacts.test.ts`
- Create: `public/schema/daily-brief.schema.json`

**Interfaces:**
- Consumes: canonical schema and bundled example JSON.
- Produces: `pnpm test` regression suite and synchronized public schema.

- [ ] Add Vitest, jsdom, and Testing Library.
- [ ] Write tests asserting byte-identical schema files, a valid/anonymized example, and end-to-empty behavior.
- [ ] Run tests and verify failures identify missing schema publication and missing reset behavior.
- [ ] Add a `sync:schema` script and invoke it before `dev`, `test`, and `build`.
- [ ] Run artifact tests and verify they pass.

### Task 2: Fully neutral bundled data

**Files:**
- Modify: `schema/daily-brief.schema.json`
- Modify: `public/demo/daily-brief.example.json`

**Interfaces:**
- Produces: schema v1 and a full-feature synthetic example.

- [ ] Replace the schema `$id` with `https://example.com/schemas/daily-brief/v1.json`.
- [ ] Replace every organization, customer, person, project, issue, repository, and URL reference with generic synthetic content.
- [ ] Run artifact tests and verify the example validates and prohibited-term scan passes.

### Task 3: Schema download controls

**Files:**
- Modify: `src/components/LoadScreen.tsx`
- Modify: `src/components/LoadDialog.tsx`

**Interfaces:**
- Consumes: `/schema/daily-brief.schema.json`.
- Produces: browser downloads named `daily-brief.schema.json`.

- [ ] Add a `download` anchor to the empty screen.
- [ ] Add the same download anchor to the load dialog.
- [ ] Verify both resolve against `import.meta.env.BASE_URL`.

### Task 4: End-to-empty behavior

**Files:**
- Modify: `src/components/PeopleWalker.tsx`
- Modify: `src/components/Ritual.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- `PeopleWalker.onEnd: () => void`
- `Ritual.onEnd: () => void`

- [ ] Replace the completion overlay with an `onEnd` callback.
- [ ] Forward `onEnd` through `Ritual`.
- [ ] In `App`, clear storage and all active-brief state.
- [ ] Run the component test and verify it passes.

### Task 5: Final verification

**Files:**
- Modify: `README.md`

- [ ] Document schema download and end behavior.
- [ ] Run `pnpm test`.
- [ ] Run `pnpm build`.
- [ ] Run the repository-wide prohibited-term scan excluding dependencies, generated output, and historical design records.
- [ ] Review the final diff for unintended content.
