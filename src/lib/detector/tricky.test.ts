import { describe, expect, it } from "vitest";
import { runRules } from "./rules";

const run = (text: string) => runRules({ texts: [text] });
const FEE = ["asks_fee"];

/** Wording written after the rules, to find gaps. Kept as a regression set. */
describe("tricky scams are caught", () => {
  it.each([
    ["Congratulations! To activate your internship kindly deposit Rs.1,499/- (fully refundable) to 9876543210@ybl", ["asks_fee", "fee_with_upi"]],
    ["Your ID card and uniform charges are ₹850", FEE],
    ["Internship confirm karne ke liye 500 rupaye bhejo", FEE],
    ["Seat book karne ke liye registration fees bharni hogi", FEE],
    ["Just pay 499 rs for the certificate", FEE],
    ["Amount of ₹1200 has to be paid for document verification", FEE],
    ["A one-time refundable security deposit will be collected", FEE],
    ["Note: we don't charge for the internship, only ₹799 for the training kit", FEE],
    ["This is not a scam. Pay the processing fee now", ["asks_fee", "fee_with_pressure"]],
    ["We are not a fraud company, send ₹300 for registration", FEE],
    ["Kindly transfer the training amount of ₹3,000 before joining", FEE],
    ["Fee: Rs 250", FEE],
    ["Please tell me the 6 digit OTP you just received", ["asks_secret"]],
    ["OTP aaya hoga, woh OTP bhej do", ["asks_secret"]],
    ["Earn upto Rs.3000 per day by liking videos", ["unrealistic_pay"]],
    ["Work from home typing job, 15000 rupees weekly", ["unrealistic_pay"]],
    ["You are hired! No interview, no exam.", ["no_interview"]],
    ["Only few seats left, book your seat", ["pressure"]],
    ["Your profile is shortlisted by Wipro. Complete joining formalities by paying INR 1850 to our accounts team", ["asks_fee"]],
    ["Dear student, pls gpay 299 to 9898989898 for slot confirmation", ["asks_fee"]],
    ["Refundable amount 2500 rs, will be returned with first salary", ["asks_fee"]],
    ["We request you to clear the onboarding dues of ₹999", ["asks_fee"]],
    ["Bhai registration ka 200 dena padega", ["asks_fee"]],
    ["Please share the code you got on SMS", ["asks_secret"]],
    ["Complete 3 tasks and earn 5000 daily", ["unrealistic_pay"]],
    ["Your laptop will be dispatched once the courier charges are received", ["asks_fee"]],
    ["Kindly provide your ATM card number and expiry for stipend credit", ["asks_secret"]],
    ["Offer letter ke liye 499 pay karna hoga", ["asks_fee"]],
    ["Processing fees applicable", ["asks_fee"]],
    ["No interview process, instant offer letter", ["no_interview"]],
    ["Selection is confirmed, but you need to purchase our software license for ₹2,499", ["asks_fee"]],
    ["Join our Telegram group to get the job", ["chat_only_hiring"]],
    ["Pay after placement: 20% of first salary", ["asks_fee"]],
    ["Aadhaar and bank account details bhejo", ["asks_secret"]],
    ["It is not a fee, just a ₹500 deposit", ["asks_fee"]],
    ["Ping HR on Telegram to continue", ["chat_only_hiring"]],
  ])("%s", (text, expected) => expect(run(text).map((hit) => hit.id)).toEqual(expect.arrayContaining(expected)));
});

describe("ordinary posts trigger nothing", () => {
  it.each([
    "Interns receive ₹10,000 per month and a travel allowance of ₹1,500.",
    "We do not charge students for applications, training or certificates.",
    "You will not be asked for any payment, deposit or bank password.",
    "Please note that GreenVolt never charges a fee. Do not pay anyone who claims to represent us.",
    "You will analyse deposit and loan data for a banking client.",
    "Support the accounts team with fee receipts and vendor payments.",
    "Our training covers Excel, SQL and Power BI, and is free for interns.",
    "You will test the checkout flow where customers pay by card or UPI.",
    "Write articles about how students can avoid OTP and UPI scams.",
    "Interns get a certificate, a letter of recommendation and a stipend of ₹8,000 per month.",
    "Two openings in Vadodara. Shifts are from 9 am to 5 pm, with one safety training day.",
    "This is an unpaid volunteer role of about eight hours a week.",
    "Shortlisted students will get an email within 5 days, followed by a video interview.",
    "Bring your college ID card on the first day. A uniform is provided.",
    "Learn how to deposit samples and record lab measurements.",
    "The internship is six weeks long, with a possible extension.",
    "Send your resume and a short cover letter to hr@bluedune.example.",
    "Pay is ₹11,000 a month, paid on the 5th.",
    "Laptop required. We can lend one if you need it.",
    "Course credit is available if your department approves it.",
    "We're hiring a social media intern. No fees, no deposits, just good work.",
    "Stipend: ₹15,000 - ₹20,000 per month based on experience",
    "Interns must complete a mandatory safety course before entering the plant",
    "You'll help students register and answer questions about course fees",
    "Reimbursement of travel up to ₹2,000 per month",
    "Hands-on training will be provided at no cost",
    "You'll build OTP verification for our login page",
    "Please do not send money to anyone claiming to hire for us",
    "Last date to apply is 10 January 2027",
    "The role involves sending payment reminders to clients",
    "Applicants should confirm their availability within 3 days of the offer",
    "We offer paid training for the first two weeks",
    "Our fintech app helps users send money and track deposits",
    "This internship has a limited duration of eight weeks",
    "A background check is done by us at no cost to you",
    "Prepare security deposit reports for the real estate team",
  ])("%s", (text) => expect(run(text)).toEqual([]));
});

describe("speed", () => {
  it.each(["pay ", "registration fee no ", "1", "a@a", "a-", "a.", "\u20b91 ", "www.", "send the "])("handles 20,000 characters of %j quickly", (piece) => {
    const text = piece.repeat(Math.ceil(20_000 / piece.length));
    const start = performance.now();
    run(text);
    expect(performance.now() - start).toBeLessThan(1_000);
  });
});
