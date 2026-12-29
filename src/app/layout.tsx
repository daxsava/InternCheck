import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import Link from "next/link";
import { Header } from "@/components/header";
import "./globals.css";

/** Downloaded when the site is built and served from our own address. The extra subset holds the ₹ sign. */
const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

export const metadata: Metadata = {
  title: { default: "InternCheck", template: "%s | InternCheck" },
  description: "Internships shared by PDEU students, checked for scams before you see them.",
};

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="flex min-h-dvh flex-col pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-card focus:p-3">
          Skip to content
        </a>
        <Header />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
          {children}
        </main>
        <footer className="bg-ink px-4 py-8 text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 sm:px-2">
            <p className="poster text-2xl">Never pay to get an internship.</p>
            <p className="text-sm text-white/80">
              A student project.{" "}
              <Link href="/about-bot" className="inline-block py-2 font-semibold text-marker underline">
                About the bot
              </Link>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
