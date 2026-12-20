import configuration from "@claas.dev/configuration/oxfmt";
import { defineConfig } from "oxfmt";

export default defineConfig({
  ...configuration,
  ignorePatterns: [...configuration.ignorePatterns, "**/dist/**"],
});
