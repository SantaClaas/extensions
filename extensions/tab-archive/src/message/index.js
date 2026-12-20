/** @import { Request } from "./protocol.d.ts" */
import { is as isRecord } from "../record/index.js";
import { parse as parseSettings, readRetentionLimit } from "../settings/index.js";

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
 * Settings the user just chose are refused rather than repaired when the retention limit is out of
 * range, since repairing it could silently drop archive entries.
 *
 * @param {unknown} raw - Raw settings sent with an `update-settings` request.
 * @returns {Request | undefined} Validated request, or `undefined` when malformed.
 */
function parseUpdateSettings(raw) {
  if (!isRecord(raw)) {
    return undefined;
  }

  const retentionLimit = readRetentionLimit(raw["retentionLimit"]);

  if (retentionLimit === undefined) {
    return undefined;
  }

  return { action: "update-settings", settings: { ...parseSettings(raw), retentionLimit } };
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
    return parseUpdateSettings(raw["settings"]);
  }

  return undefined;
}
