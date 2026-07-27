import Ajv2020 from "ajv/dist/2020";
import type { ErrorObject } from "ajv";
import addFormats from "ajv-formats";
import schema from "../../schema/daily-brief.schema.json";
import type { DailyBrief } from "../types";

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);

const validateFn = ajv.compile(schema);

export const SCHEMA_VERSION = 2;

export interface ValidationIssue {
  path: string;
  message: string;
}

/** Plain-text dump of every issue, suitable for clipboard paste. */
export function formatIssuesForClipboard(issues: ValidationIssue[]): string {
  return issues.map((issue) => `${issue.path} — ${issue.message}`).join("\n");
}

export type ParseResult =
  | { ok: true; brief: DailyBrief }
  | { ok: false; issues: ValidationIssue[] };

function formatError(err: ErrorObject): ValidationIssue {
  const path = err.instancePath === "" ? "(root)" : err.instancePath;
  let message = err.message ?? "is invalid";
  // Surface the offending key/allowed values for the most common cases.
  if (err.keyword === "additionalProperties" && err.params.additionalProperty) {
    message = `unexpected property "${err.params.additionalProperty}"`;
  } else if (err.keyword === "enum" && Array.isArray(err.params.allowedValues)) {
    message = `${message}: ${err.params.allowedValues.join(", ")}`;
  } else if (err.keyword === "required" && err.params.missingProperty) {
    message = `missing required property "${err.params.missingProperty}"`;
  } else if (err.keyword === "const" && "allowedValue" in err.params) {
    message = `${message}: ${JSON.stringify(err.params.allowedValue)}`;
  }
  return { path, message };
}

export function validateBrief(data: unknown): ParseResult {
  const valid = validateFn(data);
  if (valid) {
    return { ok: true, brief: data as unknown as DailyBrief };
  }
  const issues = (validateFn.errors ?? []).map(formatError);
  if (issues.length === 0) {
    issues.push({ path: "(root)", message: "Unknown validation error" });
  }
  return { ok: false, issues };
}

export function parseBriefText(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, issues: [{ path: "(json)", message: `Invalid JSON — ${msg}` }] };
  }
  return validateBrief(data);
}
