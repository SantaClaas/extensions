import { search as searchArchive, type Entry } from "../archive/index.ts";
import { extractHostname } from "../domain/index.ts";
import { formatElapsed } from "../duration/index.ts";
import type { OpenTab, ProtectedTab, ProtectionReason } from "../eligibility/index.ts";
import type { PopupState, Request } from "../message/index.ts";
import {
  DEFAULT_INACTIVITY_LIMIT,
  INACTIVITY_LIMITS,
  type InactivityLimit,
} from "../settings/index.ts";

const REASON_LABELS: Readonly<Record<ProtectionReason, string>> = {
  "archiving-disabled": "Auto-archive off",
  pinned: "Pinned",
  active: "Active tab",
  audible: "Playing audio",
  private: "Private tab",
  "internal-page": "Internal page",
  "protected-domain": "Protected domain",
  "recently-active": "Recently used",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPopupState(value: unknown): value is PopupState {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isRecord(value["settings"]) &&
    Array.isArray(value["entries"]) &&
    isRecord(value["evaluation"]) &&
    typeof value["now"] === "number"
  );
}

function isInactivityLimit(value: string): value is InactivityLimit {
  for (const option of INACTIVITY_LIMITS) {
    if (option === value) {
      return true;
    }
  }

  return false;
}

function queryRequiredElement<T extends Element>(selector: string, constructor: new () => T): T {
  const element = document.querySelector(selector);

  if (!(element instanceof constructor)) {
    throw new TypeError(`Missing required popup element: ${selector}`);
  }

  return element;
}

async function sendRequest(request: Request): Promise<PopupState> {
  const response: unknown = await browser.runtime.sendMessage(request);

  if (!isPopupState(response)) {
    throw new Error("Background script returned an unexpected popup state.");
  }

  return response;
}

function createFavicon(faviconUrl: string | undefined): HTMLImageElement | undefined {
  if (faviconUrl === undefined) {
    return undefined;
  }

  const image = document.createElement("img");

  image.className = "tab-favicon";
  image.src = faviconUrl;
  image.alt = "";
  image.addEventListener("error", () => {
    image.hidden = true;
  });

  return image;
}

function createArchiveRow(
  entry: Entry,
  now: number,
  onRestore: (entryId: string) => void,
  onRemove: (entryId: string) => void,
): HTMLLIElement {
  const item = document.createElement("li");

  item.className = "tab-row";

  const favicon = createFavicon(entry.faviconUrl);

  if (favicon !== undefined) {
    item.append(favicon);
  }

  const restoreButton = document.createElement("button");

  restoreButton.type = "button";
  restoreButton.className = "tab-main";
  restoreButton.title = `Restore ${entry.url}`;
  restoreButton.addEventListener("click", () => {
    onRestore(entry.id);
  });

  const title = document.createElement("span");

  title.className = "tab-title";
  title.textContent = entry.title;

  const host = extractHostname(entry.url) ?? entry.url;
  const meta = document.createElement("span");

  meta.className = "tab-meta";
  meta.textContent = `${host} · ${formatElapsed(entry.archivedAt, now)}`;

  restoreButton.append(title, meta);

  const removeButton = document.createElement("button");

  removeButton.type = "button";
  removeButton.className = "button-remove";
  removeButton.textContent = "×";
  removeButton.setAttribute("aria-label", `Remove ${entry.title}`);
  removeButton.addEventListener("click", () => {
    onRemove(entry.id);
  });

  item.append(restoreButton, removeButton);

  return item;
}

function createEligibleRow(tab: OpenTab, now: number): HTMLLIElement {
  const item = document.createElement("li");

  item.className = "tab-row";

  const favicon = createFavicon(tab.faviconUrl);

  if (favicon !== undefined) {
    item.append(favicon);
  }

  const main = document.createElement("div");

  main.className = "tab-main";

  const title = document.createElement("span");

  title.className = "tab-title";
  title.textContent = tab.title;

  const host = extractHostname(tab.url) ?? tab.url;
  const meta = document.createElement("span");

  meta.className = "tab-meta";
  meta.textContent = `${host} · last used ${formatElapsed(tab.lastAccessed, now)}`;

  main.append(title, meta);
  item.append(main);

  return item;
}

function createProtectedRow(protectedTab: ProtectedTab): HTMLLIElement {
  const item = document.createElement("li");

  item.className = "protected-row";

  const title = document.createElement("span");

  title.className = "protected-row-title";
  title.textContent = protectedTab.tab.title;

  const reason = document.createElement("span");

  reason.className = "protected-reason";
  reason.textContent = REASON_LABELS[protectedTab.reason];

  item.append(title, reason);

  return item;
}

function createDomainRow(domain: string, onRemove: (value: string) => void): HTMLLIElement {
  const item = document.createElement("li");

  item.className = "domain-row";

  const label = document.createElement("span");

  label.textContent = domain;

  const removeButton = document.createElement("button");

  removeButton.type = "button";
  removeButton.className = "button-remove";
  removeButton.textContent = "×";
  removeButton.setAttribute("aria-label", `Remove ${domain}`);
  removeButton.addEventListener("click", () => {
    onRemove(domain);
  });

  item.append(label, removeButton);

  return item;
}

async function initializePopup(): Promise<void> {
  const statusSummary = queryRequiredElement("#status-summary", HTMLElement);
  const archiveCount = queryRequiredElement("#archive-count", HTMLElement);
  const eligibleCount = queryRequiredElement("#eligible-count", HTMLElement);
  const archiveSearch = queryRequiredElement("#archive-search", HTMLInputElement);
  const clearArchiveButton = queryRequiredElement("#clear-archive-button", HTMLButtonElement);
  const archiveList = queryRequiredElement("#archive-list", HTMLUListElement);
  const archiveEmpty = queryRequiredElement("#archive-empty", HTMLElement);
  const sweepDescription = queryRequiredElement("#sweep-description", HTMLElement);
  const sweepNowButton = queryRequiredElement("#sweep-now-button", HTMLButtonElement);
  const eligibleList = queryRequiredElement("#eligible-list", HTMLUListElement);
  const eligibleEmpty = queryRequiredElement("#eligible-empty", HTMLElement);
  const protectedSummary = queryRequiredElement("#protected-summary", HTMLElement);
  const protectedList = queryRequiredElement("#protected-list", HTMLUListElement);
  const inactivityLimitSelect = queryRequiredElement("#inactivity-limit", HTMLSelectElement);
  const retentionLimitInput = queryRequiredElement("#retention-limit", HTMLInputElement);
  const domainForm = queryRequiredElement("#domain-form", HTMLFormElement);
  const domainInput = queryRequiredElement("#domain-input", HTMLInputElement);
  const domainList = queryRequiredElement("#domain-list", HTMLUListElement);
  const domainEmpty = queryRequiredElement("#domain-empty", HTMLElement);

  let currentState = await sendRequest({ action: "get-state" });

  function renderArchive(state: PopupState, onRequest: (request: Request) => Promise<void>): void {
    const filtered = searchArchive(state.entries, archiveSearch.value);

    archiveList.replaceChildren();

    for (const entry of filtered) {
      archiveList.append(
        createArchiveRow(
          entry,
          state.now,
          (entryId) => {
            void onRequest({ action: "restore-entry", entryId });
          },
          (entryId) => {
            void onRequest({ action: "remove-entry", entryId });
          },
        ),
      );
    }

    archiveEmpty.hidden = filtered.length > 0;
    archiveEmpty.textContent =
      state.entries.length === 0 ? "No archived tabs yet." : "No archived tabs match your search.";
    clearArchiveButton.disabled = state.entries.length === 0;
  }

  function renderSweep(state: PopupState): void {
    const { eligible, protectedTabs } = state.evaluation;

    eligibleList.replaceChildren();

    for (const tab of eligible) {
      eligibleList.append(createEligibleRow(tab, state.now));
    }

    eligibleEmpty.hidden = eligible.length > 0;
    sweepNowButton.disabled = eligible.length === 0;
    sweepDescription.textContent =
      eligible.length === 0
        ? "No tabs are ready to archive."
        : `${String(eligible.length)} unused ${eligible.length === 1 ? "tab" : "tabs"} ready to archive.`;

    protectedSummary.textContent = `Protected tabs (${String(protectedTabs.length)})`;
    protectedList.replaceChildren();

    for (const protectedTab of protectedTabs) {
      protectedList.append(createProtectedRow(protectedTab));
    }
  }

  function renderSettings(state: PopupState, onRequest: (request: Request) => Promise<void>): void {
    inactivityLimitSelect.value = state.settings.inactivityLimit;
    retentionLimitInput.value = String(state.settings.retentionLimit);

    domainList.replaceChildren();

    for (const domain of state.settings.protectedDomains) {
      domainList.append(
        createDomainRow(domain, (target) => {
          void onRequest({ action: "remove-protected-domain", domain: target });
        }),
      );
    }

    domainEmpty.hidden = state.settings.protectedDomains.length > 0;
  }

  function renderState(state: PopupState, onRequest: (request: Request) => Promise<void>): void {
    statusSummary.textContent =
      state.settings.inactivityLimit === "off"
        ? "Auto-archive off"
        : `Auto-archive: ${state.settings.inactivityLimit}`;
    archiveCount.textContent = String(state.entries.length);
    eligibleCount.textContent = String(state.evaluation.eligible.length);

    renderArchive(state, onRequest);
    renderSweep(state);
    renderSettings(state, onRequest);
  }

  async function applyRequest(request: Request): Promise<void> {
    currentState = await sendRequest(request);
    renderState(currentState, applyRequest);
  }

  function saveSettings(): void {
    const selected = inactivityLimitSelect.value;
    const inactivityLimit = isInactivityLimit(selected) ? selected : DEFAULT_INACTIVITY_LIMIT;
    const parsedRetention = Math.trunc(Number(retentionLimitInput.value));

    void applyRequest({
      action: "update-settings",
      settings: {
        ...currentState.settings,
        inactivityLimit,
        retentionLimit: parsedRetention,
      },
    });
  }

  archiveSearch.addEventListener("input", () => {
    renderArchive(currentState, applyRequest);
  });

  clearArchiveButton.addEventListener("click", () => {
    void applyRequest({ action: "clear-archive" });
  });

  sweepNowButton.addEventListener("click", () => {
    void applyRequest({ action: "sweep-now" });
  });

  inactivityLimitSelect.addEventListener("change", () => {
    saveSettings();
  });

  retentionLimitInput.addEventListener("change", () => {
    saveSettings();
  });

  domainForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const value = domainInput.value.trim();

    if (value.length === 0) {
      return;
    }

    domainInput.value = "";
    void applyRequest({ action: "add-protected-domain", domain: value });
  });

  renderState(currentState, applyRequest);
}

await initializePopup();
