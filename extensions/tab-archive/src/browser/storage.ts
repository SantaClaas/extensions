import { parse as parseArchive, type Entry } from "../archive/index.ts";
import { parse as parseSettings, type Settings } from "../settings/index.ts";

const SETTINGS_KEY = "settings";
const ARCHIVE_KEY = "archive";

export async function readSettings(): Promise<Settings> {
  const stored = await browser.storage.local.get(SETTINGS_KEY);

  return parseSettings(stored[SETTINGS_KEY]);
}

export async function writeSettings(settings: Settings): Promise<void> {
  await browser.storage.local.set({ [SETTINGS_KEY]: settings });
}

export async function readEntries(): Promise<readonly Entry[]> {
  const stored = await browser.storage.local.get(ARCHIVE_KEY);

  return parseArchive(stored[ARCHIVE_KEY]);
}

export async function writeEntries(entries: readonly Entry[]): Promise<void> {
  await browser.storage.local.set({ [ARCHIVE_KEY]: entries });
}
