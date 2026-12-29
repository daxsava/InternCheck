import type { Metadata } from "next";
import Link from "next/link";
import { CaughtChart } from "@/components/caught-chart";
import { ResultLabel } from "@/components/check-result";
import type { Result } from "@/lib/detector/labels";
import metrics from "@/lib/detector/metrics.json";

export const metadata: Metadata = { title: "About the bot" };

const RESULTS: { result: Result; meaning: string }[] = [
  { result: "SCAM", meaning: "It has a strong danger sign, such as asking for an OTP, or its wording is very close to known scam ads. The post is blocked." },
  { result: "MIGHT_BE_SCAM", meaning: "It has a warning sign, such as any fee. The post is held until the student corrects it." },
  { result: "CANT_SAY", meaning: "There is too little to go on, or only the wording of a message looks unusual. The bot lists what to add or look for." },
  { result: "GOOD_TO_GO", meaning: "Nothing was found and the key details are there. The post goes on the board. This is not a guarantee." },
];

const count = (value: number) => value.toLocaleString("en-IN");
const outOf100 = (value: number) => Math.round(value * 100);

export default function AboutBotPage() {
  // The numbers come straight from the training run, the same ones as in ml/REPORT.md.
  const { dataset, splits, thresholds, test } = metrics;
  const { low, high } = test.short;
  const genuine = low.fp + low.tn;
  const scams = low.tp + low.fn;

  return (
    <div className="mx-auto max-w-3xl space-y-14">
      <div>
        <h1 className="title">About the bot</h1>
        <p className="mt-5 text-xl">
          Our bot looks for scam signs in internship posts and messages. We trained it ourselves, and it doesn&apos;t use any outside AI service. It makes mistakes, so
          treat it as a second opinion.
        </p>
      </div>

      <section>
        <h2 className="subtitle">How it decides</h2>
        <p className="mt-2">It uses two things together:</p>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>
            <strong>Rules we wrote.</strong> They look for fees, OTP requests, pressure to act quickly, unrealistic pay, links that don&apos;t belong to the company named, and UPI IDs, phone numbers, email addresses or links that
            students have reported. They understand common Hinglish, and know that &quot;no registration fee&quot; is not a fee.
          </li>
          <li>
            <strong>A model we trained.</strong> It learned which words are more common in scam job ads, and gives the wording a risk score from 0 to 100. The score is not the
            chance that something is a scam.
          </li>
        </ul>
        <dl className="mt-6 divide-y divide-line border-y border-line">
          {RESULTS.map(({ result, meaning }) => (
            <div key={result} className="py-4 sm:grid sm:grid-cols-[13rem_1fr] sm:gap-4">
              <dt>
                <ResultLabel result={result} />
              </dt>
              <dd className="mt-1 sm:mt-0">{meaning}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="subtitle">How well the model did</h2>
        <p className="mt-2">
          We tested the model on {count(splits.test.rows)} job ads it had never seen, {splits.test.scam} of them scams. We used the first 80 words of each ad, about the length of
          a student&apos;s post. The rules were not part of this test.
        </p>
        <div className="mt-6">
          <CaughtChart />
        </div>
        <table className="mt-8 w-full text-left">
          <caption className="sr-only">Test results for the model alone</caption>
          <thead>
            <tr className="border-b-2 border-ink align-bottom">
              <th scope="col" className="py-2 pr-3 font-semibold">
                Risk score
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                Scams caught
              </th>
              <th scope="col" className="py-2 font-semibold">
                Genuine ads flagged by mistake
              </th>
            </tr>
          </thead>
          <tbody className="align-top">
            <tr className="border-b border-line">
              <th scope="row" className="py-3 pr-3 font-medium">
                {outOf100(thresholds.low)} or more: held
              </th>
              <td className="py-3 pr-3">
                {low.tp} of {scams} ({outOf100(low.recall)}%)
              </td>
              <td className="py-3">
                {low.fp} of {count(genuine)} ({outOf100(low.fp / genuine)}%)
              </td>
            </tr>
            <tr className="border-b border-line">
              <th scope="row" className="py-3 pr-3 font-medium">
                {outOf100(thresholds.high)} or more: blocked
              </th>
              <td className="py-3 pr-3">
                {high.tp} of {scams} ({outOf100(high.recall)}%)
              </td>
              <td className="py-3">
                {high.fp} of {count(genuine)}
              </td>
            </tr>
          </tbody>
        </table>
        <p className="mt-4">
          So on wording alone, the model missed {low.fn} of the {scams} scams. When it held an ad, it was right {outOf100(low.precision)}% of the time (precision), and its F1 score
          was {low.f1.toFixed(2)}. That is why it holds posts for a second look, and why the rules matter as much as the model.
        </p>
      </section>

      <section>
        <h2 className="subtitle">What it learned from</h2>
        <p className="mt-2">
          The model learned from EMSCAD, a public set of real job ads, labelled by people and published by the University of the Aegean. We didn&apos;t collect it. After removing copies, we used{" "}
          {count(dataset.rows)} of its {count(dataset.raw_rows)} ads, including {dataset.scam} scams.
        </p>
      </section>

      <section>
        <h2 className="subtitle">What it can&apos;t do</h2>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>It misses scams. A scam that reads like a normal post, and only asks for money later, can get through. That&apos;s why student reports matter.</li>
          <li>The ads are from 2012 to 2014, in English, and mostly from the US and UK. We haven&apos;t measured it on Indian, Hinglish or WhatsApp messages.</li>
          <li>The test had only {scams} scams, so the results could easily move by several points.</li>
          <li>It doesn&apos;t open links or check that a company exists.</li>
          <li>It only knows what it&apos;s told. If a student says a company charges nothing, the bot can&apos;t check.</li>
        </ul>
      </section>

      <section>
        <h2 className="subtitle">Your privacy</h2>
        <p className="mt-2">
          Screenshots and PDFs are read on your device and never uploaded. When you check a message, we save the result and which rules matched, but not the message. Our server opens the links in it to see where they lead, without sending your name or anything after a question mark in the link. Any UPI ID, phone
          number, email address or link you report is saved, and other students see only how many people reported it.
        </p>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href="/check" className="button">
          Check a message
        </Link>
        <Link href="/internships" className="button-quiet">
          Browse internships
        </Link>
      </div>
    </div>
  );
}
