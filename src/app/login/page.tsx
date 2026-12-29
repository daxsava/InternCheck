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
    <div className="mx-auto max-w-md">
      {params.problem === "link" && (
        <p role="alert" className="mb-5 rounded-lg bg-danger-soft p-4 text-danger">
          That link didn&apos;t work. It may have expired or been used already. Try signing in, or sign up again for a new link.
        </p>
      )}
      <AuthForm next={next} domains={parseDomains(process.env.ALLOWED_EMAIL_DOMAINS)} startWithSignUp={params.mode === "signup"} />
    </div>
  );
}
