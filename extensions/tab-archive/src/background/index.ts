import {
  keep as keepArchive,
  record as recordArchive,
  remove as removeArchiveEntry,
  type NewEntry,
} from "../archive/index.ts";
import { readNow } from "../browser/clock.ts";
import { readEntries, readSettings, writeEntries, writeSettings } from "../browser/storage.ts";
import { closeByIds, listOpen, openEntry } from "../browser/tab.ts";
import { check as checkEligibility, type OpenTab } from "../eligibility/index.ts";
import { parseRequest, type PopupState, type Request } from "../message/index.ts";
import { addProtectedDomain, removeProtectedDomain, type Settings } from "../settings/index.ts";

const SWEEP_ALARM_NAME = "tab-archive-sweep";
const SWEEP_PERIOD_MINUTES = 15;
const STARTUP_DELAY_MINUTES = 1;

function createEntryId(): string {
  return crypto.randomUUID();
}

function buildNewEntries(tabs: readonly OpenTab[]): readonly NewEntry[] {
  const entries: NewEntry[] = [];

  for (const tab of tabs) {
    entries.push({
      url: tab.url,
      title: tab.title,
      faviconUrl: tab.faviconUrl,
      cookieStoreId: tab.cookieStoreId,
    });
  }

  return entries;
}

function collectIds(tabs: readonly OpenTab[]): readonly number[] {
  const ids: number[] = [];

  for (const tab of tabs) {
    ids.push(tab.id);
  }

  return ids;
}

async function buildState(now: number): Promise<PopupState> {
  const [settings, entries, openTabs] = await Promise.all([
    readSettings(),
    readEntries(),
    listOpen(now),
  ]);
  const evaluation = checkEligibility(openTabs, settings, now);

  return { settings, entries, evaluation, now };
}

async function runSweep(now: number): Promise<void> {
  const [settings, entries, openTabs] = await Promise.all([
    readSettings(),
    readEntries(),
    listOpen(now),
  ]);
  const { eligible } = checkEligibility(openTabs, settings, now);

  if (eligible.length === 0) {
    return;
  }

  // Record entries before closing tabs so a failed close never loses tab metadata.
  const updatedEntries = recordArchive(
    entries,
    buildNewEntries(eligible),
    now,
    settings.retentionLimit,
    createEntryId,
  );

  await writeEntries(updatedEntries);
  await closeByIds(collectIds(eligible));
}

async function saveSettings(next: Settings): Promise<void> {
  const entries = await readEntries();
  const retained = keepArchive(entries, next.retentionLimit);

  await Promise.all([writeSettings(next), writeEntries(retained)]);
}

async function handleRequest(request: Request, now: number): Promise<PopupState> {
  if (request.action === "get-state") {
    return buildState(now);
  }

  if (request.action === "sweep-now") {
    await runSweep(now);

    return buildState(now);
  }

  if (request.action === "clear-archive") {
    await writeEntries([]);

    return buildState(now);
  }

  if (request.action === "remove-entry") {
    const entries = await readEntries();

    await writeEntries(removeArchiveEntry(entries, request.entryId));

    return buildState(now);
  }

  if (request.action === "restore-entry") {
    const entries = await readEntries();
    const target = entries.find((entry) => entry.id === request.entryId);

    if (target !== undefined) {
      await openEntry(target);
      await writeEntries(removeArchiveEntry(entries, target.id));
    }

    return buildState(now);
  }

  if (request.action === "update-settings") {
    await saveSettings(request.settings);

    return buildState(now);
  }

  if (request.action === "add-protected-domain") {
    const current = await readSettings();

    await saveSettings(addProtectedDomain(current, request.domain));

    return buildState(now);
  }

  const current = await readSettings();

  await saveSettings(removeProtectedDomain(current, request.domain));

  return buildState(now);
}

async function scheduleSweepAlarm(): Promise<void> {
  await browser.alarms.create(SWEEP_ALARM_NAME, {
    delayInMinutes: STARTUP_DELAY_MINUTES,
    periodInMinutes: SWEEP_PERIOD_MINUTES,
  });
}

browser.runtime.onInstalled.addListener(() => {
  void scheduleSweepAlarm();
});

browser.runtime.onStartup.addListener(() => {
  void scheduleSweepAlarm();
});

browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== SWEEP_ALARM_NAME) {
    return;
  }

  void runSweep(readNow());
});

browser.runtime.onMessage.addListener((raw: unknown) => {
  const request = parseRequest(raw);

  if (request === undefined) {
    return false;
  }

  return handleRequest(request, readNow());
});
