import { describe, expect, it } from "vitest";
import { extractHostname, isMatch, isProtected, normalize } from "./index.js";

describe("domain.normalize", () => {
  it("normalizes plain hostnames and URLs", () => {
    expect(normalize("  GitHub.COM ")).toBe("github.com");
    expect(normalize("https://Mail.Google.com/mail/u/0/#inbox")).toBe("mail.google.com");
    expect(normalize("*.example.org:8443/path")).toBe("example.org");
    expect(normalize(".docs.zen-browser.app.")).toBe("docs.zen-browser.app");
    expect(normalize("localhost:3000")).toBe("localhost");
  });

  it("converts non-ASCII domains to the punycode form tab URLs have", () => {
    expect(normalize("münchen.de")).toBe("xn--mnchen-3ya.de");
    expect(normalize("https://München.de/")).toBe("xn--mnchen-3ya.de");
    expect(normalize("*.bücher.example")).toBe("xn--bcher-kva.example");
  });

  it("rejects empty and invalid domains", () => {
    expect(normalize("")).toBeUndefined();
    expect(normalize("   ")).toBeUndefined();
    expect(normalize("not a domain")).toBeUndefined();
    expect(normalize("-invalid.com")).toBeUndefined();
    expect(normalize("invalid-.com")).toBeUndefined();
    expect(normalize("http://")).toBeUndefined();
    expect(normalize("*.")).toBeUndefined();
    expect(normalize("...")).toBeUndefined();
  });
});

describe("domain.extractHostname", () => {
  it("extracts lowercase hostnames from web URLs", () => {
    expect(extractHostname("https://Docs.GitHub.com/en")).toBe("docs.github.com");
    expect(extractHostname("http://localhost:3000/test")).toBe("localhost");
  });

  it("returns undefined for URLs without hostnames or invalid URLs", () => {
    expect(extractHostname("about:config")).toBeUndefined();
    expect(extractHostname("not-a-url")).toBeUndefined();
  });
});

describe("domain.isMatch and domain.isProtected", () => {
  it("matches exact domains and subdomains without suffix false positives", () => {
    expect(isMatch("github.com", "github.com")).toBe(true);
    expect(isMatch("docs.github.com", "github.com")).toBe(true);
    expect(isMatch("notgithub.com", "github.com")).toBe(false);
  });

  it("checks whether a URL is protected by any configured domain", () => {
    const protectedDomains = ["mail.google.com", "github.com"];

    expect(isProtected("https://mail.google.com/mail/u/0/", protectedDomains)).toBe(true);
    expect(isProtected("https://gist.github.com/user", protectedDomains)).toBe(true);
    expect(isProtected("https://calendar.google.com/", protectedDomains)).toBe(false);
    expect(isProtected("about:preferences", protectedDomains)).toBe(false);
  });
});
