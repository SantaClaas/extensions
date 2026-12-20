/** @import { Entry } from "../archive/entry.d.ts" */
/** @import { OpenTab } from "../eligibility/evaluation.d.ts" */

/**
 * @param {browser.tabs.Tab} tab - Raw WebExtension tab object.
 * @param {number} fallbackNow - Fallback instant when `lastAccessed` is absent.
 * @returns {OpenTab | undefined} Normalized open tab, or `undefined` if ID or URL is missing.
 */
function buildOpenTab(tab, fallbackNow) {
  if (tab.id === undefined || tab.url === undefined) {
    return undefined;
  }

  return {
    id: tab.id,
    url: tab.url,
    title: tab.title !== undefined && tab.title.length > 0 ? tab.title : tab.url,
    faviconUrl:
      tab.favIconUrl !== undefined && tab.favIconUrl.length > 0 ? tab.favIconUrl : undefined,
    cookieStoreId: tab.cookieStoreId,
    lastAccessed: tab.lastAccessed ?? fallbackNow,
    isPinned: tab.pinned,
    isActive: tab.active,
    isAudible: tab.audible === true,
    isIncognito: tab.incognito,
  };
}

/**
 * Queries all open tabs across every window and Zen workspace (including hidden tabs in inactive
 * workspaces, since no `hidden: false` filter is applied).
 *
 * @param {number} fallbackNow - Fallback instant when a tab lacks `lastAccessed`.
 * @returns {Promise<readonly OpenTab[]>} All open tabs.
 */
export async function listOpen(fallbackNow) {
  const rawTabs = await browser.tabs.query({});
  /** @type {OpenTab[]} */
  const tabs = [];

  for (const raw of rawTabs) {
    const mapped = buildOpenTab(raw, fallbackNow);

    if (mapped !== undefined) {
      tabs.push(mapped);
    }
  }

  return tabs;
}

/**
 * @param {readonly number[]} tabIds - IDs of tabs to close.
 * @returns {Promise<void>} Resolves once tabs are closed.
 */
export async function closeByIds(tabIds) {
  if (tabIds.length === 0) {
    return;
  }

  await browser.tabs.remove([...tabIds]);
}

/**
 * Reopens an archived entry in its original container when still available, falling back to the
 * default container if the container no longer exists.
 *
 * @param {Entry} entry - Archived entry to reopen.
 * @returns {Promise<void>} Resolves once the tab is opened.
 */
export async function openEntry(entry) {
  if (entry.cookieStoreId === undefined) {
    await browser.tabs.create({ url: entry.url });

    return;
  }

  try {
    await browser.tabs.create({ url: entry.url, cookieStoreId: entry.cookieStoreId });
  } catch {
    await browser.tabs.create({ url: entry.url });
  }
}
