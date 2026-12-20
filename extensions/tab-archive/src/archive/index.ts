export interface Entry {
  readonly id: string;
  readonly url: string;
  readonly title: string;
  readonly faviconUrl: string | undefined;
  readonly cookieStoreId: string | undefined;
  readonly archivedAt: number;
}

export interface NewEntry {
  readonly url: string;
  readonly title: string;
  readonly faviconUrl: string | undefined;
  readonly cookieStoreId: string | undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }

  return value;
}

function parseEntry(raw: unknown): Entry | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }

  const id = raw["id"];
  const url = raw["url"];
  const title = raw["title"];
  const archivedAt = raw["archivedAt"];

  if (
    typeof id !== "string" ||
    id.length === 0 ||
    typeof url !== "string" ||
    url.length === 0 ||
    typeof title !== "string" ||
    typeof archivedAt !== "number" ||
    !Number.isFinite(archivedAt)
  ) {
    return undefined;
  }

  return {
    id,
    url,
    title: title.length > 0 ? title : url,
    faviconUrl: readOptionalString(raw["faviconUrl"]),
    cookieStoreId: readOptionalString(raw["cookieStoreId"]),
    archivedAt,
  };
}

export function parse(raw: unknown): readonly Entry[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const entries: Entry[] = [];

  for (const item of raw) {
    const parsed = parseEntry(item);

    if (parsed !== undefined) {
      entries.push(parsed);
    }
  }

  return entries;
}

export function keep(entries: readonly Entry[], retentionLimit: number): readonly Entry[] {
  if (retentionLimit <= 0) {
    return [];
  }

  if (entries.length <= retentionLimit) {
    return entries;
  }

  return entries.slice(0, retentionLimit);
}

/**
 * Prepends newly archived tabs to the archive, replacing any older entry with the same URL so
 * re-archiving refreshes its timestamp without creating duplicates, then applies `retentionLimit`.
 */
export function record(
  entries: readonly Entry[],
  incoming: readonly NewEntry[],
  now: number,
  retentionLimit: number,
  createId: () => string,
): readonly Entry[] {
  if (incoming.length === 0) {
    return keep(entries, retentionLimit);
  }

  const seenUrls = new Set<string>();
  const added: Entry[] = [];

  for (const candidate of incoming) {
    if (candidate.url.length === 0 || seenUrls.has(candidate.url)) {
      continue;
    }

    seenUrls.add(candidate.url);
    added.push({
      id: createId(),
      url: candidate.url,
      title: candidate.title.length > 0 ? candidate.title : candidate.url,
      faviconUrl: candidate.faviconUrl,
      cookieStoreId: candidate.cookieStoreId,
      archivedAt: now,
    });
  }

  const combined: Entry[] = [...added];

  for (const existing of entries) {
    if (!seenUrls.has(existing.url)) {
      combined.push(existing);
    }
  }

  return keep(combined, retentionLimit);
}

export function remove(entries: readonly Entry[], entryId: string): readonly Entry[] {
  const remaining: Entry[] = [];

  for (const entry of entries) {
    if (entry.id !== entryId) {
      remaining.push(entry);
    }
  }

  return remaining;
}

/**
 * Filters archive entries by space-separated case-insensitive terms matched against title and URL.
 */
export function search(entries: readonly Entry[], query: string): readonly Entry[] {
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/u)
    .filter((term) => term.length > 0);

  if (terms.length === 0) {
    return entries;
  }

  const matches: Entry[] = [];

  for (const entry of entries) {
    const haystack = `${entry.title}\n${entry.url}`.toLowerCase();
    const isMatched = terms.every((term) => haystack.includes(term));

    if (isMatched) {
      matches.push(entry);
    }
  }

  return matches;
}
