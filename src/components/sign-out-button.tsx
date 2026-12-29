"use client";

import { signOut } from "@/app/login/actions";
import { clearConversation } from "@/lib/saved-conversation";

/** College Google names often start with a roll number and are in capitals. */
function firstName(name: string): string {
  const word = name.split(/\s+/).find((part) => part && !/\d/.test(part));
  return word ? word[0]!.toUpperCase() + word.slice(1).toLowerCase() : "";
}

export function SignOutButton({ name }: { name: string }) {
  return (
    <form action={signOut} onSubmit={clearConversation} className="flex items-center gap-3 lg:border-l-2 lg:border-line lg:pl-4">
      <span className="hidden max-w-36 truncate font-bold lg:block">{firstName(name)}</span>
      <button className="min-h-11 cursor-pointer whitespace-nowrap rounded-full border-2 border-ink/25 px-4 text-sm font-bold hover:border-brand hover:text-brand" title={`Signed in as ${name}`}>
        Sign out
      </button>
    </form>
  );
}
