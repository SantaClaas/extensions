import { describe, expect, it } from "vitest";
import { formatElapsed } from "./index.ts";

describe("duration.formatElapsed", () => {
  const now = 1_000_000_000;

  it("formats seconds, minutes, hours, and days", () => {
    expect(formatElapsed(now + 5000, now)).toBe("just now");
    expect(formatElapsed(now - 30_000, now)).toBe("just now");
    expect(formatElapsed(now - 5 * 60_000, now)).toBe("5 min ago");
    expect(formatElapsed(now - 3 * 3_600_000, now)).toBe("3 h ago");
    expect(formatElapsed(now - 2 * 86_400_000, now)).toBe("2 d ago");
  });
});
