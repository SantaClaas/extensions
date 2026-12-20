export const MINUTE_MILLISECONDS = 60_000;
export const HOUR_MILLISECONDS = 60 * MINUTE_MILLISECONDS;
export const DAY_MILLISECONDS = 24 * HOUR_MILLISECONDS;

/**
 * Formats how long ago `timestamp` occurred relative to `now` for compact UI labels.
 *
 * @param {number} timestamp - Past instant in epoch milliseconds.
 * @param {number} now - Current instant in epoch milliseconds.
 * @returns {string} Compact relative time label.
 */
export function formatElapsed(timestamp, now) {
  const elapsed = Math.max(0, now - timestamp);

  if (elapsed < MINUTE_MILLISECONDS) {
    return "just now";
  }

  if (elapsed < HOUR_MILLISECONDS) {
    const minutes = Math.floor(elapsed / MINUTE_MILLISECONDS);

    return `${String(minutes)} min ago`;
  }

  if (elapsed < DAY_MILLISECONDS) {
    const hours = Math.floor(elapsed / HOUR_MILLISECONDS);

    return `${String(hours)} h ago`;
  }

  const days = Math.floor(elapsed / DAY_MILLISECONDS);

  return `${String(days)} d ago`;
}
