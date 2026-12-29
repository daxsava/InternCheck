import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { parseDomains, safeNextPath } from "@/lib/auth-rules";
import { getStudent } from "@/lib/session";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  if (await getStudent()) redirect(next);
  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl bg-card shadow-sheet md:grid-cols-2">
      <div className="felt flex flex-col justify-end p-7 text-white sm:p-9">
        <p className="poster text-5xl leading-[1.05] md:text-7xl md:leading-[1.05]">
          If they ask for <span className="marked swipe">money</span>, walk away.
        </p>
      </div>
      <div className="p-6 sm:p-9">
      {params.problem === "link" && (
        <p role="alert" className="mb-5 rounded-xl bg-danger-soft p-4 text-danger">
          That link didn&apos;t work. It may have expired or been used already. Try signing in, or sign up again for a new link.
        </p>
      )}
      <AuthForm next={next} domains={parseDomains(process.env.ALLOWED_EMAIL_DOMAINS)} startWithSignUp={params.mode === "signup"} />
      </div>
    </div>
  );
}
