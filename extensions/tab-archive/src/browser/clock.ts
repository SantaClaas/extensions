/**
 * Reads the current wall-clock instant in epoch milliseconds using Firefox / Zen's native
 * `Temporal` API (available since Firefox 139).
 */
export function readNow(): number {
  return Temporal.Now.instant().epochMilliseconds;
}
