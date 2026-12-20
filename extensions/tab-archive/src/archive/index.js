/** @import { Entry, NewEntry } from "./entry.d.ts" */

/**
 * @param {unknown} value - Candidate value to check.
 * @returns {value is Record<string, unknown>} True when `value` is a plain object record.
 */
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} value - Candidate string value.
 * @returns {string | undefined} Non-empty string or `undefined`.
 */
function readOptionalString(value) {
  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }

  return value;
}

/**
 * @param {unknown} raw - Raw stored archive entry.
 * @returns {Entry | undefined} Parsed entry, or `undefined` when malformed.
 */
function parseEntry(raw) {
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

/**
 * @param {unknown} raw - Unknown stored archive array.
 * @returns {readonly Entry[]} Valid archive entries.
 */
export function parse(raw) {
  if (!Array.isArray(raw)) {
    return [];
  }

  /** @type {Entry[]} */
  const entries = [];

  for (const item of raw) {
    const parsed = parseEntry(item);

    if (parsed !== undefined) {
      entries.push(parsed);
    }
  }

  return entries;
}

/**
 * @param {readonly Entry[]} entries - Existing archive entries.
 * @param {number} retentionLimit - Maximum number of entries to keep.
 * @returns {readonly Entry[]} Entries truncated to `retentionLimit`.
 */
export function keep(entries, retentionLimit) {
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
 *
 * @param {readonly Entry[]} entries - Existing archive entries.
 * @param {readonly NewEntry[]} incoming - Newly closed tabs to record.
 * @param {number} now - Current instant in epoch milliseconds.
 * @param {number} retentionLimit - Maximum number of entries to keep.
 * @param {() => string} createId - Generator for new entry IDs.
 * @returns {readonly Entry[]} Updated archive entries.
 */
export function record(entries, incoming, now, retentionLimit, createId) {
  if (incoming.length === 0) {
    return keep(entries, retentionLimit);
  }

  const seenUrls = new Set();
  /** @type {Entry[]} */
  const added = [];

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

  /** @type {Entry[]} */
  const combined = [...added];

  for (const existing of entries) {
    if (!seenUrls.has(existing.url)) {
      combined.push(existing);
    }
  }

  return keep(combined, retentionLimit);
}

/**
 * @param {readonly Entry[]} entries - Existing archive entries.
 * @param {string} entryId - ID of the entry to remove.
 * @returns {readonly Entry[]} Entries without the removed record.
 */
export function remove(entries, entryId) {
  /** @type {Entry[]} */
  const remaining = [];

  for (const entry of entries) {
    if (entry.id !== entryId) {
      remaining.push(entry);
    }
  }

  return remaining;
}

/**
 * Filters archive entries by space-separated case-insensitive terms matched against title and URL.
 *
 * @param {readonly Entry[]} entries - Archive entries to filter.
 * @param {string} query - Search query string.
 * @returns {readonly Entry[]} Matching entries.
 */
export function search(entries, query) {
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/u)
    .filter((term) => term.length > 0);

  if (terms.length === 0) {
    return entries;
  }

  /** @type {Entry[]} */
  const matches = [];

  for (const entry of entries) {
    const haystack = `${entry.title}\n${entry.url}`.toLowerCase();
    const isMatched = terms.every((term) => haystack.includes(term));

    if (isMatched) {
      matches.push(entry);
    }
  }

  return matches;
}
