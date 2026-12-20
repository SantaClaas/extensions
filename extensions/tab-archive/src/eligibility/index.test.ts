import { describe, expect, it } from "vitest";
import { createDefault } from "../settings/index.js";
import type { Settings } from "../settings/settings.d.ts";
import type { OpenTab } from "./evaluation.d.ts";
import { check, isWebUrl } from "./index.js";

const NOW = 1_000_000_000;
const TWELVE_HOURS = 43_200_000;

function createTab(overrides: Partial<OpenTab> = {}): OpenTab {
  return {
    id: 1,
    url: "https://example.com/article",
    title: "Example Article",
    faviconUrl: undefined,
    cookieStoreId: undefined,
    lastAccessed: NOW - TWELVE_HOURS - 1000,
    isPinned: false,
    isActive: false,
    isAudible: false,
    isIncognito: false,
    ...overrides,
  };
}

describe("eligibility.isWebUrl", () => {
  it("accepts http and https URLs and rejects internal schemes", () => {
    expect(isWebUrl("https://example.com")).toBe(true);
    expect(isWebUrl("http://localhost:8080")).toBe(true);
    expect(isWebUrl("about:config")).toBe(false);
    expect(isWebUrl("moz-extension://abc/popup.html")).toBe(false);
    expect(isWebUrl("file:///home/user/notes.md")).toBe(false);
    expect(isWebUrl("chrome://browser/content")).toBe(false);
    expect(isWebUrl("")).toBe(false);
  });
});

describe("eligibility.check", () => {
  it("protects pinned, active, audible, private, internal, protected-domain, and recent tabs", () => {
    const settings: Settings = {
      ...createDefault(),
      inactivityLimit: "12h",
      protectedDomains: ["mail.google.com"],
    };

    const tabs: readonly OpenTab[] = [
      createTab({ id: 1, isPinned: true }),
      createTab({ id: 2, isActive: true }),
      createTab({ id: 3, isAudible: true }),
      createTab({ id: 4, isIncognito: true }),
      createTab({ id: 5, url: "about:debugging" }),
      createTab({ id: 6, url: "https://mail.google.com/mail/u/0/" }),
      createTab({ id: 7, lastAccessed: NOW - TWELVE_HOURS + 1 }),
      createTab({ id: 8, lastAccessed: NOW - TWELVE_HOURS }),
      createTab({ id: 9, lastAccessed: NOW - TWELVE_HOURS - 60_000 }),
    ];

    const result = check(tabs, settings, NOW);

    expect(result.eligible.map((tab) => tab.id)).toEqual([9, 8]);
    expect(result.protectedTabs.map((item) => ({ id: item.tab.id, reason: item.reason }))).toEqual([
      { id: 1, reason: "pinned" },
      { id: 2, reason: "active" },
      { id: 3, reason: "audible" },
      { id: 4, reason: "private" },
      { id: 5, reason: "internal-page" },
      { id: 6, reason: "protected-domain" },
      { id: 7, reason: "recently-active" },
    ]);
  });

  it("marks otherwise eligible tabs as archiving-disabled when inactivityLimit is off", () => {
    const settings: Settings = {
      ...createDefault(),
      inactivityLimit: "off",
    };

    const result = check([createTab({ id: 10 })], settings, NOW);

    expect(result.eligible).toEqual([]);
    expect(result.protectedTabs).toHaveLength(1);
    expect(result.protectedTabs[0]?.reason).toBe("archiving-disabled");
  });
});
