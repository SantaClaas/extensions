export type InactivityLimit = "12h" | "24h" | "7d" | "30d" | "off";

export interface Settings {
  readonly inactivityLimit: InactivityLimit;
  readonly retentionLimit: number;
  readonly protectedDomains: readonly string[];
}
