/**
 * Reads the current wall-clock instant in epoch milliseconds using Firefox / Zen's native
 * `Temporal` API (available since Firefox 139).
 *
 * @returns {number} Current epoch milliseconds.
 */
export function readNow() {
  return Temporal.Now.instant().epochMilliseconds;
}
