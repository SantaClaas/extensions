/**
 * Reports whether `value` is a plain object whose properties can be read by key, as stored data
 * and messages arrive.
 *
 * @param {unknown} value - Candidate value to check.
 * @returns {value is Record<string, unknown>} True when `value` is a plain object record.
 */
export function is(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
