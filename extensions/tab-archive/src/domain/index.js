const MAX_HOSTNAME_LENGTH = 253;
const HOSTNAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/u;

/**
 * Strips protocol, wildcard prefix, path, port, and surrounding dots from user input, returning a
 * normalized lowercase hostname or `undefined` if the input is not a valid domain.
 *
 * @param {string} raw - Raw domain or URL entered by the user.
 * @returns {string | undefined} Normalized lowercase hostname, or `undefined` when invalid.
 */
export function normalize(raw) {
  let candidate = raw.trim().toLowerCase();

  if (candidate.length === 0) {
    return undefined;
  }

  if (candidate.includes("://")) {
    const parsed = URL.parse(candidate);

    if (parsed === null) {
      return undefined;
    }

    candidate = parsed.hostname.toLowerCase();
  }

  if (candidate.startsWith("*.")) {
    candidate = candidate.slice(2);
  }

  const slashIndex = candidate.indexOf("/");

  if (slashIndex !== -1) {
    candidate = candidate.slice(0, slashIndex);
  }

  const colonIndex = candidate.indexOf(":");

  if (colonIndex !== -1) {
    candidate = candidate.slice(0, colonIndex);
  }

  candidate = candidate.replaceAll(/^\.+|\.+$/gu, "");

  if (candidate.length === 0 || candidate.length > MAX_HOSTNAME_LENGTH) {
    return undefined;
  }

  if (!HOSTNAME_PATTERN.test(candidate)) {
    return undefined;
  }

  return candidate;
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
