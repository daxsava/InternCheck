import { describe, expect, it } from "vitest";
import { checkMessages } from "./decide";
import { findIdentifiers } from "./identifiers";
import { runRules } from "./rules";

const ids = (text: string) => runRules({ texts: [text] }).map(({ id }) => id);

const FAKE_MICROSOFT = `From: recruitment-noidahub@microsoft-careers-india.net
Subject: Action Required: Schedule Your Final Interview for Microsoft Internship
"Dear Applicant, Your profile is shortlisted. To schedule the mandatory final round interview, please verify your background details by uploading a copy of your Aadhaar, PAN, and last semester's mark sheet to our secure portal immediately: [https://microsoft-intern-verify.info/docs](https://microsoft-intern-verify.info/docs)`;

describe("links copied with their formatting", () => {
  it("reads [link](link) as one clean link", () => {
    expect(findIdentifiers(FAKE_MICROSOFT).url).toEqual(["microsoft-intern-verify.info/docs"]);
    expect(findIdentifiers("Apply [here](https://greenvolt.example/apply).").url).toEqual(["greenvolt.example/apply"]);
    expect(findIdentifiers("[greenvolt.in/jobs](greenvolt.in/jobs)").url).toEqual(["greenvolt.in/jobs"]);
  });
  it("still keeps brackets that belong to a link", () => {
    expect(findIdentifiers("https://en.wikipedia.org/wiki/Python_(language)/history").url).toEqual(["en.wikipedia.org/wiki/Python_(language)/history"]);
  });
});

describe("a sender's address that imitates a company", () => {
  it.each(["hr@microsoft-careers-india.net", "jobs@infosys-hiring.com", "offers@tcscareers.co"])("warns about %s", (email) => {
    expect(ids(`Write to ${email} about the role`)).toContain("imitation_email");
  });
  it.each(["hr@microsoft.com", "campus@careers.infosys.com", "hr@greenvolt.in", "someone@gmail.com", "noreply@infosys.greenhouse.io"])("accepts %s", (email) => {
    expect(ids(`Write to ${email} about the role`)).not.toContain("imitation_email");
  });
});

describe("requests for identity documents", () => {
  it.each([
    "Please upload a copy of your Aadhaar and PAN card to continue",
    "Send your aadhar card photo to HR",
    "Share your PAN card for verification",
    "Kindly submit your passport copy before the interview",
    "Aadhaar card bhejo jaldi",
  ])("warns: %s", (text) => expect(ids(text)).toContain("asks_identity"));
  it.each([
    "Never share your Aadhaar with anyone",
    "We will not ask you to send your Aadhaar card",
    "Please bring your Aadhaar card to the office for entry",
    "Submit a passport size photo",
    "We provide pan India support and share weekly updates",
    "You will build a service that lets users upload Aadhaar cards",
    "Upload your Aadhaar on https://www.tcs.com/careers to finish joining",
  ])("stays quiet: %s", (text) => expect(ids(text)).not.toContain("asks_identity"));
});

describe("identity documents sent to a fake company", () => {
  it("is a strong danger sign", () => {
    const check = checkMessages([FAKE_MICROSOFT]);
    expect(check.result).toBe("SCAM");
    expect(check.reasons.map(({ id }) => id)).toEqual(expect.arrayContaining(["identity_to_imitation", "imitation_link", "imitation_email"]));
  });
  it("also counts when the request comes in a later message", () => {
    expect(checkMessages(["You are shortlisted by hr@infosys-hiring.com for the summer internship.", "Now upload your Aadhaar and PAN card."]).result).toBe("SCAM");
  });
  it("is only a warning when nothing is imitated", () => {
    const check = checkMessages(["Thank you for joining our analytics team. Please upload your Aadhaar card to finish the joining form before Monday, and write to hr@greenvolt.in with questions."]);
    expect(check.result).toBe("MIGHT_BE_SCAM");
  });
});
