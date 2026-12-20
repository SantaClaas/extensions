/** @import { Entry } from "../archive/entry.d.ts" */
/** @import { Settings } from "../settings/settings.d.ts" */
import { parse as parseArchive } from "../archive/index.js";
import { parse as parseSettings } from "../settings/index.js";

const SETTINGS_KEY = "settings";
const ARCHIVE_KEY = "archive";

/**
 * @returns {Promise<Settings>} Stored extension settings, repaired if needed.
 */
export async function readSettings() {
  const stored = await browser.storage.local.get(SETTINGS_KEY);

  return parseSettings(stored[SETTINGS_KEY]);
}

/**
 * @param {Settings} settings - Settings to persist.
 * @returns {Promise<void>} Resolves once saved.
 */
export async function writeSettings(settings) {
  await browser.storage.local.set({ [SETTINGS_KEY]: settings });
}

/**
 * @returns {Promise<readonly Entry[]>} Stored archive entries.
 */
export async function readEntries() {
  const stored = await browser.storage.local.get(ARCHIVE_KEY);

  return parseArchive(stored[ARCHIVE_KEY]);
}

/**
 * @param {readonly Entry[]} entries - Archive entries to persist.
 * @returns {Promise<void>} Resolves once saved.
 */
export async function writeEntries(entries) {
  await browser.storage.local.set({ [ARCHIVE_KEY]: entries });
}
