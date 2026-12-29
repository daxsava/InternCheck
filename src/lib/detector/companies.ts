/** Well-known company names, used to spot imitation links and fake recruiters. */

interface KnownCompany {
  name: string;
  /** Lowercase word used in domains and text. */
  brand: string;
  /** Official domains besides brand.com, brand.in, brand.co.in, brand.org and brand.net. */
  domains?: string[];
}

export const KNOWN_COMPANIES: KnownCompany[] = [
  { name: "Tata", brand: "tata", domains: ["tatamotors.com", "tatasteel.com", "tatapower.com", "tatadigital.com", "tataelxsi.com", "tatacommunications.com", "tcs.com"] },
  { name: "TCS", brand: "tcs", domains: ["tcsion.com", "tata.com"] },
  { name: "Infosys", brand: "infosys", domains: ["infosysbpm.com", "infyspringboard.onwingspan.com"] },
  { name: "Wipro", brand: "wipro" },
  { name: "HCL", brand: "hcl", domains: ["hcltech.com"] },
  { name: "Accenture", brand: "accenture" },
  { name: "Cognizant", brand: "cognizant" },
  { name: "Capgemini", brand: "capgemini" },
  { name: "Deloitte", brand: "deloitte" },
  { name: "KPMG", brand: "kpmg" },
  { name: "PwC", brand: "pwc" },
  { name: "Genpact", brand: "genpact" },
  { name: "Google", brand: "google", domains: ["googleapis.com", "withgoogle.com", "forms.gle"] },
  { name: "Microsoft", brand: "microsoft", domains: ["microsoftonline.com"] },
  { name: "Amazon", brand: "amazon", domains: ["amazon.jobs", "amazonaws.com"] },
  { name: "Flipkart", brand: "flipkart", domains: ["flipkartcareers.com"] },
  { name: "IBM", brand: "ibm" },
  { name: "Adobe", brand: "adobe" },
  { name: "Reliance", brand: "reliance", domains: ["ril.com"] },
  { name: "Jio", brand: "jio" },
  { name: "Adani", brand: "adani", domains: ["adanigreenenergy.com", "adaniports.com"] },
  { name: "Larsen & Toubro", brand: "larsentoubro" },
  { name: "Mahindra", brand: "mahindra", domains: ["techmahindra.com"] },
  { name: "ONGC", brand: "ongc", domains: ["ongcindia.com"] },
  { name: "ISRO", brand: "isro", domains: ["isro.gov.in"] },
  { name: "DRDO", brand: "drdo", domains: ["drdo.gov.in"] },
  { name: "Paytm", brand: "paytm" },
  { name: "Zomato", brand: "zomato" },
  { name: "Swiggy", brand: "swiggy" },
  { name: "LinkedIn", brand: "linkedin", domains: ["lnkd.in"] },
  { name: "Internshala", brand: "internshala" },
  { name: "Unstop", brand: "unstop", domains: ["unstop.events"] },
];

/** Hiring platforms that host pages such as company.greenhouse.io. */
const HIRING_PLATFORMS = [
  "greenhouse.io", "lever.co", "workable.com", "myworkdayjobs.com", "icims.com", "eightfold.ai",
  "smartrecruiters.com", "ashbyhq.com", "oraclecloud.com", "successfactors.com", "darwinbox.in", "zohorecruit.com",
];

/** Websites where many companies advertise jobs. */
const JOB_BOARDS = [
  "linkedin.com", "internshala.com", "unstop.com", "naukri.com", "indeed.com", "foundit.in", "glassdoor.com", "glassdoor.co.in", "wellfound.com",
  "joinsuperset.com", "hackerearth.com", "hackerrank.com", "aicte-india.org", "apprenticeshipindia.gov.in", "cutshort.io", "instahyre.com",
];

const SOCIAL_SITES = [
  "facebook.com", "instagram.com", "x.com", "twitter.com", "youtube.com", "youtu.be", "wa.me", "whatsapp.com", "t.me", "telegram.me",
  "zoom.us", "meet.google.com", "teams.microsoft.com", "maps.google.com", "maps.app.goo.gl",
];

/** Matched against the host and path. Anyone can make one of these. */
const OPEN_FORM =
  /^(?:forms\.gle\/|docs\.google\.com\/forms|forms\.office\.com|forms\.microsoft\.com|(?:[a-z0-9-]+\.)?(?:typeform|jotform|surveymonkey)\.com|tally\.so|zfrmz\.(?:com|in)|(?:[a-z0-9-]+\.)?airtable\.com|sites\.google\.com)/;

const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "rb.gy", "ow.ly", "shorturl.at",
  "tiny.cc", "t.ly", "s.id", "shorturl.gg", "bitly.com", "rebrand.ly", "buff.ly", "v.gd",
]);

const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.in", "yahoo.co.in", "ymail.com", "outlook.com", "outlook.in",
  "hotmail.com", "live.com", "rediffmail.com", "rediff.com", "protonmail.com", "proton.me", "icloud.com", "aol.com",
  "mail.com", "gmx.com",
]);

const HIRING_WORD = "(?:careers?|jobs?|hiring|hr|recruit\\w*|interns?|internships?|india|offers?|official|group|login|verify|apply|placements?|drive)";

/** Products, so that "Google Sheets" or "Microsoft Excel" is not read as a company claim. */
const PRODUCT_WORD =
  "(?:sheets?|docs?|drive|forms?|meet|ads|adwords|cloud|analytics|workspace|maps|play|calendar|colab|excel|word|office|teams|azure|powerpoint|365|seller|web services|aws|pay|creative|photoshop|illustrator|xd|firefly)";

const isUnder = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

export function isShortener(host: string): boolean {
  return SHORTENERS.has(host);
}

export const isHiringPlatform = (host: string) => HIRING_PLATFORMS.some((platform) => isUnder(host, platform));
export const isJobBoard = (host: string) => JOB_BOARDS.some((board) => isUnder(host, board));
export const isSocialSite = (host: string) => SOCIAL_SITES.some((site) => isUnder(host, site));
export const isOpenForm = (hostAndPath: string) => OPEN_FORM.test(hostAndPath);

const officialDomains = ({ brand, domains = [] }: KnownCompany) => [...["com", "in", "co.in", "org", "net"].map((tld) => `${brand}.${tld}`), ...domains];

export function isOfficialSite(host: string, companyName: string): boolean {
  const company = KNOWN_COMPANIES.find(({ name }) => name === companyName);
  return company !== undefined && officialDomains(company).some((domain) => isUnder(host, domain));
}

export function isFreeEmail(email: string): boolean {
  return FREE_EMAIL_DOMAINS.has(email.split("@")[1] ?? "");
}

function isOneEditAway(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const restA = a.slice(i);
  const restB = b.slice(i);
  return restA.slice(1) === restB.slice(1) || restA.slice(1) === restB || restA === restB.slice(1);
}

/** The company a link pretends to be, or null. Never says who owns the link. */
export function imitatedCompany(host: string): string | null {
  if (isHiringPlatform(host)) return null;
  if (KNOWN_COMPANIES.some(({ name }) => isOfficialSite(host, name))) return null;
  const words = host.split(".").slice(0, -1).flatMap((label) => label.split("-"));
  for (const { name, brand } of KNOWN_COMPANIES) {
    const withHiringWord = new RegExp(`^(?:${brand}${HIRING_WORD}+|${HIRING_WORD}${brand})$`);
    for (const word of words) {
      const plain = word.replace(/0/g, "o").replace(/1/g, "l").replace(/rn/g, "m");
      if (word === brand || plain === brand || withHiringWord.test(word)) return name;
      if (brand.length >= 6 && isOneEditAway(word, brand)) return name;
    }
  }
  return null;
}

/** A well-known company the text or form claims to hire for, or null. */
export function claimedCompany(text: string, companyField = ""): string | null {
  const field = companyField.toLowerCase();
  const body = text.toLowerCase();
  for (const { name, brand } of KNOWN_COMPANIES) {
    if (new RegExp(`\\b${brand}\\b`).test(field)) return name;
    const mention = `\\b${brand}\\b(?!\\s+${PRODUCT_WORD}\\b)`;
    const claim = new RegExp(
      `\\b(?:at|with|from|by|join|joining|for|behalf of|in)\\s+(?:the\\s+)?${mention}` +
        `|${mention}\\s+(?:is\\s+hiring|hr|hiring|recruit\\w*|careers?|interns?|internships?|off[ -]?campus|talent|selection|ltd|limited|pvt|group|jobs?|technologies|india|placement)\\b`,
    );
    if (claim.test(body)) return name;
  }
  return null;
}

const OPPORTUNITY = "(?:internships?|interns?|jobs?|roles?|positions?|openings?|opportunit(?:y|ies)|offers?|offer letter|selected|shortlisted|hired|placed|placement|join|joining|apply|careers?|welcome|recruitment|hiring|team|hr)";
const LINKING_WORD = "(?:program(?:me)?|opportunit(?:y|ies)|roles?|positions?|openings?|drive|letter|now|here|today|you|your|the|an?|this|summer|winter|virtual|online|paid|free|internships?|job|work|directly)";

/**
 * The well-known companies a text says are hiring. Stricter than claimedCompany, because a genuine post may
 * mention "a mentor from Google" or "clients like Infosys". For a post, only its company field counts.
 */
export function companiesHiring(text: string, companyField?: string): string[] {
  if (companyField !== undefined) return KNOWN_COMPANIES.filter(({ brand }) => new RegExp(`\\b${brand}\\b`, "i").test(companyField)).map(({ name }) => name);
  const body = text.toLowerCase().replace(/larsen (?:&|and) toubro/g, "larsentoubro");
  return KNOWN_COMPANIES.filter(({ brand }) => {
    // Not part of a web or email address.
    const mention = `(?<![\\w@./-])${brand}(?![\\w@/-]|\\.\\w)(?!\\s+${PRODUCT_WORD}\\b)`;
    return new RegExp(
      `\\b${OPPORTUNITY}(?:\\s+${LINKING_WORD}){0,3}\\s+(?:at|with|from|by|for|in|to|of)\\s+(?:the\\s+)?${mention}|\\bjoin(?:ing)?\\s+${mention}` +
        `|${mention}(?:'s)?(?:\\s+(?:ltd|limited|pvt|technologies|india|group|company|off|campus|summer|winter|virtual|paid|free|student|hr|is|are|now|has|have|been|just|officially|recently|also|its|their|a|an|the|new|20\\d\\d)){0,5}` +
        `\\s+(?:off-campus|hiring|recruit\\w*|careers?|interns?|internships?|jobs?|selection|placements?|talent|drive|launch\\w*|announc\\w*|offer\\w*|open\\w*|start\\w*|introduc\\w*|invit\\w*|releas\\w*|team)\\b`,
    ).test(body);
  }).map(({ name }) => name);
}
