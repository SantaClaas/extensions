import { describe, expect, it } from "vitest";
import type { Entry } from "./entry.d.ts";
import { keep, parse, record, remove, search } from "./index.js";

function createIdSequence(): () => string {
  let counter = 0;

  return () => {
    counter += 1;

    return `entry-${String(counter)}`;
  };
}

describe("archive.parse", () => {
  it("returns an empty list for non-array input and drops malformed records", () => {
    expect(parse(null)).toEqual([]);
    expect(parse("bad")).toEqual([]);
    expect(
      parse([
        { id: "1", url: "https://example.com", title: "Example", archivedAt: 1000 },
        { id: "", url: "https://invalid.example", title: "No ID", archivedAt: 1000 },
        { id: "2", url: "https://no-time.example", title: "No time", archivedAt: Number.NaN },
        "not-an-object",
      ]),
    ).toEqual([
      {
        id: "1",
        url: "https://example.com",
        title: "Example",
        faviconUrl: undefined,
        cookieStoreId: undefined,
        archivedAt: 1000,
      },
    ]);
  });
});

describe("archive.record", () => {
  it("prepends new entries, deduplicates by URL, and enforces retentionLimit", () => {
    const nextId = createIdSequence();
    const existing: readonly Entry[] = [
      {
        id: "old-1",
        url: "https://a.example",
        title: "Old A",
        faviconUrl: undefined,
        cookieStoreId: undefined,
        archivedAt: 100,
      },
      {
        id: "old-2",
        url: "https://b.example",
        title: "Old B",
        faviconUrl: undefined,
        cookieStoreId: undefined,
        archivedAt: 50,
      },
    ];

    const updated = record(
      existing,
      [
        {
          url: "https://a.example",
          title: "Fresh A",
          faviconUrl: "https://a.example/favicon.ico",
          cookieStoreId: "firefox-container-1",
        },
        {
          url: "https://c.example",
          title: "",
          faviconUrl: undefined,
          cookieStoreId: undefined,
        },
      ],
      500,
      2,
      nextId,
    );

    expect(updated).toEqual([
      {
        id: "entry-1",
        url: "https://a.example",
        title: "Fresh A",
        faviconUrl: "https://a.example/favicon.ico",
        cookieStoreId: "firefox-container-1",
        archivedAt: 500,
      },
      {
        id: "entry-2",
        url: "https://c.example",
        title: "https://c.example",
        faviconUrl: undefined,
        cookieStoreId: undefined,
        archivedAt: 500,
      },
    ]);
  });
});

describe("archive.remove, archive.keep, and archive.search", () => {
  const entries: readonly Entry[] = [
    {
      id: "1",
      url: "https://zen-browser.app/docs",
      title: "Zen Browser Docs",
      faviconUrl: undefined,
      cookieStoreId: undefined,
      archivedAt: 300,
    },
    {
      id: "2",
      url: "https://github.com/SantaClaas/claas.dev",
      title: "SantaClaas Guidelines",
      faviconUrl: undefined,
      cookieStoreId: undefined,
      archivedAt: 200,
    },
  ];

  it("removes an entry by ID", () => {
    expect(remove(entries, "1").map((entry) => entry.id)).toEqual(["2"]);
  });

  it("keeps at most retentionLimit entries", () => {
    expect(keep(entries, 1).map((entry) => entry.id)).toEqual(["1"]);
    expect(keep(entries, 0)).toEqual([]);
  });

  it("searches across title and URL with multiple case-insensitive terms", () => {
    expect(search(entries, "")).toEqual(entries);
    expect(search(entries, "zen docs").map((entry) => entry.id)).toEqual(["1"]);
    expect(search(entries, "santaclaas github").map((entry) => entry.id)).toEqual(["2"]);
    expect(search(entries, "missing")).toEqual([]);
  });
});
