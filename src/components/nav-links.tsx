"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/internships", label: "Internships", icon: "M4 4h7v9H4zM13 4h7v5h-7zM13 12h7v8h-7zM4 16h7v4H4z" },
  { href: "/internships/new", label: "Post", icon: "M12 5v14M5 12h14" },
  { href: "/check", label: "Check", icon: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13M15.5 15.5 21 21M8 10.6l2 2 3.2-3.6" },
  { href: "/my-posts", label: "My posts", icon: "M6 3h9l4 4v14H6zM9 11h7M9 15h7" },
];

/** A row in the header on wide screens, and a tab bar at the bottom of phones. */
export function NavLinks({ signedIn }: { signedIn: boolean }) {
  const path = usePathname();
  const isCurrent = (href: string) => (href === "/internships" ? path.startsWith(href) && path !== "/internships/new" : path === href);
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 flex justify-around bg-brand-dark px-2 pb-[env(safe-area-inset-bottom)] md:static md:gap-1 md:bg-transparent md:p-0"
    >
      {LINKS.filter(({ href }) => signedIn || href !== "/my-posts").map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent(href) ? "page" : undefined}
          className="group flex min-h-[4.25rem] flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold text-white/85 hover:text-white aria-[current]:text-marker md:min-h-11 md:flex-none md:flex-row md:rounded-full md:px-4 md:text-sm md:hover:bg-white/15 md:aria-[current]:bg-brand-dark"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-6 md:hidden">
            <path d={icon} />
          </svg>
          {label}
        </Link>
      ))}
    </nav>
  );
}
