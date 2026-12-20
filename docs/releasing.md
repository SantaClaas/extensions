# Releasing an Extension

Extensions are signed through Mozilla Add-ons (AMO) on the **unlisted** channel so they can be permanently installed in Zen Browser (and Firefox) without being publicly listed.

## One-time GitHub setup

1. Generate a JWT issuer and secret at [Mozilla Add-ons Developer Hub](https://addons.mozilla.org/developers/addon/api/key/).
2. In this repository's GitHub settings (**Settings → Environments**), create an environment named `amo`:
   - Under **Deployment branches and tags**, select **Selected branches and tags** and add the tag pattern `tab-archive-v*`.
   - Optionally enable **Required reviewers** and add yourself so every signing run waits for manual approval before AMO credentials are exposed.
   - Add two **Environment secrets**:
     - `AMO_JWT_ISSUER`: the JWT issuer from AMO.
     - `AMO_JWT_SECRET`: the JWT secret from AMO.

Keeping these secrets inside the `amo` environment (instead of repository-wide secrets) ensures pull requests and unverified branches can never access them.

## Cutting a release of Tab Archive

1. Bump `"version"` in both [`extensions/tab-archive/manifest.json`](../extensions/tab-archive/manifest.json) and [`extensions/tab-archive/package.json`](../extensions/tab-archive/package.json) to the new version (for example, `0.1.0` → `0.1.1`). AMO rejects re-signing an already-signed version number.
2. Commit and push to `main`.
3. Create and push the matching tag:
   ```bash
   git tag tab-archive-v0.1.0
   git push origin tab-archive-v0.1.0
   ```
4. [`.github/workflows/release-tab-archive.yml`](../.github/workflows/release-tab-archive.yml) runs in two isolated jobs:
   - `verify` checks that the tag matches both version fields and runs formatting, linting (`oxlint` + `web-ext lint`), typechecking, and unit tests without any secrets.
   - `sign-and-release` (inside the `amo` environment, with no pnpm cache) signs the unlisted `.xpi` through AMO, computes `SHA256SUMS.txt`, and publishes a GitHub Release with both files attached.

## Installing permanently in Zen Browser

1. Download the signed `.xpi` file from the GitHub Release.
2. Drag and drop the `.xpi` onto a Zen Browser window, or open `about:addons` → gear icon → **Install Add-on From File…**.
3. The extension stays installed across browser restarts.
