import { describe, expect, it } from "vitest";
import { createDefault } from "../settings/index.js";
import { parseRequest } from "./index.js";

describe("message.parseRequest", () => {
  it("parses valid popup requests", () => {
    expect(parseRequest({ action: "get-state" })).toEqual({ action: "get-state" });
    expect(parseRequest({ action: "sweep-now" })).toEqual({ action: "sweep-now" });
    expect(parseRequest({ action: "clear-archive" })).toEqual({ action: "clear-archive" });
    expect(parseRequest({ action: "restore-entry", entryId: "abc" })).toEqual({
      action: "restore-entry",
      entryId: "abc",
    });
    expect(parseRequest({ action: "remove-entry", entryId: "abc" })).toEqual({
      action: "remove-entry",
      entryId: "abc",
    });
    expect(parseRequest({ action: "add-protected-domain", domain: "github.com" })).toEqual({
      action: "add-protected-domain",
      domain: "github.com",
    });
    expect(parseRequest({ action: "remove-protected-domain", domain: "github.com" })).toEqual({
      action: "remove-protected-domain",
      domain: "github.com",
    });
    expect(
      parseRequest({
        action: "update-settings",
        settings: { inactivityLimit: "24h", retentionLimit: 100 },
      }),
    ).toEqual({
      action: "update-settings",
      settings: { ...createDefault(), inactivityLimit: "24h", retentionLimit: 100 },
    });
  });

  it("rejects malformed requests", () => {
    expect(parseRequest(null)).toBeUndefined();
    expect(parseRequest({ action: "unknown" })).toBeUndefined();
    expect(parseRequest({ action: "restore-entry", entryId: "" })).toBeUndefined();
    expect(parseRequest({ action: "add-protected-domain" })).toBeUndefined();
  });

  it("refuses settings whose retention limit is missing or out of range instead of repairing it", () => {
    for (const retentionLimit of [undefined, 0, 10, 49, 5001, 120.5, Number.NaN, "500"]) {
      expect(
        parseRequest({ action: "update-settings", settings: { retentionLimit } }),
      ).toBeUndefined();
    }

    expect(parseRequest({ action: "update-settings", settings: null })).toBeUndefined();
  });
});
