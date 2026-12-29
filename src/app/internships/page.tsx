import type { Metadata } from "next";
import { requireStudent } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Internships" };

/** A plain list for now. Phase 4 adds cards, search, filters and the details page. */
export default async function InternshipsPage() {
  await requireStudent("/internships");
  const supabase = await createClient();
  const { data: posts, error } = await supabase
    .from("internships")
    .select("id, role, company, location, stipend, is_demo")
    .eq("status", "live")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <>
      <h1 className="text-3xl font-bold">Internships</h1>
      {error ? (
        <p role="alert" className="mt-6 rounded-lg bg-danger-soft p-4 text-danger">
          We couldn&apos;t load the board. Refresh the page to try again.
        </p>
      ) : posts.length === 0 ? (
        <p className="mt-6 text-muted">No internships yet.</p>
      ) : (
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {posts.map((post) => (
            <li key={post.id} className="py-4">
              <h2 className="text-lg font-semibold">
                {post.role}
                {post.is_demo && <span className="ml-2 rounded border border-line px-1.5 py-0.5 align-middle text-xs font-medium text-muted">Sample</span>}
              </h2>
              <p className="text-muted">{[post.company, post.location, post.stipend].filter(Boolean).join(", ")}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
