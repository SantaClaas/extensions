import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { build } from "esbuild";

const packageRoot = path.resolve(import.meta.dirname, "..");
const distDirectory = path.join(packageRoot, "dist");

async function buildExtension(): Promise<void> {
  await rm(distDirectory, { recursive: true, force: true });
  await mkdir(distDirectory, { recursive: true });

  await build({
    entryPoints: {
      background: path.join(packageRoot, "src/background/index.ts"),
      popup: path.join(packageRoot, "src/popup/index.ts"),
    },
    bundle: true,
    format: "esm",
    target: "firefox139",
    outdir: distDirectory,
    sourcemap: false,
  });

  await Promise.all([
    cp(path.join(packageRoot, "manifest.json"), path.join(distDirectory, "manifest.json")),
    cp(path.join(packageRoot, "src/popup/popup.html"), path.join(distDirectory, "popup.html")),
    cp(path.join(packageRoot, "src/popup/popup.css"), path.join(distDirectory, "popup.css")),
    cp(path.join(packageRoot, "icons"), path.join(distDirectory, "icons"), { recursive: true }),
  ]);
}

await buildExtension();
