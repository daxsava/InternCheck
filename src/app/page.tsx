import Link from "next/link";

const STEPS = [
  { title: "A student shares an internship", text: "They fill in the company, role, stipend and how to apply." },
  { title: "Our bot checks it", text: "It looks for fees, OTP requests, rushed deadlines and details other students have reported." },
  { title: "You see it and apply", text: "Posts with scam signs stay off the board. If anyone asks you to pay later, report it here." },
];

export default function Home() {
  return (
    <div className="space-y-14">
      <section className="max-w-2xl">
        <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl sm:leading-tight">
          Internships shared by PDEU students, checked for scams before you see them.
        </h1>
        <p className="mt-5 text-lg text-muted">Every post goes through our own scam detector first. It can miss things, so never pay to get an internship.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/internships" className="button">
            Browse internships
          </Link>
          <Link href="/check" className="button-quiet">
            Check a message
          </Link>
        </div>
      </section>
      <section aria-labelledby="how">
        <h2 id="how" className="text-2xl font-bold">
          How it works
        </h2>
        <ol className="mt-5 grid gap-6 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="border-t-2 border-brand pt-4">
              <span className="text-sm font-semibold text-brand">Step {i + 1}</span>
              <h3 className="mt-1 text-lg font-semibold">{step.title}</h3>
              <p className="mt-1 text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
