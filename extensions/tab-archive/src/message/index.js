/** @import { Request } from "./protocol.d.ts" */
import { parse as parseSettings } from "../settings/index.js";

/**
 * @param {unknown} value - Candidate value to check.
 * @returns {value is Record<string, unknown>} True when `value` is a plain object record.
 */
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param {Record<string, unknown>} record - Parsed message object.
 * @param {string} key - Property name to read.
 * @returns {string | undefined} Non-empty string value, or `undefined`.
 */
function readNonEmptyString(record, key) {
  const value = record[key];

  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }

  return value;
}

/**
 * Validates an incoming message from the popup before the background script acts on it.
 *
 * @param {unknown} raw - Raw message payload received by the background script.
 * @returns {Request | undefined} Validated request, or `undefined` when malformed.
 */
export function parseRequest(raw) {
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
