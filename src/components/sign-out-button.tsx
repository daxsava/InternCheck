"use client";

import { signOut } from "@/app/login/actions";
import { clearConversation } from "@/lib/saved-conversation";

export function SignOutButton({ name }: { name: string }) {
  return (
    <form action={signOut} onSubmit={clearConversation}>
      <button className="min-h-11 cursor-pointer rounded-full border-2 border-white/40 px-4 text-sm font-bold hover:border-white" title={`Signed in as ${name}`}>
        Sign out
      </button>
    </form>
  );
}
