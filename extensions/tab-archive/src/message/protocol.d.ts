import type { Entry } from "../archive/entry.d.ts";
import type { Evaluation } from "../eligibility/evaluation.d.ts";
import type { Settings } from "../settings/settings.d.ts";

export interface PopupState {
  readonly settings: Settings;
  readonly entries: readonly Entry[];
  readonly evaluation: Evaluation;
  readonly now: number;
}

export type Request =
  | { readonly action: "get-state" }
  | { readonly action: "sweep-now" }
  | { readonly action: "restore-entry"; readonly entryId: string }
  | { readonly action: "remove-entry"; readonly entryId: string }
  | { readonly action: "clear-archive" }
  | { readonly action: "update-settings"; readonly settings: Settings }
  | { readonly action: "add-protected-domain"; readonly domain: string }
  | { readonly action: "remove-protected-domain"; readonly domain: string };
