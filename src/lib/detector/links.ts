/** Decides whether a link fits the company a message names. Works from words and known websites, with no outside service. */

import { companiesHiring, imitatedCompany, isHiringPlatform, isJobBoard, isOfficialSite, isOpenForm, isShortener, isSocialSite } from "./companies";
import { hostOf } from "./identifiers";

/** What happened when our server opened a link. */
export interface LinkLookup {
  /** Normalised link, as found in the text. */
  url: string;
  outcome: "opened" | "missing" | "unknown";
  /** Host and path of the page it ended on. Set only when it opened. */
  finalUrl?: string;
}

export type LinkVerdict = "official" | "mismatch" | "elsewhere" | "missing" | "caution" | "neutral";

export interface LinkReport {
  url: string;
  host: string;
  /** Where it leads, when that is a different website. */
  leadsTo: string | null;
  verdict: LinkVerdict;
  /** Plain-English explanation, safe to show to students. */
  note: string;
  /** Company named in the text that the link does not belong to. */
  company: string | null;
}

const SECOND_LEVEL = /^(?:co|com|gov|ac|org|net|edu|res|nic)\.[a-z]{2}$/;

/** "careers.infosys.com" and "infosys.com" are one website; "infosys.com.jobs.xyz" is another. */
export function siteOf(host: string): string {
  const labels = host.split(".");
  const size = SECOND_LEVEL.test(labels.slice(-2).join(".")) ? 3 : 2;
  return labels.slice(-size).join(".");
}

const siteName = (host: string) => siteOf(host).split(".")[0] ?? "";

/** The same business often uses greenvolt.in and greenvolt.com. */
function sameBusiness(a: string, b: string): boolean {
  if (siteOf(a) === siteOf(b)) return true;
  const [one, two] = [siteName(a), siteName(b)];
  return one.length >= 4 && two.length >= 4 && (one.includes(two) || two.includes(one));
}

const GENERIC_WORDS = new Set([
  "the", "and", "pvt", "ltd", "limited", "private", "llp", "inc", "india", "company", "group", "global", "labs", "studio", "works", "tech",
  "technologies", "technology", "solutions", "services", "software", "systems", "careers", "foundation", "digital", "consulting",
]);

/** Whether the web address contains a distinctive word, or the initials, of the company name. */
export function hostNamesCompany(host: string, company: string): boolean {
  const words = company.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);
  const name = siteOf(host).split(".")[0]!.replace(/-/g, "");
  const initials = words.map((word) => word[0]).join("");
  return words.some((word) => word.length >= 3 && !GENERIC_WORDS.has(word) && name.includes(word)) || (initials.length >= 3 && name === initials);
}

/** For the Apply button: false only when the address gives no hint of the company and isn't a hiring website. */
export function applyLinkFits(link: string, company: string): boolean {
  if (!URL.canParse(link)) return false;
  const host = new URL(link).hostname.replace(/^www\./, "");
  return hostNamesCompany(host, company) || isHiringPlatform(host) || isJobBoard(host) || companiesHiring("", company).some((name) => isOfficialSite(host, name));
}

function judge(url: string, companies: string[], lookup: LinkLookup | undefined): LinkReport {
  const host = hostOf(url);
  const end = lookup?.outcome === "opened" && lookup.finalUrl ? lookup.finalUrl : url;
  const endHost = hostOf(end);
  const moved = siteOf(endHost) !== siteOf(host);
  const report = (verdict: LinkVerdict, note: string, company: string | null = null): LinkReport => ({ url, host, leadsTo: moved ? endHost : null, verdict, note, company });

  if (lookup?.outcome === "missing") return report("missing", "This website doesn't exist. Check the spelling, or treat the message with suspicion.");
  if (isShortener(endHost)) return report("caution", "A short link that hides where it goes. We couldn't find out where it leads.");

  const named = companies.join(" or ");
  if (isOpenForm(end)) {
    return named
      ? report("mismatch", `This is a form anyone can create, not a known ${named} website.`, named)
      : report("caution", "This is a form anyone can create, so it doesn't prove who is asking.");
  }
  const owner = companies.find((company) => isOfficialSite(endHost, company));
  if (owner) return report("official", `This is a known ${owner} website. The message itself could still be fake.`);
  if (isHiringPlatform(endHost) || isJobBoard(endHost)) return report("neutral", "This is a hiring website used by many companies. Check the company's page there.");
  if (isSocialSite(endHost)) return report("neutral", "This is a social or meeting website, not a company's own site.");

  const imitated = imitatedCompany(endHost);
  if (imitated) return report("mismatch", `It uses the name ${imitated}, but it is not a known ${imitated} website.`, imitated);
  if (named) return report("mismatch", `The message names ${named}, but this is not a known ${named} website.`, named);
  if (moved && !isShortener(host) && !sameBusiness(host, endHost)) return report("elsewhere", `It says ${host}, but it opens ${endHost}, a different website.`);
  if (lookup?.outcome === "opened") return report("neutral", moved ? `It opens ${endHost}. We don't know who runs it.` : "The website exists, but we don't know who runs it.");
  return report("neutral", "We couldn't open this link to check it, and we don't know who runs it.");
}

/** For a post, only the company field counts. For messages, the company is read from the text. */
export function judgeLinks(urls: string[], text: string, companyField: string | undefined, lookups: LinkLookup[] = []): LinkReport[] {
  const companies = companiesHiring(text, companyField);
  return urls.map((url) => judge(url, companies, lookups.find((lookup) => lookup.url === url)));
}
