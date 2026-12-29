import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";
import { getStudent } from "@/lib/session";

export async function Header() {
  const student = await getStudent();
  return (
    <header className="border-b border-line bg-card">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2.5">
        <Link href="/" className="mr-auto py-2 text-lg font-bold tracking-tight">
          Intern<span className="text-brand">Check</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-x-4 text-sm font-medium">
          <Link href="/internships" className="py-2.5 hover:text-brand">
            Internships
          </Link>
          <Link href="/internships/new" className="py-2.5 hover:text-brand">
            Post
          </Link>
          <Link href="/check" className="py-2.5 hover:text-brand">
            Check
          </Link>
          {student && (
            <Link href="/my-posts" className="py-2.5 hover:text-brand">
              My posts
            </Link>
          )}
          {student ? (
            <SignOutButton name={student.name} />
          ) : (
            <Link href="/login" className="py-2.5 text-brand hover:text-brand-dark">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
