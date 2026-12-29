"use client";

import { useState } from "react";

const link = (href: string, text: string) => (
  <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="inline-block py-1 font-semibold text-brand underline">
    {text}
  </a>
);

const CYBERCRIME = link("https://cybercrime.gov.in", "cybercrime.gov.in");

/** Fixed advice, written by hand. The bot never generates it. */
const STEPS: { id: string; label: string; steps: React.ReactNode[] }[] = [
  {
    id: "received",
    label: "I only received it",
    steps: ["Don't reply or pay.", "Block the sender.", <>Report it through Chakshu on {link("https://sancharsaathi.gov.in", "sancharsaathi.gov.in")}.</>],
  },
  {
    id: "clicked",
    label: "I clicked the link",
    steps: [
      "Close it and enter nothing.",
      "If you entered a password, change it from the real site and turn on two-step verification.",
      "If you installed an app, disconnect from the internet, uninstall it and get the phone checked.",
    ],
  },
  {
    id: "shared",
    label: "I shared an OTP or bank details",
    steps: [
      "Call your bank now, using the number on your card or its official website.",
      "Ask them to block the card or account access.",
      "If money has left your account, follow the steps under \"I paid\" too.",
    ],
  },
  {
    id: "paid",
    label: "I paid",
    steps: [
      <>Call {link("tel:1930", "1930")}, the national cybercrime helpline, immediately.</>,
      "Contact your bank.",
      <>File a complaint at {CYBERCRIME}.</>,
      "Keep the screenshots, transaction ID and chat.",
    ],
  },
];

export function NextSteps() {
  const [chosen, setChosen] = useState<string>();
  const current = STEPS.find(({ id }) => id === chosen);
  return (
    <section aria-labelledby="happened" className="panel">
      <h2 id="happened" className="subtitle">
        What happened?
      </h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {STEPS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={chosen === id}
            onClick={() => setChosen(id)}
            className="min-h-12 cursor-pointer rounded-full border-2 border-ink/20 px-5 py-2 text-left font-bold hover:border-brand aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>
      <div role="status">
        {current && (
          <ol key={chosen} className="rise mt-5 list-decimal space-y-2.5 pl-5 text-lg marker:font-extrabold">
            {current.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
