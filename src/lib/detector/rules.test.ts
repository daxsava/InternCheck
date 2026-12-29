import { describe, expect, it } from "vitest";
import { type RuleId, type RuleInput, runRules } from "./rules";

const ids = (text: string | string[], extra: Omit<RuleInput, "texts"> = {}) =>
  runRules({ texts: Array.isArray(text) ? text : [text], ...extra }).map((hit) => hit.id);

/** For each rule: text that must trigger it, and text that must not. */
const CASES: Partial<Record<RuleId, { yes: string[]; no: string[] }>> = {
  asks_secret: {
    yes: [
      "Please share the OTP sent to your phone to verify your application.",
      "Send your UPI PIN to confirm the stipend account",
      "Enter your CVV and card number to continue",
      "OTP batao jaldi",
      "Apna OTP bhejo",
      "Provide your net banking password",
      "The OTP you receive must be shared with our HR",
      "We need your debit card details",
      "Do not worry, just send the OTP",
    ],
    no: [
      "Never share your OTP with anyone.",
      "We will never ask you to share your OTP or password.",
      "Do not send your UPI PIN, password or CVV to anybody",
      "OTP mat batao",
      "OTP kisi ko nahi batana",
      "Here is your OTP to verify your account: 830957. It is valid for 10 minutes.",
      "Build a service that will send an OTP to users",
      "Interns will develop password reset and OTP login screens",
    ],
  },
  asks_fee: {
    yes: [
      "No experience needed, pay ₹999 registration",
      "No experience needed pay ₹999 registration",
      "No experience required and pay Rs. 500 to join",
      "Registration fee of Rs 499 applies",
      "Registration: ₹999",
      "Pay ₹2,000 refundable laptop deposit",
      "A non-refundable processing fee is charged",
      "You must buy the training kit",
      "Requires a ₹1,500 training kit",
      "₹750 for background verification",
      "Certificate charges are 300 rupees",
      "Mandatory paid training before you start",
      "Security deposit of 5k",
      "fees bharo",
      "Paisa bhejo",
      "999/- jama karo",
      "Registration ke liye paise bhejo",
      "फीस भरो",
      "₹500 भेजो",
      "If you do not pay the fee, your offer is cancelled",
      "Without paying the registration fee you cannot join",
      "Do not forget to pay the registration fee",
      "Fees nahi bharoge to seat cancel",
      "No hidden charges, only a ₹999 registration fee",
      "Send ₹1 to verify your account",
      "Kindly make the payment to receive your offer letter",
      "Pay ₹999 registration and earn ₹30,000 per month",
      "Candidates will pay ₹999 before the interview",
      "We collect a small registration fee",
    ],
    no: [
      "No registration fee",
      "There is no registration fee, deposit or training charge.",
      "We never ask for money",
      "We do not ask you to pay any fee at any stage",
      "Never pay to get an internship",
      "You do not need to pay a registration fee",
      "Registration is free of any charges",
      "Registration fee: none",
      "Registration fee: ₹0",
      "Registration fees are not required",
      "Koi registration fees nahi hai",
      "Fees nahi lagegi",
      "Paisa mat bhejo",
      "We will provide a laptop",
      "Certificate on completion",
      "Stipend: ₹12,000 per month",
      "Pay: ₹12,000/month",
      "We pay ₹10,000 per month",
      "We will pay you ₹8,000 monthly",
      "Pay ₹10,000-15,000 per month",
      "Stipend of ₹9,000 and a certificate",
      "₹10,000 training stipend",
      "Laptop allowance ₹5,000",
      "Joining bonus ₹5,000",
      "Interns will build payment processing for our app",
      "You will work on application security",
      "The company covers your training fee",
      "Report anyone who asks for a registration fee",
      "You will help the finance team track course fees",
      "You will receive an offer letter with your ₹10,000 stipend",
    ],
  },
  no_interview: {
    yes: ["You are selected without an interview", "Direct joining, start tomorrow", "No interview needed", "You have been selected directly", "Bina interview ke job", "No experience and no interview needed"],
    no: ["You were selected after two interviews", "No candidate is selected without an interview", "There will be one technical interview", "We never hire without an interview"],
  },
  unrealistic_pay: {
    yes: ["Earn ₹30,000 a week", "Earn Rs 5000 daily from home", "₹2,00,000 per month for interns", "Data entry work, ₹50,000 per month", "Weekly income of ₹30,000", "Earn 2 lakh per month"],
    no: ["₹12,000 per month", "Stipend ₹1,00,000/month", "₹500 per day", "CTC ₹12 LPA after the internship", "₹4,000 per week", "Data entry work, ₹8,000 per month", "We raised ₹5 crore this year"],
  },
  guaranteed_outcome: {
    yes: ["Guaranteed job after training", "100% placement", "Job guaranteed!", "We guarantee you a full time job", "Guaranteed monthly income"],
    no: ["A full-time offer is not guaranteed", "We do not guarantee a job", "This does not guarantee placement", "Top interns may be offered a job"],
  },
  pressure: {
    yes: ["Offer valid only today", "Last 2 seats left", "Hurry up and apply", "Limited vacancies!", "Confirm your seat within 2 hours", "Incomplete profiles may lead to cancellation", "Jaldi karo", "Sirf aaj", "Your offer will be cancelled"],
    no: ["There is no hurry", "Applications close on 15 January", "We will send a reply within 24 hours", "The role starts in February", "You will work with a team of 5"],
  },
  short_link: { yes: ["Apply at https://bit.ly/abc123", "tinyurl.com/job1"], no: ["Apply at https://greenvolt.example/careers", "https://forms.gle/abc"] },
  imitation_link: { yes: ["Apply at https://tata-careers.xyz/apply", "infosyss.com/jobs"], no: ["Apply at https://www.tata.com/careers", "https://careers.google.com/jobs"] },
  free_email_big_company: {
    yes: ["You are shortlisted at TATA. Mail tata.hr@gmail.com", "Infosys is hiring interns, write to jobs@yahoo.com"],
    no: ["Experience with Google Sheets helps. Mail paperkite@gmail.com", "You are shortlisted at TATA. Mail hr@tata.com", "Join PaperKite Studio, mail paperkite@gmail.com"],
  },
  chat_only_hiring: {
    yes: ["Contact HR only on WhatsApp", "Interview will be on Telegram", "Message us on WhatsApp 9876543210", "Apply here: https://t.me/fastjobs", "WhatsApp par hi interview hoga"],
    no: ["Build a WhatsApp chatbot for our customers", "We do not hire on WhatsApp", "Apply at https://greenvolt.example or message us on WhatsApp", "Interview will be on Google Meet"],
  },
};

for (const [rule, { yes, no }] of Object.entries(CASES)) {
  describe(rule, () => {
    it.each(yes)("triggers: %s", (text) => expect(ids(text)).toContain(rule));
    it.each(no)("does not trigger: %s", (text) => expect(ids(text)).not.toContain(rule));
  });
}

describe("fee combined with pressure or a UPI ID", () => {
  it("is a strong sign with pressure", () => expect(ids("Pay ₹999 registration today")).toContain("fee_with_pressure"));
  it("is a strong sign with a UPI ID", () => expect(ids("Registration fee ₹999. Send to jobs@okaxis")).toContain("fee_with_upi"));
  it("is only a warning alone", () => {
    const hits = runRules({ texts: ["A registration fee of ₹999 applies"] });
    expect(hits.map((hit) => hit.severity)).toEqual(["warning"]);
  });
  it("does not combine pressure or a UPI ID with a denied fee", () => {
    const found = ids("Last 2 seats. No registration fee. Our donation ID is ngo@okaxis");
    expect(found).not.toContain("fee_with_pressure");
    expect(found).not.toContain("fee_with_upi");
  });
});

describe("charges question", () => {
  const text = "Help our design team with app screens for four months.";
  it("Yes is a warning", () => expect(ids(text, { post: { chargesFee: "yes" } })).toEqual(["poster_says_fee"]));
  it.each(["no", "not_sure"] as const)("%s adds nothing", (chargesFee) => expect(ids(text, { post: { chargesFee } })).toEqual([]));
  it("No does not hide a fee in the description", () => expect(ids("Pay ₹999 registration", { post: { chargesFee: "no" } })).toContain("asks_fee"));
});

describe("campus reports", () => {
  const match = (students: number, inBlockedPost = false) => ({
    campusMatches: [{ type: "upi" as const, value: "x@okaxis", students, inBlockedPost }],
  });
  it.each([3, 4])("%i students is a strong sign", (count) => {
    const [hit] = runRules({ texts: ["x@okaxis"], ...match(count) });
    expect(hit).toMatchObject({ id: "reported_by_many", severity: "strong" });
    expect(hit?.reason).toContain(`reported by ${count} students`);
  });
  it.each([1, 2])("%i is a warning", (count) => expect(ids("x@okaxis", match(count))).toEqual(["reported_by_few"]));
  it("0 is nothing", () => expect(ids("x@okaxis", match(0))).toEqual([]));
  it("a blocked post is a warning and never counts as a report", () => {
    expect(ids("x@okaxis", match(0, true))).toEqual(["seen_in_blocked_post"]);
    expect(ids("x@okaxis", match(2, true))).not.toContain("reported_by_many");
  });
});

describe("conversations", () => {
  const start = "Hello, thank you for applying to our design team. Can you share your portfolio?";
  const selected = "You are selected, offer letter attached";
  const deposit = "Pay ₹2,000 refundable laptop deposit";

  it("starts normally, then asks for money", () => {
    expect(ids([start])).toEqual([]);
    expect(ids([start, selected])).toEqual([]);
    expect(ids([start, selected, deposit])).toEqual(expect.arrayContaining(["asks_fee", "offer_then_payment"]));
  });
  it("becomes a strong sign when a UPI ID follows", () => {
    expect(ids([start, selected, deposit, "Send it to nimbus.hr@okaxis"])).toContain("fee_with_upi");
  });
  it("a harmless later message does not clear a warning", () => {
    const before = ids([start, selected, deposit]);
    expect(ids([start, selected, deposit, "Thank you, have a nice day!", "There is no other fee."])).toEqual(expect.arrayContaining(before));
  });
  it("notices a selection followed by a fee, without the words offer letter", () => {
    expect(ids(["You have been selected for the Internship Program. To confirm your enrolment, you are required to pay 1594/- online."])).toEqual(expect.arrayContaining(["asks_fee", "offer_then_payment"]));
    expect(ids(["If you are selected, we will email you. The course fee is ₹500."])).not.toContain("offer_then_payment");
  });
  it("uses message order", () => expect(ids([deposit, selected])).not.toContain("offer_then_payment"));
  it("a normal hiring conversation triggers nothing", () => {
    expect(
      ids([
        start,
        "Your interview is on Monday at 11 am on Google Meet.",
        "You are selected after two interviews. Your offer letter is attached. The stipend is ₹10,000 per month.",
        "We will provide a laptop, and you get a certificate on completion.",
      ]),
    ).toEqual([]);
  });
  it("names what the money is for", () => {
    expect(runRules({ texts: [deposit] })[0]?.reason).toContain("a laptop");
  });
});

describe("whole posts", () => {
  it("finds nothing in a normal internship", () => {
    const text = `We are looking for a Frontend Developer Intern to join our remote product team for four months. You will build pages in React
and TypeScript, fix accessibility problems and review small changes with a mentor each week. You should know HTML, CSS and basic JavaScript.
Selection has a short take-home task and one video interview. The stipend is ₹12,000 per month, paid on the last working day. There is no
application fee, and we never ask for deposits. Laptops are provided for the full internship. Apply at https://nimbusledger.example/careers by 15 January.`;
    expect(ids(text, { post: { company: "Nimbus Ledger Labs", stipend: "₹12,000/month", contact: "careers@nimbusledger.example", chargesFee: "no" } })).toEqual([]);
  });
  it("puts strong signs first in an obvious scam", () => {
    const hits = runRules({ texts: ["Data Entry Intern! Earn ₹30,000 a week from home. Pay ₹999 today to quickhire.demo@examplebank. Last 2 seats!"] });
    expect(hits[0]?.severity).toBe("strong");
    expect(hits.map((hit) => hit.id)).toEqual(expect.arrayContaining(["fee_with_pressure", "fee_with_upi", "unrealistic_pay", "pressure", "asks_fee"]));
  });
  it("handles screenshot text that breaks lines in odd places", () => {
    expect(ids("Kindly send the\nOTP to our HR")).toContain("asks_secret");
    expect(ids("We do not charge any\nregistration fee")).toEqual([]);
  });
  it("handles empty text", () => expect(ids("")).toEqual([]));
  it("never uses words we must not show", () => {
    const reasons = Object.values(CASES).flatMap(({ yes }) => yes).flatMap((text) => runRules({ texts: [text] }).map((hit) => hit.reason));
    expect(reasons.join(" ")).not.toMatch(/\bsafe\b|verified|100%|scammer/i);
  });
});
