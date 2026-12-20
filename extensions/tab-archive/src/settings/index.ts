import { normalize as normalizeDomain } from "../domain/index.ts";

export type InactivityLimit = "12h" | "24h" | "7d" | "30d" | "off";

export interface Settings {
  readonly inactivityLimit: InactivityLimit;
  readonly retentionLimit: number;
  readonly protectedDomains: readonly string[];
}

export const INACTIVITY_LIMITS: readonly InactivityLimit[] = ["12h", "24h", "7d", "30d", "off"];
export const DEFAULT_INACTIVITY_LIMIT: InactivityLimit = "12h";
export const MIN_RETENTION_LIMIT = 50;
export const MAX_RETENTION_LIMIT = 5000;
export const DEFAULT_RETENTION_LIMIT = 500;

const HOURS_TO_MILLISECONDS = 3_600_000;
const DAYS_TO_MILLISECONDS = 86_400_000;

const LIMIT_MILLISECONDS: Readonly<Record<Exclude<InactivityLimit, "off">, number>> = {
  "12h": 12 * HOURS_TO_MILLISECONDS,
  "24h": 24 * HOURS_TO_MILLISECONDS,
  "7d": 7 * DAYS_TO_MILLISECONDS,
  "30d": 30 * DAYS_TO_MILLISECONDS,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInactivityLimit(value: unknown): value is InactivityLimit {
  return value === "12h" || value === "24h" || value === "7d" || value === "30d" || value === "off";
}

function parseRetentionLimit(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return DEFAULT_RETENTION_LIMIT;
  }

  const rounded = Math.trunc(raw);

  if (rounded < MIN_RETENTION_LIMIT) {
    return MIN_RETENTION_LIMIT;
  }

  return rounded > MAX_RETENTION_LIMIT ? MAX_RETENTION_LIMIT : rounded;
}

function parseProtectedDomains(raw: unknown): readonly string[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const seen = new Set<string>();
  const result: string[] = [];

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

export function createDefault(): Settings {
  return {
    inactivityLimit: DEFAULT_INACTIVITY_LIMIT,
    retentionLimit: DEFAULT_RETENTION_LIMIT,
    protectedDomains: [],
  };
}

export function getMilliseconds(limit: InactivityLimit): number | undefined {
  if (limit === "off") {
    return undefined;
  }

  return LIMIT_MILLISECONDS[limit];
}

export function parse(raw: unknown): Settings {
  if (!isRecord(raw)) {
    return createDefault();
  }

  const rawLimit = raw["inactivityLimit"];
  const inactivityLimit = isInactivityLimit(rawLimit) ? rawLimit : DEFAULT_INACTIVITY_LIMIT;
  const retentionLimit = parseRetentionLimit(raw["retentionLimit"]);
  const protectedDomains = parseProtectedDomains(raw["protectedDomains"]);

  return { inactivityLimit, retentionLimit, protectedDomains };
}

export function addProtectedDomain(settings: Settings, rawDomain: string): Settings {
  const normalized = normalizeDomain(rawDomain);

  if (normalized === undefined || settings.protectedDomains.includes(normalized)) {
    return settings;
  }

  return {
    ...settings,
    protectedDomains: [...settings.protectedDomains, normalized],
  };
}

export function removeProtectedDomain(settings: Settings, domain: string): Settings {
  const remaining: string[] = [];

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
