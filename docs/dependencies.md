# Dependencies

Each npm package in the workspace has a reason here, since `package.json` holds no comments (see [Dependencies](guidelines/principles.md#dependencies) in [`docs/guidelines/principles.md`](guidelines/principles.md)).

## Root workspace ([`package.json`](../package.json))

- `@claas.dev/configuration`: Shared oxlint, oxfmt, and TypeScript settings.
- `@claas.dev/guidelines`: Shared coding guidelines and `claas-dev-guidelines sync`.
- `@types/node`: TypeScript types for Node APIs used in build scripts and configuration files.
- `oxfmt`: Code formatter configured through `@claas.dev/configuration/oxfmt`.
- `oxlint`: Fast linter running the shared `@claas.dev/oxlint-plugin` rules.
- `oxlint-tsgolint`: Type-aware rule backend required by `@claas.dev/configuration/oxlint`.
- `typescript`: TypeScript compiler for type-checking the workspace.
- `vitest`: Test runner for unit tests of the pure core modules.

## Tab Archive ([`extensions/tab-archive/package.json`](../extensions/tab-archive/package.json))

- `@types/firefox-webext-browser`: TypeScript definitions for the Firefox / Zen WebExtensions `browser.*` API.
- `web-ext`: Mozilla's official CLI for linting the extension manifest/package and signing unlisted `.xpi` releases through AMO.
