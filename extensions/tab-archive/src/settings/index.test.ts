import { describe, expect, it } from "vitest";
import {
  DEFAULT_INACTIVITY_LIMIT,
  DEFAULT_RETENTION_LIMIT,
  INACTIVITY_LIMITS,
  MAX_RETENTION_LIMIT,
  MIN_RETENTION_LIMIT,
  addProtectedDomain,
  createDefault,
  getMilliseconds,
  isInactivityLimit,
  parse,
  readRetentionLimit,
  removeProtectedDomain,
} from "./index.js";

describe("settings.getMilliseconds", () => {
  it("converts presets to milliseconds and off to undefined", () => {
    expect(getMilliseconds("12h")).toBe(43_200_000);
    expect(getMilliseconds("24h")).toBe(86_400_000);
    expect(getMilliseconds("7d")).toBe(604_800_000);
    expect(getMilliseconds("30d")).toBe(2_592_000_000);
    expect(getMilliseconds("off")).toBeUndefined();
  });
});

describe("settings.parse", () => {
  it("returns defaults for non-object input", () => {
    expect(parse(null)).toEqual(createDefault());
    expect(parse(false)).toEqual(createDefault());
    expect(parse("invalid")).toEqual(createDefault());
    expect(parse([])).toEqual(createDefault());
    expect(parse({})).toEqual(createDefault());
  });

  it("parses valid settings", () => {
    expect(
      parse({
        inactivityLimit: "7d",
        retentionLimit: 1000,
        protectedDomains: ["https://GitHub.com/repo", "mail.google.com"],
      }),
    ).toEqual({
      inactivityLimit: "7d",
      retentionLimit: 1000,
      protectedDomains: ["github.com", "mail.google.com"],
    });
  });

  it("repairs invalid limits and deduplicates protected domains", () => {
    expect(
      parse({
        inactivityLimit: "99h",
        retentionLimit: 10,
        protectedDomains: ["github.com", "GITHUB.COM", 42, "not a domain"],
      }),
    ).toEqual({
      inactivityLimit: DEFAULT_INACTIVITY_LIMIT,
      retentionLimit: MIN_RETENTION_LIMIT,
      protectedDomains: ["github.com"],
    });

    expect(parse({ retentionLimit: 999_999 }).retentionLimit).toBe(MAX_RETENTION_LIMIT);
    expect(parse({ retentionLimit: Number.NaN }).retentionLimit).toBe(DEFAULT_RETENTION_LIMIT);
  });
});

describe("settings protected domain mutations", () => {
  it("adds normalized domains without duplicates and removes them cleanly", () => {
    const initial = createDefault();
    const added = addProtectedDomain(initial, "https://Docs.GitHub.com/");
    const duplicated = addProtectedDomain(added, "docs.github.com");
    const ignored = addProtectedDomain(duplicated, "   ");

    expect(ignored.protectedDomains).toEqual(["docs.github.com"]);
    expect(removeProtectedDomain(ignored, "docs.github.com").protectedDomains).toEqual([]);
  });
});

describe("settings.readRetentionLimit", () => {
  it("accepts integers in range and refuses everything else without repairing it", () => {
    expect(readRetentionLimit(MIN_RETENTION_LIMIT)).toBe(MIN_RETENTION_LIMIT);
    expect(readRetentionLimit(1000)).toBe(1000);
    expect(readRetentionLimit(MAX_RETENTION_LIMIT)).toBe(MAX_RETENTION_LIMIT);

    for (const raw of [
      Number.NaN,
      0,
      MIN_RETENTION_LIMIT - 1,
      MAX_RETENTION_LIMIT + 1,
      99.5,
      "500",
      null,
    ]) {
      expect(readRetentionLimit(raw)).toBeUndefined();
    }
  });
});

describe("settings.isInactivityLimit", () => {
  it("accepts every preset and refuses other values", () => {
    for (const limit of INACTIVITY_LIMITS) {
      expect(isInactivityLimit(limit)).toBe(true);
    }

    expect(isInactivityLimit("99h")).toBe(false);
    expect(isInactivityLimit(null)).toBe(false);
  });
});
