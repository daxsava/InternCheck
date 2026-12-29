import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1 className="text-3xl font-bold">We couldn&apos;t find that page</h1>
      <p className="mt-2 text-muted">If it was an internship, it may have been changed, hidden or removed.</p>
      <Link href="/internships" className="button mt-6">
        Go to the board
      </Link>
    </>
  );
}
