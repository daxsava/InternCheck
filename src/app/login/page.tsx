import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { parseDomains, safeNextPath } from "@/lib/auth-rules";
import { getStudent } from "@/lib/session";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "Sign in" };

const PROBLEMS: Record<string, string> = {
  college: "We couldn't sign you in with that account. Only college Google accounts can join, so choose yours and try again.",
  cancelled: "You closed Google before finishing. Try again when you're ready.",
  google: "Google sign-in didn't finish. Please try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const problem = typeof params.problem === "string" ? PROBLEMS[params.problem] : undefined;
  if (await getStudent()) redirect(next);
  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl bg-card shadow-sheet md:grid-cols-2">
      <div className="felt flex flex-col justify-end p-7 text-white sm:p-9">
        <p className="poster text-5xl leading-[1.05] md:text-7xl md:leading-[1.05]">
          If they ask for <span className="marked swipe">money</span>, walk away.
        </p>
      </div>
      <div className="p-6 sm:p-9">
      {problem && (
        <p role="alert" className="mb-5 rounded-xl bg-danger-soft p-4 text-danger">
          {problem}
        </p>
      )}
      <AuthForm next={next} domains={parseDomains(process.env.ALLOWED_EMAIL_DOMAINS)} />
      </div>
    </div>
  );
}
