import { checkMessages } from "../../lib/detector/decide";
import type { Result } from "../../lib/detector/labels";

export interface ChatStep {
  text: string;
  /** Phrases to highlight. The verdict and reason below come from the detector, not from these. */
  marks: string[];
  result: Result;
  reason: string;
}

export interface Question {
  text: string;
  result: Result;
  reason: string;
}

const CHAT = [
  { text: "Hello, thank you for applying to our marketing internship. Your interview with the team lead is on Monday at 11 am.", marks: [] },
  { text: "You are selected, offer letter attached.", marks: [] },
  { text: "Pay ₹2,000 refundable laptop deposit.", marks: ["Pay ₹2,000", "deposit"] },
  { text: "Send it to quickhire.demo@examplebank", marks: ["quickhire.demo@examplebank"] },
];

const QUIZ = [
  "Congratulations! You are selected without an interview. Pay ₹1,499 for your training kit today to confirm your seat.",
  "Your interview for the data analyst internship is on Tuesday at 3 pm at our office. Please bring your college ID and a copy of your resume. We never ask students for money.",
  "Your application is shortlisted. Please share the OTP sent to your phone so that we can verify your profile.",
  "Bhai offer letter ready hai, bas aaj hi fees bharo. Only 2 seats left.",
];

/** Runs the real detector. Nothing on the home page has a verdict written by hand. */
function verdict(messages: string[]) {
  const { result, reasons } = checkMessages(messages);
  const main = reasons.find(({ severity }) => severity === "strong") ?? reasons[0];
  return { result, reason: main?.reason ?? "It found no danger or warning signs." };
}

export const chatSteps: ChatStep[] = CHAT.map((step, i) => ({ ...step, ...verdict(CHAT.slice(0, i + 1).map(({ text }) => text)) }));
export const questions: Question[] = QUIZ.map((text) => ({ text, ...verdict([text]) }));
