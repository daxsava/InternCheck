import type { Metadata } from "next";
import Link from "next/link";
import { ResultLabel } from "@/components/check-result";
import { SampleTag } from "@/components/sample-tag";
import { todayInIndia } from "@/lib/dates";
import { moneyReportText } from "@/lib/posts/money-reports";
import type { PostStatus } from "@/lib/run-check";
import { requireStudent } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "My posts" };

const STATUS: Record<PostStatus, string> = {
  live: "On the board",
  draft: "Not on the board. Check it again to post it",
  needs_info: "Not on the board. It needs changes",
  blocked: "Blocked by the bot",
  hidden: "Hidden after student reports",
};

export default async function MyPostsPage() {
  const student = await requireStudent("/my-posts");
  const supabase = await createClient();
  const { data: posts, error } = await supabase
    .from("internships")
    .select("id, role, company, status, deadline, times_hidden, money_report_count, is_demo, check:checks!internships_last_check_id_fkey(result, reasons, missing)")
    .eq("poster_id", student.id)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (error) console.error("Could not load a student's posts", error.message);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-bold">My posts</h1>
      {error ? (
        <p role="alert" className="mt-6 rounded-lg bg-danger-soft p-4 text-danger">
          We couldn&apos;t load your posts. Refresh the page to try again.
        </p>
      ) : posts.length === 0 ? (
        <div className="mt-8">
          <p className="text-lg font-semibold">You haven&apos;t posted anything yet.</p>
          <p className="mt-1 text-muted">Found an internship? Share it with your classmates.</p>
          <Link href="/internships/new" className="button mt-5">
            Post an internship
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {posts.map((post) => {
            const reasons = (post.check?.reasons ?? []) as unknown as { reason: string }[];
            const notes = [...reasons.map(({ reason }) => reason), ...((post.check?.missing ?? []) as string[]).map((item) => `Missing: ${item}`)];
            const forGood = post.status === "hidden" && post.times_hidden >= 2;
            const expired = post.status === "live" && post.deadline !== null && post.deadline < todayInIndia();
            return (
              <li key={post.id} className="rounded-lg border border-line bg-card p-5">
                <h2 className="break-words text-lg font-semibold leading-snug">
                  {post.role || "Role not given"}
                  {post.is_demo && <SampleTag />}
                </h2>
                <p className="break-words text-muted">{post.company || "Company not given"}</p>
                <p className="mt-3 font-semibold">{expired ? "Off the board because the deadline has passed" : forGood ? "Hidden for good after two rounds of reports" : STATUS[post.status]}</p>
                {/* After an unchecked edit the old result no longer describes the post. */}
                {post.check && post.status !== "draft" && (
                  <div className="mt-1">
                    <ResultLabel result={post.check.result} />
                    {notes.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-5">
                        {notes.map((note) => (
                          <li key={note} className="break-words">
                            {note}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                {post.money_report_count > 0 && <p className="mt-3 font-semibold text-danger">{moneyReportText(post.money_report_count)}</p>}
                <div className="mt-4 flex flex-wrap gap-3">
                  {!forGood && (
                    <Link href={`/internships/${post.id}/edit`} className="button-quiet">
                      {post.status === "live" ? "Edit" : "Edit and recheck"}
                      <span className="sr-only">: {post.role || "post"}</span>
                    </Link>
                  )}
                  <Link href={`/internships/${post.id}`} className="inline-flex min-h-11 items-center px-2 font-semibold text-brand underline">
                    View<span className="sr-only">: {post.role || "post"}</span>
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
