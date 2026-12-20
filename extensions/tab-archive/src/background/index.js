/** @import { NewEntry } from "../archive/entry.d.ts" */
/** @import { OpenTab } from "../eligibility/evaluation.d.ts" */
/** @import { PopupState, Request } from "../message/protocol.d.ts" */
/** @import { Settings } from "../settings/settings.d.ts" */
import {
  keep as keepArchive,
  record as recordArchive,
  remove as removeArchiveEntry,
} from "../archive/index.js";
import { readNow } from "../browser/clock.js";
import { readEntries, readSettings, writeEntries, writeSettings } from "../browser/storage.js";
import { closeByIds, listOpen, openEntry } from "../browser/tab.js";
import { check as checkEligibility } from "../eligibility/index.js";
import { parseRequest } from "../message/index.js";
import { create as createQueue } from "../queue/index.js";
import { addProtectedDomain, removeProtectedDomain } from "../settings/index.js";

const SWEEP_ALARM_NAME = "tab-archive-sweep";
const SWEEP_PERIOD_MINUTES = 15;
const STARTUP_DELAY_MINUTES = 1;

// Every read-change-write of stored data runs through this queue (see `queue.create`).
const runInOrder = createQueue();

/**
 * @returns {string} Random UUID for a new archive entry.
 */
function createEntryId() {
  return crypto.randomUUID();
}

/**
 * @param {readonly OpenTab[]} tabs - Eligible tabs to archive.
 * @returns {readonly NewEntry[]} Entry payloads ready to record.
 */
function buildNewEntries(tabs) {
  /** @type {NewEntry[]} */
  const entries = [];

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

/**
 * @param {readonly OpenTab[]} tabs - Tabs to extract IDs from.
 * @returns {readonly number[]} Browser tab IDs.
 */
function collectIds(tabs) {
  /** @type {number[]} */
  const ids = [];

  for (const tab of tabs) {
    ids.push(tab.id);
  }

  return ids;
}

/**
 * @param {number} now - Current instant in epoch milliseconds.
 * @returns {Promise<PopupState>} Complete state snapshot for the popup.
 */
async function buildState(now) {
  const [settings, entries, openTabs] = await Promise.all([
    readSettings(),
    readEntries(),
    listOpen(now),
  ]);
  const evaluation = checkEligibility(openTabs, settings, now);

  return { settings, entries, evaluation, now };
}

/**
 * @param {Settings} settings - Current settings.
 * @param {number} now - Current instant in epoch milliseconds.
 * @returns {Promise<void>} Resolves once eligible tabs are archived and closed.
 */
async function runSweep(settings, now) {
  const [entries, openTabs] = await Promise.all([readEntries(), listOpen(now)]);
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

/**
 * The sweep the alarm starts. With the inactivity limit off, only a manual sweep archives tabs.
 *
 * @param {number} now - Current instant in epoch milliseconds.
 * @returns {Promise<void>} Resolves once eligible tabs are archived and closed.
 */
async function runAutomaticSweep(now) {
  const settings = await readSettings();

  if (settings.inactivityLimit === "off") {
    return;
  }

  await runSweep(settings, now);
}

/**
 * @param {Settings} next - Updated settings to persist.
 * @returns {Promise<void>} Resolves once settings and retained archive are written.
 */
async function saveSettings(next) {
  const entries = await readEntries();
  const retained = keepArchive(entries, next.retentionLimit);

  await Promise.all([writeSettings(next), writeEntries(retained)]);
}

/**
 * @param {Request} request - Validated request from the popup.
 * @param {number} now - Current instant in epoch milliseconds.
 * @returns {Promise<PopupState>} Updated popup state after applying the request.
 */
async function handleRequest(request, now) {
  if (request.action === "get-state") {
    return buildState(now);
  }

  if (request.action === "sweep-now") {
    await runSweep(await readSettings(), now);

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

/**
 * @returns {Promise<void>} Resolves once the periodic sweep alarm is scheduled.
 */
async function scheduleSweepAlarm() {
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

  const now = readNow();

  runInOrder(() => runAutomaticSweep(now)).catch((error) => {
    console.error("Tab Archive: the automatic sweep failed.", error);
  });
});

browser.runtime.onMessage.addListener((raw) => {
  const request = parseRequest(raw);

  if (request === undefined) {
    return false;
  }

  const now = readNow();

  return runInOrder(() => handleRequest(request, now));
});
