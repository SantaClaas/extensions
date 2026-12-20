const MAX_HOSTNAME_LENGTH = 253;
const HOSTNAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/u;

/**
 * Turns user input (a hostname, a `*.` wildcard, or a URL with a path or port) into the
 * normalized lowercase hostname a tab URL would have, or `undefined` if it is not a valid domain.
 * Non-ASCII domains become their ASCII (punycode) form through `URL`, which is the form
 * `URL.hostname` gives for open tabs, so `münchen.de` matches tabs on `xn--mnchen-3ya.de`.
 *
 * @param {string} raw - Raw domain or URL entered by the user.
 * @returns {string | undefined} Normalized lowercase hostname, or `undefined` when invalid.
 */
export function normalize(raw) {
  let candidate = raw.trim().toLowerCase();

  if (candidate.startsWith("*.")) {
    candidate = candidate.slice(2);
  }

  if (!candidate.includes("://")) {
    candidate = `https://${candidate.replaceAll(/^\.+/gu, "")}`;
  }

  const parsed = URL.parse(candidate);

  if (parsed === null) {
    return undefined;
  }

  const hostname = parsed.hostname.replaceAll(/^\.+|\.+$/gu, "");

  if (hostname.length === 0 || hostname.length > MAX_HOSTNAME_LENGTH) {
    return undefined;
  }

  if (!HOSTNAME_PATTERN.test(hostname)) {
    return undefined;
  }

  return hostname;
}

/**
 * Extracts the lowercase hostname from a URL string, or `undefined` if the URL cannot be parsed
 * or has no hostname.
 *
 * @param {string} url - Tab or entry URL to parse.
 * @returns {string | undefined} Lowercase hostname, or `undefined` when unavailable.
 */
export function extractHostname(url) {
  const parsed = URL.parse(url);

  if (parsed === null || parsed.hostname.length === 0) {
    return undefined;
  }

  return parsed.hostname.toLowerCase();
}

/**
 * Reports whether `hostname` matches a normalized protected `pattern` directly or as a subdomain.
 *
 * @param {string} hostname - Hostname to test.
 * @param {string} pattern - Normalized protected domain.
 * @returns {boolean} True when `hostname` equals `pattern` or is a subdomain of it.
 */
export function isMatch(hostname, pattern) {
  const normalizedHost = hostname.toLowerCase();

  if (normalizedHost === pattern) {
    return true;
  }

  return normalizedHost.endsWith(`.${pattern}`);
}

/**
 * Reports whether a tab URL's hostname matches any entry in `domains`.
 *
 * @param {string} url - Tab URL to inspect.
 * @param {readonly string[]} domains - Normalized protected domains.
 * @returns {boolean} True when the URL belongs to a protected domain.
 */
export function isProtected(url, domains) {
  const hostname = extractHostname(url);

  if (hostname === undefined) {
    return false;
  }

  for (const pattern of domains) {
    if (isMatch(hostname, pattern)) {
      return true;
    }
  }

  return false;
}
