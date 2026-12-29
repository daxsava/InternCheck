"use client";

import "./globals.css";

/** Shown only when the page frame itself fails, so it brings its own page. */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <title>Something went wrong | InternCheck</title>
        <main role="alert" className="mx-auto max-w-2xl px-4 py-12">
          <h1 className="text-3xl font-bold">Something went wrong</h1>
          <p className="mt-2 text-muted">InternCheck isn&apos;t loading right now. Please try again.</p>
          <button type="button" onClick={() => retry()} className="button mt-6">
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
