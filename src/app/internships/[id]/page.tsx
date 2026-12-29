import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CheckSummary, type ShownCheck } from "@/components/check-result";
import { paperFor } from "@/components/flyer";
import { SampleTag } from "@/components/sample-tag";
import { formatDate, todayInIndia } from "@/lib/dates";
import { applyLinkFits } from "@/lib/detector/links";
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
    <article className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 space-y-7">
        <div className={`px-6 pb-8 pt-5 shadow-sheet sm:px-9 sm:pb-10 ${paperFor(post.field)}`}>
          <Link href="/internships" className="inline-block py-2 text-sm font-bold underline">
            All internships
          </Link>
          <h1 className="poster mt-4 break-words text-[clamp(3rem,11vw,5.5rem)] leading-[0.9]">{post.role || "Role not given"}</h1>
          <p className="mt-4 break-words text-xl font-bold">
            {post.company || "Company not given"}
            {post.is_demo && <SampleTag />}
          </p>
          <p className="mt-1 font-medium">Posted by {post.poster.name}</p>
        </div>

        {!live && <p className="panel font-bold">{NOT_ON_BOARD[post.status as keyof typeof NOT_ON_BOARD]}</p>}
        {post.money_report_count > 0 && <p className="rounded-2xl bg-danger p-5 text-lg font-bold text-white">{moneyReportText(post.money_report_count)}</p>}

        <dl className="panel grid gap-x-6 gap-y-5 sm:grid-cols-2">
          {details.map(
            ([label, value]) =>
              value && (
                <div key={label} className="min-w-0">
                  <dt className="text-sm font-medium text-muted">{label}</dt>
                  <dd className="break-words text-lg font-bold leading-snug">{value}</dd>
                </div>
              ),
          )}
        </dl>

        <section>
          <h2 className="subtitle">About the internship</h2>
          <p className="mt-3 max-w-[65ch] whitespace-pre-line break-words text-lg">{post.description || "No description given."}</p>
        </section>
      </div>

      <div className="min-w-0 space-y-6 lg:sticky lg:top-24">
        {/* A draft has changed since its last check, so the old result no longer fits. */}
        {check && post.status !== "draft" && <CheckSummary check={check} />}

        {live && (
          <section>
            {closed ? (
              <p className="panel font-bold">Applications have closed.</p>
            ) : post.application_link ? (
              <>
                <a href={post.application_link} target="_blank" rel="noopener noreferrer nofollow" className="button w-full text-lg">
                  Apply<span className="sr-only"> (opens in a new tab)</span>
                </a>
                <p className="mt-2 break-all text-center text-sm text-muted">Opens {new URL(post.application_link).host} in a new tab.</p>
                {!applyLinkFits(post.application_link, post.company) && (
                  <p className="mt-2 rounded-xl bg-warn-soft p-4 font-medium">This address doesn&apos;t include the company&apos;s name. Check that it&apos;s really theirs before you share any details.</p>
                )}
              </>
            ) : (
              <p className="panel font-bold">To apply, use the contact above.</p>
            )}
          </section>
        )}
        {live && !own && <ReportPanel postId={post.id} reported={report?.type ?? null} />}
        {live && own && <p className="rounded-xl bg-warn-soft p-4 font-medium">Asked to pay later? Stop. Edit this post to say the company charges money.</p>}
        {own && post.times_hidden < 2 && (
          <Link href={`/internships/${post.id}/edit`} className="button-quiet w-full">
            Edit post
          </Link>
        )}
      </div>
    </article>
  );
}
