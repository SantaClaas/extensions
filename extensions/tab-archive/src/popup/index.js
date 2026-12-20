/** @import { Entry } from "../archive/entry.d.ts" */
/** @import { OpenTab, ProtectedTab, ProtectionReason } from "../eligibility/evaluation.d.ts" */
/** @import { PopupState, Request } from "../message/protocol.d.ts" */
import { search as searchArchive } from "../archive/index.js";
import { extractHostname, normalize as normalizeDomain } from "../domain/index.js";
import { formatElapsed } from "../duration/index.js";
import { is as isRecord } from "../record/index.js";
import { isInactivityLimit, readRetentionLimit } from "../settings/index.js";

/** @type {Readonly<Record<ProtectionReason, string>>} */
const REASON_LABELS = {
  pinned: "Pinned",
  active: "Active tab",
  audible: "Playing audio",
  private: "Private tab",
  "internal-page": "Internal page",
  "protected-domain": "Protected domain",
  "recently-active": "Recently used",
};

/**
 * @param {unknown} value - Candidate response from the background script.
 * @returns {value is PopupState} True when `value` has the expected popup state shape.
 */
function isPopupState(value) {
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

/**
 * @template {Element} T
 * @param {string} selector - CSS selector for the required DOM element.
 * @param {new () => T} constructor - Expected element constructor.
 * @returns {T} Matching element instance.
 */
function queryRequiredElement(selector, constructor) {
  const element = document.querySelector(selector);

  if (!(element instanceof constructor)) {
    throw new TypeError(`Missing required popup element: ${selector}`);
  }

  return element;
}

/**
 * @param {Request} request - Request to send to the background script.
 * @returns {Promise<PopupState>} Updated popup state returned by the background script.
 */
async function sendRequest(request) {
  /** @type {unknown} */
  const response = await browser.runtime.sendMessage(request);

  if (!isPopupState(response)) {
    throw new Error("Background script returned an unexpected popup state.");
  }

  return response;
}

/**
 * @param {string | undefined} faviconUrl - Optional tab favicon URL.
 * @returns {HTMLImageElement | undefined} Favicon element, or `undefined` when absent.
 */
function createFavicon(faviconUrl) {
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

/**
 * @param {Entry} entry - Archived tab entry.
 * @param {number} now - Current instant in epoch milliseconds.
 * @param {(entryId: string) => void} onRestore - Callback when restoring the entry.
 * @param {(entryId: string) => void} onRemove - Callback when removing the entry.
 * @returns {HTMLLIElement} List row element.
 */
function createArchiveRow(entry, now, onRestore, onRemove) {
  const item = document.createElement("li");

  item.className = "list-item";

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
  removeButton.className = "icon-button";
  removeButton.textContent = "×";
  removeButton.setAttribute("aria-label", `Remove ${entry.title}`);
  removeButton.addEventListener("click", () => {
    onRemove(entry.id);
  });

  item.append(restoreButton, removeButton);

  return item;
}

/**
 * @param {OpenTab} tab - Eligible open tab.
 * @param {number} now - Current instant in epoch milliseconds.
 * @returns {HTMLLIElement} List row element.
 */
function createEligibleRow(tab, now) {
  const item = document.createElement("li");

  item.className = "list-item";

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

/**
 * @param {ProtectedTab} protectedTab - Protected tab with its protection reason.
 * @returns {HTMLLIElement} List row element.
 */
function createProtectedRow(protectedTab) {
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

/**
 * @param {string} domain - Protected domain hostname.
 * @param {(value: string) => void} onRemove - Callback when removing the domain.
 * @returns {HTMLLIElement} List row element.
 */
function createDomainRow(domain, onRemove) {
  const item = document.createElement("li");

  item.className = "domain-row";

  const label = document.createElement("span");

  label.textContent = domain;

  const removeButton = document.createElement("button");

  removeButton.type = "button";
  removeButton.className = "icon-button";
  removeButton.textContent = "×";
  removeButton.setAttribute("aria-label", `Remove ${domain}`);
  removeButton.addEventListener("click", () => {
    onRemove(domain);
  });

  item.append(label, removeButton);

  return item;
}

/**
 * @param {PopupState} state - Latest popup state.
 * @returns {string} Summary of what a manual sweep would archive.
 */
function describeSweep(state) {
  const count = state.evaluation.eligible.length;

  if (count === 0) {
    return "No tabs are ready to archive.";
  }

  const tabs = count === 1 ? "tab" : "tabs";

  return state.settings.inactivityLimit === "off"
    ? `${String(count)} ${tabs} can be archived.`
    : `${String(count)} unused ${tabs} ready to archive.`;
}

/**
 * @returns {Promise<void>} Resolves once the popup is initialized and rendered.
 */
async function initializePopup() {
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
  const errorMessage = queryRequiredElement("#error-message", HTMLElement);
  const confirmationDialog = queryRequiredElement("#confirmation-dialog", HTMLDialogElement);
  const confirmationMessage = queryRequiredElement("#confirmation-message", HTMLElement);
  const confirmationButton = queryRequiredElement("#confirmation-button", HTMLButtonElement);

  /**
   * @param {string} message - What went wrong, for the user.
   */
  function showError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
  }

  /**
   * Asks before a change that deletes archive entries. `window.confirm` isn't available in
   * extension popups, so this uses the page's own `<dialog>`.
   *
   * @param {string} message - What will be deleted.
   * @param {string} confirmLabel - Label of the button that goes ahead.
   * @returns {Promise<boolean>} True when the user chose to go ahead.
   */
  function askConfirmation(message, confirmLabel) {
    confirmationMessage.textContent = message;
    confirmationButton.textContent = confirmLabel;
    confirmationDialog.returnValue = "cancel";
    confirmationDialog.showModal();

    return new Promise((resolve) => {
      confirmationDialog.addEventListener(
        "close",
        () => {
          resolve(confirmationDialog.returnValue === "confirm");
        },
        { once: true },
      );
    });
  }

  /** @type {PopupState} */
  let currentState;
  try {
    currentState = await sendRequest({ action: "get-state" });
  } catch {
    showError("Tab Archive couldn't load. Close and reopen this popup to try again.");
    return;
  }

  /**
   * @param {PopupState} state - Latest popup state.
   * @param {(request: Request) => Promise<void>} onRequest - Request dispatcher.
   */
  function renderArchive(state, onRequest) {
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

  /**
   * @param {PopupState} state - Latest popup state.
   */
  function renderSweep(state) {
    const { eligible, protectedTabs } = state.evaluation;

    eligibleList.replaceChildren();

    for (const tab of eligible) {
      eligibleList.append(createEligibleRow(tab, state.now));
    }

    eligibleEmpty.hidden = eligible.length > 0;
    sweepNowButton.disabled = eligible.length === 0;
    sweepDescription.textContent = describeSweep(state);

    protectedSummary.textContent = `Protected tabs (${String(protectedTabs.length)})`;
    protectedList.replaceChildren();

    for (const protectedTab of protectedTabs) {
      protectedList.append(createProtectedRow(protectedTab));
    }
  }

  /**
   * @param {PopupState} state - Latest popup state.
   * @param {(request: Request) => Promise<void>} onRequest - Request dispatcher.
   */
  function renderSettings(state, onRequest) {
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

  /**
   * @param {PopupState} state - Latest popup state.
   * @param {(request: Request) => Promise<void>} onRequest - Request dispatcher.
   */
  function renderState(state, onRequest) {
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

  /**
   * @param {Request} request - Request to send to the background script.
   * @returns {Promise<void>} Resolves once state is refreshed and rendered.
   */
  async function applyRequest(request) {
    /** @type {PopupState} */
    let state;
    try {
      state = await sendRequest(request);
    } catch {
      showError("That didn't work. Try again, or reopen this popup.");
      return;
    }

    errorMessage.hidden = true;
    currentState = state;
    renderState(currentState, applyRequest);
  }

  async function saveSettings() {
    const selected = inactivityLimitSelect.value;
    const retentionLimit = readRetentionLimit(retentionLimitInput.valueAsNumber);

    // A cleared or out-of-range field is shown as invalid and never saved, so it can't shrink the
    // archive by accident.
    if (!isInactivityLimit(selected) || retentionLimit === undefined) {
      retentionLimitInput.reportValidity();
      return;
    }

    const deletedCount = currentState.entries.length - retentionLimit;

    if (deletedCount > 0) {
      const isConfirmed = await askConfirmation(
        `Keeping up to ${String(retentionLimit)} entries deletes the ${String(deletedCount)} oldest archived ${deletedCount === 1 ? "tab" : "tabs"}.`,
        "Delete",
      );

      if (!isConfirmed) {
        retentionLimitInput.value = String(currentState.settings.retentionLimit);
        return;
      }
    }

    await applyRequest({
      action: "update-settings",
      settings: { ...currentState.settings, inactivityLimit: selected, retentionLimit },
    });
  }

  async function clearArchive() {
    const count = currentState.entries.length;
    const isConfirmed = await askConfirmation(
      `Delete all ${String(count)} archived ${count === 1 ? "tab" : "tabs"}? This can't be undone.`,
      "Delete all",
    );

    if (!isConfirmed) {
      return;
    }

    await applyRequest({ action: "clear-archive" });
  }

  archiveSearch.addEventListener("input", () => {
    renderArchive(currentState, applyRequest);
  });

  clearArchiveButton.addEventListener("click", () => {
    void clearArchive();
  });

  sweepNowButton.addEventListener("click", () => {
    void applyRequest({ action: "sweep-now" });
  });

  inactivityLimitSelect.addEventListener("change", () => {
    void saveSettings();
  });

  retentionLimitInput.addEventListener("change", () => {
    void saveSettings();
  });

  domainInput.addEventListener("input", () => {
    domainInput.setCustomValidity("");
  });

  domainForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const domain = normalizeDomain(domainInput.value);

    // The input is kept, with a message, until it is a domain that can be added.
    if (domain === undefined) {
      domainInput.setCustomValidity("Enter a domain, such as example.com.");
      domainInput.reportValidity();
      return;
    }

    if (currentState.settings.protectedDomains.includes(domain)) {
      domainInput.setCustomValidity(`${domain} is already protected.`);
      domainInput.reportValidity();
      return;
    }

    domainInput.value = "";
    void applyRequest({ action: "add-protected-domain", domain });
  });

  renderState(currentState, applyRequest);
}

await initializePopup();
