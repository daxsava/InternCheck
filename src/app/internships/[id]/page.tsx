import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CheckSummary, type ShownCheck } from "@/components/check-result";
import { SampleTag } from "@/components/sample-tag";
import { formatDate, todayInIndia } from "@/lib/dates";
import { moneyReportText } from "@/lib/posts/money-reports";
import { MODES } from "@/lib/posts/schema";
import { requireStudent } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { ReportPanel } from "./report-panel";

export const metadata: Metadata = { title: "Internship" };

const NOT_ON_BOARD = {
  draft: "Only you can see this. It hasn't been checked since your last change.",
  needs_info: "Only you can see this. It needs changes before it can go on the board.",
  blocked: "Only you can see this. The bot blocked it.",
  hidden: "Only you can see this. It was hidden after reports from students.",
};

export default async function InternshipPage({ params }: PageProps<"/internships/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const student = await requireStudent(`/internships/${id}`);

  const supabase = await createClient();
  // The database only returns live posts and the student's own.
  const { data: post, error } = await supabase
    .from("internships")
    .select("*, poster:profiles!internships_poster_id_fkey(name), check:checks!internships_last_check_id_fkey(result, reasons, missing, risk_score)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load the post: ${error.message}`);
  if (!post) notFound();

  const live = post.status === "live";
  const own = post.poster_id === student.id;
  const { data: report, error: reportError } = await supabase.from("post_reports").select("type").eq("internship_id", id).eq("reporter_id", student.id).maybeSingle();
  if (reportError) throw new Error(`Could not load your report: ${reportError.message}`);
  const closed = post.deadline !== null && post.deadline < todayInIndia();
  const check: ShownCheck | null = post.check && {
    result: post.check.result,
    reasons: post.check.reasons as unknown as ShownCheck["reasons"],
    missing: post.check.missing as string[],
    riskScore: post.check.risk_score,
  };
  const details: [string, string | null][] = [
    ["Stipend", post.stipend],
    ["Mode", post.mode && MODES[post.mode]],
    ["Location", post.location],
    ["Field", post.field],
    ["Deadline", post.deadline && formatDate(post.deadline)],
    ["Contact", post.contact],
    ["Charges anything?", post.charges_fee === "yes" ? `Yes, ₹${Number(post.fee_amount).toLocaleString("en-IN")} for ${post.fee_reason}` : post.charges_fee === "not_sure" ? "The student who posted this isn't sure" : "No, according to the student who posted this"],
  ];

  return (
    <article className="mx-auto max-w-2xl space-y-7">
      <div>
        <Link href="/internships" className="inline-block py-2 text-sm font-medium text-brand underline">
          All internships
        </Link>
        <h1 className="mt-2 break-words text-3xl font-bold">
          {post.role || "Role not given"}
          {post.is_demo && <SampleTag />}
        </h1>
        <p className="mt-1 break-words text-lg">{post.company || "Company not given"}</p>
        <p className="mt-1 text-sm text-muted">Posted by {post.poster.name}</p>
      </div>

      {!live && <p className="rounded-lg border border-line bg-card p-4 font-medium">{NOT_ON_BOARD[post.status as keyof typeof NOT_ON_BOARD]}</p>}
      {post.money_report_count > 0 && <p className="rounded-lg bg-danger-soft p-4 font-semibold text-danger">{moneyReportText(post.money_report_count)}</p>}

      <dl className="grid gap-x-6 gap-y-4 border-y border-line py-5 sm:grid-cols-2">
        {details.map(
          ([label, value]) =>
            value && (
              <div key={label} className="min-w-0">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="break-words font-medium">{value}</dd>
              </div>
            ),
        )}
      </dl>

      <section>
        <h2 className="text-xl font-bold">About the internship</h2>
        <p className="mt-2 whitespace-pre-line break-words">{post.description || "No description given."}</p>
      </section>

      {/* A draft has changed since its last check, so the old result no longer fits. */}
      {check && post.status !== "draft" && <CheckSummary check={check} />}

      {live && (
        <section className="space-y-3">
          {closed ? (
            <p className="font-medium">Applications have closed.</p>
          ) : post.application_link ? (
            <>
              <a href={post.application_link} target="_blank" rel="noopener noreferrer nofollow" className="button w-full sm:w-auto">
                Apply<span className="sr-only"> (opens in a new tab)</span>
              </a>
              <p className="break-all text-sm text-muted">Opens {new URL(post.application_link).host} in a new tab.</p>
            </>
          ) : (
            <p className="font-medium">To apply, use the contact above.</p>
          )}
        </section>
      )}
      {live && !own && <ReportPanel postId={post.id} reported={report?.type ?? null} />}
      {live && own && <p className="rounded-lg bg-warn-soft p-4 font-medium">Asked to pay later? Stop. Edit this post to say the company charges money.</p>}
      {own && post.times_hidden < 2 && (
        <Link href={`/internships/${post.id}/edit`} className="button-quiet">
          Edit post
        </Link>
      )}
    </article>
  );
}
