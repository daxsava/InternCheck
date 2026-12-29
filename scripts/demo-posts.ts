/** Fictional internships for the demo. Never used as training data. */

import type { PostInput, Result } from "../src/lib/detector/decide";

export interface DemoPost extends PostInput {
  posterEmail: string;
  field: string;
  feeAmount?: number;
  mode: "remote" | "onsite" | "hybrid" | null;
  location: string;
  /** What the brief expects. Used in tests and seed output only, never to set a result. */
  expected: Result;
}

export const DEMO_POSTS: DemoPost[] = [
  {
    posterEmail: "aarav.mehta@students.example",
    company: "Nimbus Ledger Labs",
    role: "Frontend Developer Intern",
    field: "Software",
    mode: "remote",
    location: "Remote",
    stipend: "₹12,000/month",
    contact: "careers@nimbusledger.example",
    applicationLink: "https://nimbusledger.example/internships/frontend",
    chargesFee: "no",
    description:
      "Nimbus Ledger Labs builds bookkeeping tools for small shops. As a frontend intern you will join a team of five developers and work on our React and TypeScript dashboard for four months. You will turn designs into pages, fix bugs, write tests and share your progress in a weekly review. You should be comfortable with JavaScript and Git. Selection has a short coding exercise and one video interview with the team lead. We do not charge any fee.",
    expected: "GOOD_TO_GO",
  },
  {
    posterEmail: "riya.patel@students.example",
    company: "GreenVolt Analytics",
    role: "Data Analyst Intern",
    field: "Data",
    mode: "onsite",
    location: "Ahmedabad",
    stipend: "₹10,000/month",
    contact: "people@greenvolt.example",
    applicationLink: "https://greenvolt.example/careers/data-intern",
    chargesFee: "no",
    description:
      "GreenVolt Analytics studies electricity use for housing societies in Gujarat. We are looking for a data analyst intern for our Ahmedabad office. You will clean meter readings, build charts in Python and Excel, and help our analysts explain the results to clients. Basic statistics and SQL are useful, and we will teach you our tools. The internship lasts three months. Shortlisted students complete a small data task, followed by an interview at our office.",
    expected: "GOOD_TO_GO",
  },
  {
    posterEmail: "vivaan.desai@students.example",
    company: "Sabarmati Robotics",
    role: "Mechanical Design Intern",
    field: "Mechanical",
    mode: "onsite",
    location: "Gandhinagar",
    stipend: "₹8,000/month",
    contact: "team@sabarmatirobotics.example",
    applicationLink: "https://sabarmatirobotics.example/join",
    chargesFee: "no",
    description:
      "Sabarmati Robotics designs small robots that move goods inside warehouses. Our mechanical design intern will work with two senior engineers in Gandhinagar for six months. You will model brackets and gear housings in SolidWorks, prepare drawings for the workshop and help test the first parts. Students in the third or fourth year of mechanical engineering are welcome. Please send two examples of your design work. We will discuss them with you in a technical interview.",
    expected: "GOOD_TO_GO",
  },
  {
    posterEmail: "ananya.trivedi@students.example",
    company: "PaperKite Studio",
    role: "UI Design Intern",
    field: "Design",
    mode: "hybrid",
    location: "Ahmedabad",
    stipend: "₹9,000/month",
    contact: "hello@paperkite.example",
    applicationLink: "https://paperkite.example/work-with-us",
    chargesFee: "no",
    description:
      "PaperKite Studio is a design team of eight people. We make websites and apps for museums, schools and local brands. Our UI design intern will create wireframes, prepare icons and screens in Figma, and sit in on user tests. You will come to our Ahmedabad studio two days a week and work from home on the other days. The internship runs for three months. Share your portfolio, and we will invite you to a friendly interview.",
    expected: "GOOD_TO_GO",
  },
  {
    posterEmail: "arjun.nair@students.example",
    company: "BlueDune Energy",
    role: "Process Engineering Intern",
    field: "Energy",
    mode: "onsite",
    location: "Vadodara",
    stipend: "₹11,000/month",
    contact: "internships@bluedune.example",
    applicationLink: "https://bluedune.example/students",
    chargesFee: "no",
    description:
      "BlueDune Energy runs a small gas processing unit near Vadodara. We want a process engineering intern for two months this summer. You will study heat exchangers with our process team, update flow diagrams, and compare daily plant readings with the design values. You will write a short report at the end and present it to the plant manager. Chemical and petroleum engineering students can apply. Selection includes one technical interview, and safety gear is provided on site.",
    expected: "GOOD_TO_GO",
  },
  {
    posterEmail: "zoya.khan@students.example",
    company: "Lotus Loop Foundation",
    role: "Content Intern",
    field: "Content",
    mode: "remote",
    location: "Remote",
    stipend: "Unpaid",
    contact: "volunteer@lotusloop.example",
    applicationLink: "https://lotusloop.example/content-intern",
    chargesFee: "no",
    description:
      "Lotus Loop Foundation helps women in rural Gujarat sell handmade textiles. We are looking for a content intern who enjoys writing and social media. You will interview artisans over video calls, write short stories for our website, and plan two posts a week with our communications lead. The role is remote, needs about eight hours a week, and is unpaid because we are a small charity. You will get regular feedback on your writing and a letter of recommendation.",
    expected: "GOOD_TO_GO",
  },
  {
    posterEmail: "harsh.solanki@students.example",
    company: "QuickHire Global",
    role: "Data Entry Intern",
    field: "Other",
    mode: "remote",
    location: "Remote",
    stipend: "₹30,000/week",
    contact: "",
    applicationLink: "https://quickhire.example/start",
    chargesFee: "yes",
    feeAmount: 999,
    feeReason: "₹999 registration",
    description:
      "Data entry interns needed for simple online work from home. Earn ₹30,000 a week with only two hours of typing per day. No experience and no interview needed, everyone who registers gets selected. To activate your work ID, pay ₹999 today to quickhire.demo@examplebank and send us the payment screenshot. Only 5 seats are left and the offer closes tonight. Your first weekly payment will reach your bank account within seven days of joining.",
    expected: "SCAM",
  },
  {
    posterEmail: "sneha.kulkarni@students.example",
    company: "StarPath Careers",
    role: "HR Intern",
    field: "Business",
    mode: "remote",
    location: "Remote",
    stipend: "₹20,000/month",
    contact: "hr@starpath.example",
    applicationLink: "https://starpath.example/apply",
    chargesFee: "not_sure",
    description:
      "StarPath Careers is hiring HR interns to support campus recruitment across India. You will call students, keep candidate lists up to date and help arrange interviews. The work is remote and takes about five hours a day for three months. After you fill in the form, our executive will call you. Please share the OTP sent to your phone during the call so that we can verify your application and create your employee profile.",
    expected: "SCAM",
  },
  {
    posterEmail: "tanvi.dave@students.example",
    company: "SkillBridge Works",
    role: "Marketing Intern",
    field: "Marketing",
    mode: "remote",
    location: "Remote",
    stipend: "₹7,000/month",
    contact: "team@skillbridge.example",
    applicationLink: "https://skillbridge.example/marketing",
    chargesFee: "yes",
    feeAmount: 1500,
    feeReason: "₹1,500 training kit",
    description:
      "SkillBridge Works runs weekend workshops for college students. Our marketing intern will plan social media posts, write emails to colleges and help at two online events each month. The internship is remote and lasts three months, with a weekly call with the marketing lead. Every intern has to buy a ₹1,500 training kit before the first week, which includes a workbook and recorded lessons. Selection is through a short interview about your interest in marketing.",
    expected: "MIGHT_BE_SCAM",
  },
  {
    posterEmail: "rohan.bhatt@students.example",
    company: "Unknown",
    role: "Intern",
    field: "Other",
    mode: null,
    location: "",
    stipend: "",
    contact: "",
    applicationLink: "",
    chargesFee: "not_sure",
    description: "Intern needed, DM me",
    expected: "CANT_SAY",
  },
];
