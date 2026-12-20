import { describe, expect, it } from "vitest";
import { is } from "./index.js";

describe("record.is", () => {
  it("accepts plain objects and rejects everything else", () => {
    expect(is({})).toBe(true);
    expect(is({ key: "value" })).toBe(true);
    expect(is(null)).toBe(false);
    expect(is([])).toBe(false);
    expect(is("text")).toBe(false);
    expect(is(42)).toBe(false);
    expect(is(undefined)).toBe(false);
  });
});
