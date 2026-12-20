# extensions

Browser extensions built following the shared guidelines from [`SantaClaas/claas.dev`](https://github.com/SantaClaas/claas.dev) (synced into [`docs/guidelines/principles.md`](docs/guidelines/principles.md)).

## Extensions

- **Tab Archive** ([`extensions/tab-archive/`](extensions/tab-archive/)): Arc-style automatic tab archiving for Zen Browser and Firefox. See [`extensions/tab-archive/docs/spec.md`](extensions/tab-archive/docs/spec.md) and [`extensions/tab-archive/docs/glossary.md`](extensions/tab-archive/docs/glossary.md).

## Development

```bash
pnpm install
pnpm build
pnpm test
pnpm lint
pnpm format:check
pnpm typecheck
```

## Loading Tab Archive in Zen Browser

1. Run `pnpm build`.
2. Open `about:debugging#/runtime/this-firefox` in Zen Browser.
3. Click **Load Temporary Add-on…** and select `extensions/tab-archive/dist/manifest.json`.
