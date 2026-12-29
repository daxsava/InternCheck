import { describe, expect, it } from "vitest";
import { companiesHiring } from "./companies";
import { checkMessages, checkPost } from "./decide";
import { type LinkLookup, applyLinkFits, hostNamesCompany, judgeLinks, siteOf } from "./links";

const opened = (url: string, finalUrl = url): LinkLookup => ({ url, outcome: "opened", finalUrl });
const verdict = (text: string, url: string, lookup?: LinkLookup) => judgeLinks([url], text, undefined, lookup ? [lookup] : [])[0]!;
const INFOSYS = "Infosys has launched its internships for 2027 students. Apply now.";

describe("companies a text says are hiring", () => {
  it.each([INFOSYS, "Infosys have launched its internships", "Internship at Infosys", "You are selected for the internship program at Infosys", "Infosys is hiring interns", "Infosys Ltd off-campus drive 2027", "Welcome to Infosys", "Infosys internship 2027"])("finds it in: %s", (text) =>
    expect(companiesHiring(text)).toEqual(["Infosys"]),
  );
  it.each(["You will learn from a mentor from Google", "Our clients include Infosys and Wipro", "Experience with Google Sheets internship", "Build dashboards on Amazon data", "Apply at https://infosys-jobs.example", "Mail hr@infosys.com", "Our founder left Microsoft in 2019"])("ignores: %s", (text) =>
    expect(companiesHiring(text)).toEqual([]),
  );
  it("uses only the company field for a post", () => {
    expect(companiesHiring(INFOSYS, "GreenVolt")).toEqual([]);
    expect(companiesHiring("", "Infosys Limited")).toEqual(["Infosys"]);
  });
});

describe("links and companies", () => {
  it("accepts the company's own site", () => expect(verdict(INFOSYS, "career.infosys.com/jobs").verdict).toBe("official"));
  it.each(["student-offers.example/infosys", "infosys.com.jobs-apply.xyz", "infosys-careers.xyz", "forms.gle/abc"])("flags %s", (url) => expect(verdict(INFOSYS, url).verdict).toBe("mismatch"));
  it("judges the place a link leads to", () => {
    expect(verdict(INFOSYS, "bit.ly/abc", opened("bit.ly/abc", "career.infosys.com/jobs")).verdict).toBe("official");
    expect(verdict(INFOSYS, "infosys.com/go", opened("infosys.com/go", "win-prizes.xyz"))).toMatchObject({ verdict: "mismatch", leadsTo: "win-prizes.xyz" });
  });
  it("notices a link that opens a different website", () => {
    expect(verdict("Apply here", "greenvolt.in", opened("greenvolt.in", "win-prizes.xyz")).verdict).toBe("elsewhere");
    expect(verdict("Apply here", "greenvolt.in", opened("greenvolt.in", "www2.greenvolt.com")).verdict).toBe("neutral");
    expect(verdict("Apply here", "greenvolt.in", opened("greenvolt.in", "greenvolt.myworkdayjobs.com")).verdict).toBe("neutral");
  });
  it("leaves job sites alone", () => expect(verdict(INFOSYS, "linkedin.com/jobs/1").verdict).toBe("neutral"));
  it("says when a website doesn't exist", () => expect(verdict("Apply", "gone.in", { url: "gone.in", outcome: "missing" }).verdict).toBe("missing"));
});

it("groups addresses into websites", () => {
  expect([siteOf("careers.infosys.com"), siteOf("jobs.tcs.co.in"), siteOf("infosys.com.jobs.xyz")]).toEqual(["infosys.com", "tcs.co.in", "jobs.xyz"]);
});

it("matches a company name with a web address", () => {
  expect(hostNamesCompany("careers.nimbusledger.example", "Nimbus Ledger Labs")).toBe(true);
  expect(hostNamesCompany("green-volt.in", "GreenVolt Analytics")).toBe(true);
  expect(hostNamesCompany("best-jobs.example", "GreenVolt Analytics")).toBe(false);
});

it("spots an Apply link that gives no hint of the company", () => {
  expect(applyLinkFits("https://www.greenvolt.example/apply", "GreenVolt Analytics")).toBe(true);
  expect(applyLinkFits("https://internshala.com/x", "GreenVolt Analytics")).toBe(true);
  expect(applyLinkFits("https://nextstep.tcs.com", "Tata Consultancy")).toBe(true);
  expect(applyLinkFits("https://best-jobs.example", "GreenVolt Analytics")).toBe(false);
});

describe("effect on the result", () => {
  const ids = (check: { reasons: { id: string }[] }) => check.reasons.map(({ id }) => id);
  it("warns about a message naming Infosys with another website", () => {
    const check = checkMessages([INFOSYS, "The link is https://student-offers.example/apply"]);
    expect(check.result).toBe("MIGHT_BE_SCAM");
    expect(ids(check)).toContain("company_link_mismatch");
  });
  it("does not warn about the company's own link", () => {
    expect(ids(checkMessages([`${INFOSYS} https://career.infosys.com`])).filter((id) => id.includes("link"))).toEqual([]);
  });
  it("gives one reason, not two, for an imitation", () => {
    expect(ids(checkMessages([`${INFOSYS} https://infosys-careers.xyz`])).filter((id) => id.includes("link"))).toEqual(["imitation_link"]);
  });
  it("covers posts too", () => {
    const post = { company: "Infosys", role: "Intern", description: "Work with a team on web pages.", stipend: "₹10,000/month", contact: "", applicationLink: "https://apply-now.example/form", chargesFee: "no" as const };
    expect(ids(checkPost(post))).toContain("company_link_mismatch");
    expect(ids(checkPost({ ...post, company: "Apply Now Labs" }))).not.toContain("company_link_mismatch");
    expect(ids(checkPost({ ...post, company: "GreenVolt", applicationLink: "https://gone.in" }, [], [{ url: "gone.in", outcome: "missing" }]))).toContain("link_missing");
  });
});
