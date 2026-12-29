import { lookup as dnsLookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, type LookupFunction, isIP } from "node:net";
import { normaliseUrl } from "./detector/identifiers";
import type { LinkLookup } from "./detector/links";

/**
 * Opens links from the server to see which website they end on. The links come from strangers, so this
 * only ever connects to public addresses on the normal web ports, sends nothing about the student, and
 * follows a few redirects for a few seconds. The page itself is never shown or saved.
 */
const MAX_LINKS = 5;
const MAX_REDIRECTS = 5;
const MAX_BYTES = 64 * 1024;
const TOTAL_MS = 4_500;

const PRIVATE = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) PRIVATE.addSubnet(address, prefix, "ipv4");
const PUBLIC_V6 = new BlockList();
PUBLIC_V6.addSubnet("2000::", 3, "ipv6");
// Inside the public range, but these can carry a private IPv4 address or are not real websites.
const TUNNEL_V6 = new BlockList();
for (const [address, prefix] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]] as const) TUNNEL_V6.addSubnet(address, prefix, "ipv6");

export function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return !PRIVATE.check(address, "ipv4");
  return version === 6 && PUBLIC_V6.check(address, "ipv6") && !TUNNEL_V6.check(address, "ipv6");
}

/** Names set aside for examples and private networks. They can never be real websites, so there is nothing to look up. */
const RESERVED = /(?:^|\.)(?:example|test|invalid|localhost|local|internal|lan|home|arpa|onion)$|(?:^|\.)example\.(?:com|net|org)$/;

/** Null when we must not open this address. */
export function safeTarget(raw: string, base?: string): URL | null {
  if (!URL.canParse(raw, base)) return null;
  const url = new URL(raw, base);
  const host = url.hostname.replace(/\.$/, "");
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return null;
  // Addresses written as numbers skip the name lookup below, and no genuine employer uses them.
  if (host.startsWith("[") || isIP(host) || !host.includes(".") || RESERVED.test(host)) return null;
  return url;
}

/** Checks the address we are about to connect to, so a name cannot point at one thing now and another a moment later. */
const publicOnly: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    // Some networks add a private translation address next to the real one. Only public ones are ever used.
    const allowed = addresses.filter(({ address }) => isPublicAddress(address));
    const first = allowed[0];
    if (!first) return callback(Object.assign(new Error("Address not allowed"), { code: "ENOTALLOWED" }), "", 0);
    if (options.all) return callback(null, allowed);
    callback(null, first.address, first.family);
  });
};

export interface Page {
  status: number;
  location?: string;
  body: string;
}
export type Fetcher = (url: URL, signal: AbortSignal) => Promise<Page>;

const openPage: Fetcher = (url, signal) =>
  new Promise((resolve, reject) => {
    const request = (url.protocol === "https:" ? https : http).get(
      url,
      { lookup: publicOnly, signal, agent: false, maxHeaderSize: 16 * 1024, headers: { "user-agent": "Mozilla/5.0 (compatible; LinkCheck/1.0)", accept: "text/html", "accept-encoding": "identity" } },
      (response) => {
        const status = response.statusCode ?? 0;
        const { location } = response.headers;
        let body = "";
        const finish = () => {
          resolve({ status, location, body });
          response.destroy();
        };
        if ((status >= 300 && status < 400) || !/html/i.test(response.headers["content-type"] ?? "")) return finish();
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => {
          body += chunk;
          if (body.length >= MAX_BYTES) finish();
        });
        response.on("end", finish);
        response.on("error", reject);
      },
    );
    request.on("error", reject);
  });

/** Some pages forward visitors from inside the page. */
export function pageRedirect(html: string): string | null {
  const tag = /<meta\b[^>]{0,200}http-equiv\s*=\s*["']?refresh["']?[^>]{0,2000}>/i.exec(html.slice(0, MAX_BYTES))?.[0];
  return tag ? (/url\s*=\s*['"]?([^'">\s]+)/i.exec(tag)?.[1]?.replace(/&amp;/g, "&") ?? null) : null;
}

const codeOf = (problem: unknown) => (problem as { code?: string } | null)?.code;

async function follow(link: string, fetcher: Fetcher, signal: AbortSignal): Promise<LinkLookup> {
  const unknown: LinkLookup = { url: link, outcome: "unknown" };
  let target = safeTarget(`https://${link}`);
  if (!target) return unknown;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let page: Page;
    try {
      page = await fetcher(target, signal);
    } catch (problem) {
      // Only a name that does not exist counts. A slow or broken site proves nothing.
      if (codeOf(problem) === "ENOTFOUND") return hop === 0 ? { url: link, outcome: "missing" } : unknown;
      if (hop > 0 || target.protocol === "http:" || signal.aborted || codeOf(problem) === "ENOTALLOWED") return unknown;
      target = new URL(`http://${link}`);
      continue;
    }
    const next = page.status >= 300 && page.status < 400 ? page.location : pageRedirect(page.body);
    if (!next) {
      const finalUrl = normaliseUrl(target.href);
      return finalUrl ? { url: link, outcome: "opened", finalUrl } : unknown;
    }
    target = safeTarget(next, target.href);
    if (!target) return unknown;
  }
  return unknown;
}

/** Never throws, so a strange link cannot stop a check. Nothing is logged, because links come from private messages. */
export async function lookUpLinks(links: string[], fetcher: Fetcher = openPage, totalMs = TOTAL_MS): Promise<LinkLookup[]> {
  const signal = AbortSignal.timeout(totalMs);
  const stopped = (url: string) => new Promise<LinkLookup>((resolve) => signal.addEventListener("abort", () => resolve({ url, outcome: "unknown" }), { once: true }));
  return Promise.all(links.slice(0, MAX_LINKS).map((link) => Promise.race([follow(link, fetcher, signal).catch((): LinkLookup => ({ url: link, outcome: "unknown" })), stopped(link)])));
}
