# extensions

Browser extensions built following the shared guidelines from [`SantaClaas/claas.dev`](https://github.com/SantaClaas/claas.dev) (synced into [`docs/guidelines/principles.md`](docs/guidelines/principles.md)).

## Extensions

- **Tab Archive** ([`extensions/tab-archive/`](extensions/tab-archive/)): Arc-style automatic tab archiving for Zen Browser and Firefox. See [`extensions/tab-archive/docs/spec.md`](extensions/tab-archive/docs/spec.md) and [`extensions/tab-archive/docs/glossary.md`](extensions/tab-archive/docs/glossary.md).

## Development

```bash
pnpm install
pnpm test
pnpm lint
pnpm format:check
pnpm typecheck
```

## Loading Tab Archive in Zen Browser

### Temporary (from source)

No build step is required.

1. Open `about:debugging#/runtime/this-firefox` in Zen Browser.
2. Click **Load Temporary Add-on…** and select `extensions/tab-archive/manifest.json`.

### Permanent (signed unlisted `.xpi`)

See [`docs/releasing.md`](docs/releasing.md) for the automated AMO signing workflow and permanent installation instructions.
