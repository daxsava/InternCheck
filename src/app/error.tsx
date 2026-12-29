"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div role="alert">
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-muted">We couldn&apos;t load this page. Please try again.</p>
      <button type="button" onClick={() => retry()} className="button mt-6">
        Try again
      </button>
    </div>
  );
}
