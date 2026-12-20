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
