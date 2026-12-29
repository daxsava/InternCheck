"use client";

import { signOut } from "@/app/login/actions";
import { clearConversation } from "@/lib/saved-conversation";

export function SignOutButton({ name }: { name: string }) {
  return (
    <form action={signOut} onSubmit={clearConversation}>
      <button className="cursor-pointer py-2.5 hover:text-brand" title={`Signed in as ${name}`}>
        Sign out
      </button>
    </form>
  );
}
