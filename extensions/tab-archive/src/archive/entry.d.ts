export interface Entry {
  readonly id: string;
  readonly url: string;
  readonly title: string;
  readonly faviconUrl: string | undefined;
  readonly cookieStoreId: string | undefined;
  readonly archivedAt: number;
}

export interface NewEntry {
  readonly url: string;
  readonly title: string;
  readonly faviconUrl: string | undefined;
  readonly cookieStoreId: string | undefined;
}
