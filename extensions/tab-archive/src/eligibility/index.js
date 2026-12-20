/** @import { Evaluation, OpenTab, ProtectedTab, ProtectionReason } from "./evaluation.d.ts" */
/** @import { Settings } from "../settings/settings.d.ts" */
import { isProtected as isProtectedDomain } from "../domain/index.js";
import { getMilliseconds } from "../settings/index.js";

/**
 * @param {string} url - Tab URL to inspect.
 * @returns {boolean} True for `http:` and `https:` URLs.
 */
export function isWebUrl(url) {
  const parsed = URL.parse(url);

  if (parsed === null) {
    return false;
  }

  return parsed.protocol === "http:" || parsed.protocol === "https:";
}

/**
 * @param {OpenTab} tab - Open tab to evaluate.
 * @param {Settings} settings - Active archive settings.
 * @param {number | undefined} limitMilliseconds - Inactivity limit in milliseconds, or `undefined`
 *   when off, in which case how recently a tab was used doesn't protect it.
 * @param {number} now - Current instant in epoch milliseconds.
 * @returns {ProtectionReason | undefined} First protection reason, or `undefined` when eligible.
 */
function findProtectionReason(tab, settings, limitMilliseconds, now) {
  if (tab.isPinned) {
    return "pinned";
  }

  if (tab.isActive) {
    return "active";
  }

  if (tab.isAudible) {
    return "audible";
  }

  if (tab.isIncognito) {
    return "private";
  }

  if (!isWebUrl(tab.url)) {
    return "internal-page";
  }

  if (isProtectedDomain(tab.url, settings.protectedDomains)) {
    return "protected-domain";
  }

  if (limitMilliseconds !== undefined && now - tab.lastAccessed < limitMilliseconds) {
    return "recently-active";
  }

  return undefined;
}

/**
 * Classifies open tabs into eligible tabs (ordered oldest-accessed first) and protected tabs with
 * the first rule that kept each tab open. With the inactivity limit off, every tab no other rule
 * protects is eligible: only a manual sweep runs then, after the user saw the list.
 *
 * @param {readonly OpenTab[]} tabs - Open browser tabs.
 * @param {Settings} settings - Active archive settings.
 * @param {number} now - Current instant in epoch milliseconds.
 * @returns {Evaluation} Partitioned eligible and protected tabs.
 */
export function check(tabs, settings, now) {
  const limitMilliseconds = getMilliseconds(settings.inactivityLimit);
  /** @type {OpenTab[]} */
  const eligible = [];
  /** @type {ProtectedTab[]} */
  const protectedTabs = [];

  for (const tab of tabs) {
    const reason = findProtectionReason(tab, settings, limitMilliseconds, now);

    if (reason !== undefined) {
      protectedTabs.push({ tab, reason });
      continue;
    }

    eligible.push(tab);
  }

  eligible.sort((left, right) => left.lastAccessed - right.lastAccessed);

  return { eligible, protectedTabs };
}
