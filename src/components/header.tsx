import Link from "next/link";
import { NavLinks } from "@/components/nav-links";
import { SignOutButton } from "@/components/sign-out-button";
import { getStudent } from "@/lib/session";

export async function Header() {
  const student = await getStudent();
  return (
    <header className="z-30 border-b-[3px] border-ink bg-card text-ink md:sticky md:top-0">
      <div className="mx-auto flex max-w-6xl items-center gap-x-4 px-4 py-2 sm:px-6 md:py-3">
        <Link href="/" className="poster mr-auto py-2 text-3xl">
          Intern<span className="marked ml-0.5">Check</span>
        </Link>
        <NavLinks signedIn={student !== null} />
        {student ? (
          <SignOutButton name={student.name} />
        ) : (
          <Link href="/login" className="button min-h-11 whitespace-nowrap px-5 py-2">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
