import configuration from "@claas.dev/configuration/oxlint";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [configuration],
  env: { browser: true, node: true },
  ignorePatterns: ["**/dist/**"],
});
