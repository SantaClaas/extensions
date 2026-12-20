# Tab Archive Specification

Tab Archive brings Arc Browser's automatic tab archiving workflow to Zen Browser (and Firefox) using standard WebExtensions APIs.

## Consumer needs

Tabs accumulate quickly across Zen workspaces. Keeping only active and pinned tabs open keeps the sidebar calm, while an archive ensures nothing is permanently lost when an unused tab is closed.

1. **Automatic sweeping:** Unpinned tabs that have not been accessed within the configured **inactivity limit** (default: 12 hours) are closed automatically. The limit counts wall-clock time since the tab was last used, including time the browser was closed: after a few days away, the first sweep (one minute after startup) archives every tab that went unused for longer than the limit, as Arc does. Nothing is lost, since every closed tab is in the archive.
2. **Safe by default:** Tabs the user still relies on are never closed:
   - Pinned tabs and Zen Essential tabs (`tab.pinned === true`)
   - The active tab in any window (`tab.active === true`)
   - Tabs currently playing audio (`tab.audible === true`)
   - Private browsing tabs (`tab.incognito === true`)
   - Internal browser pages (`about:`, `moz-extension:`, `chrome:`, `view-source:`, `file:`, `javascript:`, `data:`)
   - Tabs whose hostname matches a **protected domain** (exact match or subdomain)
3. **Recoverable archive:** Closing a tab via `browser.tabs.remove` puts it in Zen's built-in Recently Closed Tabs (which only retains a small number of tabs) and browsing history. Because Zen Browser does not have a native long-term tab archive, Tab Archive also saves every closed tab as an **entry** in `browser.storage.local` (up to the **retention limit**) so users can search and **restore** archived tabs at any time from the toolbar popup.
4. **Control and visibility:** Users can preview which open tabs are currently eligible, run a **sweep** manually, search and restore or delete archived entries, and configure the inactivity limit, retention limit, and protected domains.
5. **Manual only:** With the inactivity limit set to `off` ("Never" in the popup), no sweep runs automatically, and how recently a tab was used no longer protects it: the Sweep view lists every tab no other rule protects, and "Archive now" archives exactly that list.
6. **No accidental loss:** Deleting archive entries always asks first. "Clear" and lowering the retention limit below the number of entries show a confirmation that says how many entries will be deleted. A retention limit field that is empty or out of range is marked invalid and never saved.

## Zen Browser notes

- Zen Browser is built on Firefox (Gecko) and uses the standard `browser.*` WebExtensions API.
- Both Zen Pinned Tabs and Zen Essential Tabs have `tab.pinned === true` in `browser.tabs.query({})`, so both are protected automatically.
- Zen hides tabs in inactive workspaces using Firefox's tab hiding mechanism; `browser.tabs.query({})` (without `hidden: false`) returns tabs across all workspaces so stale tabs in background workspaces are archived too.
- When restoring an entry, Tab Archive passes the saved `cookieStoreId` when present so container tabs reopen in the right container (falling back to the default container if the container no longer exists).
- A restored entry opens as a new tab in the current window and Zen workspace, not in the workspace it was archived from: the WebExtensions API doesn't expose Zen workspaces.

## Architecture

Logic is split into pure core modules with zero browser dependencies, and thin edge modules that connect the pure core to Firefox / Zen APIs and the DOM.

```mermaid
flowchart LR
  subgraph Edge["Browser Edge"]
    Alarm["browser.alarms / startup"]
    Tabs["browser.tabs"]
    Storage["browser.storage.local"]
    Popup["Popup UI"]
  end

  subgraph Core["Pure Core"]
    Settings["settings"]
    Domain["domain"]
    Eligibility["eligibility"]
    Archive["archive"]
  end

  Alarm --> Background["background"]
  Popup <--> Background
  Background --> Tabs
  Background --> Storage
  Background --> Settings
  Background --> Eligibility
  Background --> Archive
  Eligibility --> Domain
```

The background script runs every request and every sweep one at a time, in the order they arrive (`src/queue`). Each of them reads the archive or settings, changes them and writes them back, so running two at once could lose the first write: a sweep could close tabs whose entries a popup request had just overwritten.

Protected domains are stored in the ASCII (punycode) form a tab URL's hostname has, so `münchen.de` is stored and matched as `xn--mnchen-3ya.de`. The popup refuses input that isn't a domain, with a message, and keeps it in the field.

## Settings

| Setting | Default | Options / Range |
| --- | --- | --- |
| `inactivityLimit` | `12h` | `12h`, `24h`, `7d`, `30d`, `off` (manual sweeps only) |
| `retentionLimit` | `500` | Integer between `50` and `5000` |
| `protectedDomains` | `[]` | Normalized lowercase hostnames (e.g. `mail.google.com`, `github.com`) |

## Permissions

Tab Archive requests the minimum permissions required:

- `tabs`: Read open tabs (`url`, `title`, `favIconUrl`, `lastAccessed`, `pinned`, `active`, `audible`, `incognito`, `cookieStoreId`), close eligible tabs, and open restored tabs.
- `alarms`: Schedule periodic sweeps (every 15 minutes) without keeping a persistent background page alive.
- `storage`: Persist settings and archived entries in `browser.storage.local`.
