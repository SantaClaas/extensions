import type { Entry } from "../archive/index.ts";
import type { Evaluation } from "../eligibility/index.ts";
import { parse as parseSettings, type Settings } from "../settings/index.ts";

export interface PopupState {
  readonly settings: Settings;
  readonly entries: readonly Entry[];
  readonly evaluation: Evaluation;
  readonly now: number;
}

export type Request =
  | { readonly action: "get-state" }
  | { readonly action: "sweep-now" }
  | { readonly action: "restore-entry"; readonly entryId: string }
  | { readonly action: "remove-entry"; readonly entryId: string }
  | { readonly action: "clear-archive" }
  | { readonly action: "update-settings"; readonly settings: Settings }
  | { readonly action: "add-protected-domain"; readonly domain: string }
  | { readonly action: "remove-protected-domain"; readonly domain: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readNonEmptyString(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];

  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }

  return value;
}

/**
 * Validates an incoming message from the popup before the background script acts on it.
 */
export function parseRequest(raw: unknown): Request | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }

  const action = raw["action"];

  if (action === "get-state" || action === "sweep-now" || action === "clear-archive") {
    return { action };
  }

  if (action === "restore-entry" || action === "remove-entry") {
    const entryId = readNonEmptyString(raw, "entryId");

    return entryId === undefined ? undefined : { action, entryId };
  }

  if (action === "add-protected-domain" || action === "remove-protected-domain") {
    const domain = readNonEmptyString(raw, "domain");

    return domain === undefined ? undefined : { action, domain };
  }

  if (action === "update-settings") {
    return { action, settings: parseSettings(raw["settings"]) };
  }

  return undefined;
}
