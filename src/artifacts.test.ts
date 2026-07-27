// @vitest-environment node
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";

const canonicalSchemaUrl = new URL("../schema/daily-brief.schema.json", import.meta.url);
const publicSchemaUrl = new URL("../public/schema/daily-brief.schema.json", import.meta.url);
const demoUrl = new URL("../public/demo/daily-brief.example.json", import.meta.url);
const leaderboardDemoUrl = new URL(
  "../public/demo/daily-brief.leaderboard.example.json",
  import.meta.url,
);

const prohibitedTerms = [
  ["dri", "ft"].join(""),
  ["get", "dri", "ft"].join(""),
  ["open", "lane"].join(""),
  ["app", "lied"].join(""),
  ["case", "y's"].join(""),
  ["ago", "da"].join(""),
  ["by", "oc"].join(""),
  ["kar", "penter"].join(""),
  ["ai", " companion"].join(""),
  ["raz", " ben simon"].join(""),
  ["alon", " lekhtman"].join(""),
  ["omer", " chen"].join(""),
  ["shmuel", " yaakobi"].join(""),
  ["tom", " weiss"].join(""),
  // Identifiers/use-cases specific to the leaderboard vendor fixture.
  ["sini", "ver"].join(""),
  ["ated", "gi"].join(""),
  ["mo", "yal"].join(""),
  ["shra", "ga"].join(""),
  ["reca", "ptcha"].join(""),
  ["tabo", "ola"].join(""),
];

describe("published Daily Brief artifacts", () => {
  it("publishes the exact canonical schema bytes", async () => {
    const [canonical, published] = await Promise.all([
      readFile(canonicalSchemaUrl),
      readFile(publicSchemaUrl),
    ]);

    expect(published.equals(canonical)).toBe(true);
  });

  it("targets schema v2 with a neutral $id", async () => {
    const schemaText = await readFile(canonicalSchemaUrl, "utf8");
    const schema = JSON.parse(schemaText);
    expect(schema.$id).toBe("https://example.com/schemas/daily-brief/v2.json");
    expect(schema.properties.schemaVersion.const).toBe(2);
    expect(schemaText.toLowerCase()).not.toContain(prohibitedTerms[0]);
  });

  it("keeps every bundled example valid and fully synthetic", async () => {
    const [schemaText, demoText, leaderboardText] = await Promise.all([
      readFile(canonicalSchemaUrl, "utf8"),
      readFile(demoUrl, "utf8"),
      readFile(leaderboardDemoUrl, "utf8"),
    ]);
    const schema = JSON.parse(schemaText);
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    const validate = ajv.compile(schema);

    for (const [label, text] of [
      ["example", demoText],
      ["leaderboard", leaderboardText],
    ] as const) {
      const data = JSON.parse(text);
      expect(validate(data), `${label} demo should validate`).toBe(true);
      expect(data.schemaVersion, `${label} demo should be v2`).toBe(2);
      for (const term of prohibitedTerms) {
        expect(text.toLowerCase(), `${label} demo contains "${term}"`).not.toContain(term);
      }
    }
  });
});
