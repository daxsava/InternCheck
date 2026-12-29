import Link from "next/link";
import { NavLinks } from "@/components/nav-links";
import { SignOutButton } from "@/components/sign-out-button";
import { getStudent } from "@/lib/session";

export async function Header() {
  const student = await getStudent();
  return (
    <header className="bg-brand text-white [&_:focus-visible]:outline-marker">
      <div className="mx-auto flex max-w-6xl items-center gap-x-6 px-4 py-2 sm:px-6">
        <Link href="/" className="poster mr-auto py-2 text-2xl">
          Intern<span className="marked ml-0.5">Check</span>
        </Link>
        <NavLinks signedIn={student !== null} />
        {student ? (
          <SignOutButton name={student.name} />
        ) : (
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-bold text-ink hover:bg-marker">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
