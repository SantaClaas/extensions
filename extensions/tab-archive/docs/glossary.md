# Glossary

The words Tab Archive uses in its specification, UI copy, and code (see [Names](../../../docs/guidelines/principles.md#names) in [`docs/guidelines/principles.md`](../../../docs/guidelines/principles.md)).

| Term | Meaning | Avoid |
| --- | --- | --- |
| **Archive** | The ordered list of tabs closed by the extension, stored in `browser.storage.local` so they remain searchable and restorable beyond Zen Browser's built-in Recently Closed Tabs limit. | corral, history, trash, bin |
| **Entry** | One saved record inside the archive, holding the closed tab's URL, title, favicon URL, cookie store ID, and the instant it was archived. | item, archivedTab, snapshot |
| **Sweep** | One pass that inspects all open tabs, records every eligible tab in the archive, and closes those tabs in the browser. | cleanup, prune, purge |
| **Eligibility** | Whether an open tab may be archived during a sweep, or the reason it is protected from archiving. | status, state, filter |
| **Inactivity limit** | How long a tab may go unaccessed before becoming eligible for archiving (`12h`, `24h`, `7d`, `30d`, or `off`). | timeout, expiry, ttl, threshold |
| **Retention limit** | The maximum number of entries kept in the archive before the oldest entries are dropped. | cap, maxSize, maxItems |
| **Protected domain** | A hostname (and its subdomains) whose tabs are never archived. | whitelist, allowlist, exception |
| **Restore** | Reopening an archive entry as a new tab in the browser and removing it from the archive. | recover, unarchive, reopen |
