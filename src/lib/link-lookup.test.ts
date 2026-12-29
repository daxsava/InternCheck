import { describe, expect, it } from "vitest";
import { type Page, isPublicAddress, lookUpLinks, pageRedirect, safeTarget } from "./link-lookup";

const fail = (code: string) => Object.assign(new Error(code), { code });
const web = (pages: Record<string, Partial<Page> | Error>) => async (url: URL) => {
  const page = pages[url.href] ?? fail("ENOTFOUND");
  if (page instanceof Error) throw page;
  return { status: 200, body: "", ...page };
};
const one = async (link: string, pages: Record<string, Partial<Page> | Error>) => (await lookUpLinks([link], web(pages)))[0];

describe("addresses we may open", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "::ffff:127.0.0.1", "fd00::1", "fe80::1", "64:ff9b::7f00:1", "2002:7f00:1::", "not an address"])("refuses %s", (ip) => expect(isPublicAddress(ip)).toBe(false));
  it.each(["8.8.8.8", "2606:4700::1111"])("allows %s", (ip) => expect(isPublicAddress(ip)).toBe(true));
  it.each(["http://127.0.0.1", "http://2130706433", "http://0x7f.1", "http://[::1]/", "http://localhost", "http://a.internal", "http://site.com:8080", "http://user:pw@site.com", "file:///etc/passwd", "javascript:alert(1)", "https://quickhire.example", "http://intranet"])("refuses to open %s", (url) =>
    expect(safeTarget(url)).toBeNull(),
  );
  it("opens normal sites", () => expect(safeTarget("https://career.infosys.com/jobs")?.hostname).toBe("career.infosys.com"));
});

describe("following links", () => {
  it("reports the last page", async () => {
    const pages = { "https://bit.ly/a": { status: 301, location: "https://mid.com/" }, "https://mid.com/": { body: '<meta http-equiv="refresh" content="0; url=/next">' }, "https://mid.com/next": { status: 302, location: "//end.xyz/form?id=1" }, "https://end.xyz/form?id=1": {} };
    expect(await one("bit.ly/a", pages)).toEqual({ url: "bit.ly/a", outcome: "opened", finalUrl: "end.xyz/form" });
  });
  it("stops at a redirect to a private address", async () => {
    expect(await one("a.com", { "https://a.com/": { status: 302, location: "http://169.254.169.254/latest" } })).toEqual({ url: "a.com", outcome: "unknown" });
  });
  it("tells a missing site from a broken one", async () => {
    expect((await one("gone.in", {}))?.outcome).toBe("missing");
    expect((await one("slow.in", { "https://slow.in/": fail("ECONNRESET"), "http://slow.in/": fail("ECONNRESET") }))?.outcome).toBe("unknown");
    expect((await one("old.in", { "https://old.in/": fail("ECONNREFUSED"), "http://old.in/": {} }))?.outcome).toBe("opened");
  });
  it("gives up on endless redirects and slow sites", async () => {
    expect((await one("loop.com", { "https://loop.com/": { status: 302, location: "https://loop.com/" } }))?.outcome).toBe("unknown");
    expect(await lookUpLinks(["slow.com"], () => new Promise(() => {}), 50)).toEqual([{ url: "slow.com", outcome: "unknown" }]);
  });
  it("opens at most five links", async () => expect(await lookUpLinks(Array.from({ length: 9 }, (_, i) => `a${i}.com`), web({}))).toHaveLength(5));
});

it("reads a redirect inside a page", () => {
  expect(pageRedirect(`<META HTTP-EQUIV='refresh' CONTENT="0;URL='https://x.com/a?b=1&amp;c=2'">`)).toBe("https://x.com/a?b=1&c=2");
  expect(pageRedirect("<p>url=https://x.com</p>")).toBeNull();
});
