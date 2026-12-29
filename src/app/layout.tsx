import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/header";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "InternCheck", template: "%s | InternCheck" },
  description: "Internships shared by PDEU students, checked for scams before you see them.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded focus:bg-card focus:p-3">
          Skip to content
        </a>
        <Header />
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-12">
          {children}
        </main>
        <footer className="border-t border-line px-4 py-6 text-center text-sm text-muted">
          <p>A student project. Never pay to get an internship.</p>
          <Link href="/about-bot" className="inline-block py-2 font-medium text-brand underline">
            About the bot
          </Link>
        </footer>
      </body>
    </html>
  );
}
