import Link from "next/link";
import { CaughtChart } from "@/components/caught-chart";
import { chatSteps, questions } from "./home/examples";
import { LiveScan } from "./home/live-scan";
import { SpotTheScam } from "./home/spot-the-scam";

const STEPS = [
  { paper: "bg-flyer-yellow", title: "A student shares an internship", text: "They fill in the company, role, stipend and how to apply." },
  { paper: "bg-flyer-sky", title: "Our bot checks it", text: "It looks for fees, OTP requests, links that don't match the company and details other students have reported." },
  { paper: "bg-flyer-mint", title: "You see it and apply", text: "Posts with scam signs stay off the board. If anyone asks you to pay later, report it here." },
];

export default function Home() {
  return (
    <>
      <section className="felt bleed -mt-[calc(2rem+1px)] pb-16 pt-8 text-white sm:-mt-[calc(3rem+1px)] sm:pb-24 sm:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
          <div>
            <h1 className="poster text-[clamp(4rem,17vw,8.75rem)] leading-[0.86] lg:text-[clamp(6rem,10.2vw,8.75rem)]">
              <span className="marked swipe">Never pay</span> to get an internship.
            </h1>
            <p className="mt-7 max-w-xl text-xl font-medium">Internships shared by PDEU students, checked for scams before you see them.</p>
            <p className="mt-2 max-w-xl text-white/85">We built the scam detector ourselves. It can miss things, so stay alert.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/check" className="button-marker min-h-14 px-8 text-lg">
                Check a message
              </Link>
              <Link href="/internships" className="inline-flex min-h-14 items-center rounded-full border-2 border-white/60 px-7 text-lg font-bold hover:border-white hover:bg-white/10">
                Browse internships
              </Link>
            </div>
          </div>
          <LiveScan steps={chatSteps} />
        </div>
      </section>

      <section aria-labelledby="game" className="grid items-center gap-8 py-16 sm:py-24 lg:grid-cols-[1fr_1.2fr] lg:gap-14">
        <div>
          <h2 id="game" className="title">
            Would you fall for it?
          </h2>
          <p className="mt-4 max-w-md text-lg">Four messages. Guess which are scams, then see what our bot says.</p>
        </div>
        <SpotTheScam questions={questions} />
      </section>

      <section aria-labelledby="how">
        <h2 id="how" className="title">
          How it works
        </h2>
        <ol className="mt-8 grid gap-5 md:grid-cols-3">
          {STEPS.map(({ paper, title, text }, i) => (
            <li key={title} className={`p-6 shadow-sheet ${paper}`}>
              <span aria-hidden="true" className="poster block text-7xl">
                {i + 1}
              </span>
              <h3 className="mt-5 text-xl font-extrabold leading-tight">{title}</h3>
              <p className="mt-2">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="honest" className="grid items-center gap-8 pb-8 pt-16 sm:pt-24 lg:grid-cols-[1fr_1.2fr] lg:gap-14">
        <div>
          <h2 id="honest" className="title">
            It isn&apos;t perfect. Here&apos;s the proof.
          </h2>
          <p className="mt-4 max-w-md text-lg">Our model alone misses some scams, so we added our own rules and student reports on top.</p>
          <Link href="/about-bot" className="button-quiet mt-6">
            See the full results
          </Link>
        </div>
        <CaughtChart />
      </section>
    </>
  );
}
