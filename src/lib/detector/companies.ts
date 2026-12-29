/** Well-known company names, used to spot imitation links and fake recruiters. */

interface KnownCompany {
  name: string;
  /** Lowercase word used in domains and text. */
  brand: string;
  /** Official domains besides brand.com, brand.in, brand.co.in, brand.org and brand.net. */
  domains?: string[];
}

export const KNOWN_COMPANIES: KnownCompany[] = [
  { name: "Tata", brand: "tata", domains: ["tatamotors.com", "tatasteel.com", "tatapower.com", "tatadigital.com"] },
  { name: "TCS", brand: "tcs", domains: ["tcsion.com"] },
  { name: "Infosys", brand: "infosys", domains: ["infosysbpm.com"] },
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
  if (HIRING_PLATFORMS.some((platform) => isUnder(host, platform))) return null;
  for (const { brand, domains = [] } of KNOWN_COMPANIES) {
    const official = [...["com", "in", "co.in", "org", "net"].map((tld) => `${brand}.${tld}`), ...domains];
    if (official.some((domain) => isUnder(host, domain))) return null;
  }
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
