/** @import { InactivityLimit, Settings } from "./settings.d.ts" */
import { normalize as normalizeDomain } from "../domain/index.js";

/** @type {readonly InactivityLimit[]} */
export const INACTIVITY_LIMITS = ["12h", "24h", "7d", "30d", "off"];

/** @type {InactivityLimit} */
export const DEFAULT_INACTIVITY_LIMIT = "12h";

export const MIN_RETENTION_LIMIT = 50;
export const MAX_RETENTION_LIMIT = 5000;
export const DEFAULT_RETENTION_LIMIT = 500;

const HOURS_TO_MILLISECONDS = 3_600_000;
const DAYS_TO_MILLISECONDS = 86_400_000;

/** @type {Readonly<Record<Exclude<InactivityLimit, "off">, number>>} */
const LIMIT_MILLISECONDS = {
  "12h": 12 * HOURS_TO_MILLISECONDS,
  "24h": 24 * HOURS_TO_MILLISECONDS,
  "7d": 7 * DAYS_TO_MILLISECONDS,
  "30d": 30 * DAYS_TO_MILLISECONDS,
};

/**
 * @param {unknown} value - Candidate value to check.
 * @returns {value is Record<string, unknown>} True when `value` is a plain object record.
 */
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} value - Candidate value to check.
 * @returns {value is InactivityLimit} True when `value` is a valid inactivity limit preset.
 */
function isInactivityLimit(value) {
  return value === "12h" || value === "24h" || value === "7d" || value === "30d" || value === "off";
}

/**
 * @param {unknown} raw - Raw retention limit from storage.
 * @returns {number} Clamped integer retention limit.
 */
function parseRetentionLimit(raw) {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return DEFAULT_RETENTION_LIMIT;
  }

  const rounded = Math.trunc(raw);

  if (rounded < MIN_RETENTION_LIMIT) {
    return MIN_RETENTION_LIMIT;
  }

  return rounded > MAX_RETENTION_LIMIT ? MAX_RETENTION_LIMIT : rounded;
}

/**
 * @param {unknown} raw - Raw protected domains list from storage.
 * @returns {readonly string[]} Deduplicated normalized protected domains.
 */
function parseProtectedDomains(raw) {
  if (!Array.isArray(raw)) {
    return [];
  }

  const seen = new Set();
  /** @type {string[]} */
  const result = [];

  for (const item of raw) {
    if (typeof item !== "string") {
      continue;
    }

    const normalized = normalizeDomain(item);

    if (normalized === undefined || seen.has(normalized)) {
      continue;
    }

    seen.add(normalized);
    result.push(normalized);
  }

  return result;
}

/**
 * @returns {Settings} Default extension settings.
 */
export function createDefault() {
  return {
    inactivityLimit: DEFAULT_INACTIVITY_LIMIT,
    retentionLimit: DEFAULT_RETENTION_LIMIT,
    protectedDomains: [],
  };
}

/**
 * @param {InactivityLimit} limit - Configured inactivity limit preset.
 * @returns {number | undefined} Duration in milliseconds, or `undefined` when off.
 */
export function getMilliseconds(limit) {
  if (limit === "off") {
    return undefined;
  }

  return LIMIT_MILLISECONDS[limit];
}

/**
 * @param {unknown} raw - Unknown stored settings value.
 * @returns {Settings} Validated and repaired settings.
 */
export function parse(raw) {
  if (!isRecord(raw)) {
    return createDefault();
  }

  const rawLimit = raw["inactivityLimit"];
  const inactivityLimit = isInactivityLimit(rawLimit) ? rawLimit : DEFAULT_INACTIVITY_LIMIT;
  const retentionLimit = parseRetentionLimit(raw["retentionLimit"]);
  const protectedDomains = parseProtectedDomains(raw["protectedDomains"]);

  return { inactivityLimit, retentionLimit, protectedDomains };
}

/**
 * @param {Settings} settings - Current settings.
 * @param {string} rawDomain - Domain or URL to add.
 * @returns {Settings} Updated settings including the normalized domain when valid.
 */
export function addProtectedDomain(settings, rawDomain) {
  const normalized = normalizeDomain(rawDomain);

  if (normalized === undefined || settings.protectedDomains.includes(normalized)) {
    return settings;
  }

  return {
    ...settings,
    protectedDomains: [...settings.protectedDomains, normalized],
  };
}

/**
 * @param {Settings} settings - Current settings.
 * @param {string} domain - Normalized domain to remove.
 * @returns {Settings} Updated settings without `domain`.
 */
export function removeProtectedDomain(settings, domain) {
  /** @type {string[]} */
  const remaining = [];

  for (const existing of settings.protectedDomains) {
    if (existing !== domain) {
      remaining.push(existing);
    }
  }

  return {
    ...settings,
    protectedDomains: remaining,
  };
}
