import { isProtected as isProtectedDomain } from "../domain/index.ts";
import { getMilliseconds, type Settings } from "../settings/index.ts";

export interface OpenTab {
  readonly id: number;
  readonly url: string;
  readonly title: string;
  readonly faviconUrl: string | undefined;
  readonly cookieStoreId: string | undefined;
  readonly lastAccessed: number;
  readonly isPinned: boolean;
  readonly isActive: boolean;
  readonly isAudible: boolean;
  readonly isIncognito: boolean;
}

export type ProtectionReason =
  | "archiving-disabled"
  | "pinned"
  | "active"
  | "audible"
  | "private"
  | "internal-page"
  | "protected-domain"
  | "recently-active";

export interface ProtectedTab {
  readonly tab: OpenTab;
  readonly reason: ProtectionReason;
}

export interface Evaluation {
  readonly eligible: readonly OpenTab[];
  readonly protectedTabs: readonly ProtectedTab[];
}

export function isWebUrl(url: string): boolean {
  const parsed = URL.parse(url);

  if (parsed === null) {
    return false;
  }

  return parsed.protocol === "http:" || parsed.protocol === "https:";
}

function findProtectionReason(
  tab: OpenTab,
  settings: Settings,
  limitMilliseconds: number | undefined,
  now: number,
): ProtectionReason | undefined {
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

  if (limitMilliseconds === undefined) {
    return "archiving-disabled";
  }

  if (now - tab.lastAccessed < limitMilliseconds) {
    return "recently-active";
  }

  return undefined;
}

/**
 * Classifies open tabs into eligible tabs (ordered oldest-accessed first) and protected tabs with
 * the first rule that kept each tab open.
 */
export function check(tabs: readonly OpenTab[], settings: Settings, now: number): Evaluation {
  const limitMilliseconds = getMilliseconds(settings.inactivityLimit);
  const eligible: OpenTab[] = [];
  const protectedTabs: ProtectedTab[] = [];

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
