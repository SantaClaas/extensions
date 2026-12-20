import type { Entry } from "../archive/index.ts";
import type { OpenTab } from "../eligibility/index.ts";

function buildOpenTab(tab: browser.tabs.Tab, fallbackNow: number): OpenTab | undefined {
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
 */
export async function listOpen(fallbackNow: number): Promise<readonly OpenTab[]> {
  const rawTabs = await browser.tabs.query({});
  const tabs: OpenTab[] = [];

  for (const raw of rawTabs) {
    const mapped = buildOpenTab(raw, fallbackNow);

    if (mapped !== undefined) {
      tabs.push(mapped);
    }
  }

  return tabs;
}

export async function closeByIds(tabIds: readonly number[]): Promise<void> {
  if (tabIds.length === 0) {
    return;
  }

  await browser.tabs.remove([...tabIds]);
}

/**
 * Reopens an archived entry in its original container when still available, falling back to the
 * default container if the container no longer exists.
 */
export async function openEntry(entry: Entry): Promise<void> {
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
