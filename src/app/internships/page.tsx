import type { Metadata } from "next";
import Link from "next/link";
import { ResultLabel } from "@/components/check-result";
import { SampleTag } from "@/components/sample-tag";
import { formatDate, todayInIndia } from "@/lib/dates";
import { moneyReportText } from "@/lib/posts/money-reports";
import { parseFilters, searchConditions } from "@/lib/posts/filters";
import { FIELDS, MODES } from "@/lib/posts/schema";
import { requireStudent } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Internships" };

export default async function InternshipsPage({ searchParams }: PageProps<"/internships">) {
  await requireStudent("/internships");
  const filters = parseFilters(await searchParams);
  const filtering = Boolean(filters.q || filters.mode || filters.pay || filters.field);

  const supabase = await createClient();
  let query = supabase
    .from("internships")
    .select("id, role, company, location, mode, stipend, deadline, is_demo, money_report_count, poster:profiles!internships_poster_id_fkey(name), check:checks!internships_last_check_id_fkey(result)")
    .eq("status", "live")
    .or(`deadline.is.null,deadline.gte.${todayInIndia()}`);
  if (filters.mode) query = query.eq("mode", filters.mode);
  if (filters.pay) query = query.eq("is_paid", filters.pay === "paid");
  if (filters.field) query = query.eq("field", filters.field);
  for (const condition of searchConditions(filters.q)) query = query.or(condition);
  const { data: posts, error } = await query.order("created_at", { ascending: false }).limit(100);
  if (error) console.error("Could not load the board", error.message);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Internships</h1>
        <Link href="/internships/new" className="button">
          Post an internship
        </Link>
      </div>

      <form key={JSON.stringify(filters)} role="search" className="mt-6 grid grid-cols-2 items-end gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="q" className="text-sm font-medium">
            Search
          </label>
          <input id="q" name="q" type="search" defaultValue={filters.q} maxLength={60} className="field" />
        </div>
        <FilterSelect name="mode" label="Mode" value={filters.mode} options={Object.entries(MODES)} />
        <FilterSelect name="pay" label="Pay" value={filters.pay} options={[["paid", "Paid"], ["unpaid", "Unpaid"]]} />
        <FilterSelect name="field" label="Field" value={filters.field} options={FIELDS.map((field) => [field, field])} />
        <button className="button-quiet">Search</button>
      </form>

      {error ? (
        <p role="alert" className="mt-8 rounded-lg bg-danger-soft p-4 text-danger">
          We couldn&apos;t load the board. Refresh the page to try again.
        </p>
      ) : posts.length === 0 ? (
        <div className="mt-10">
          <p className="text-lg font-semibold">{filtering ? "Nothing matches your search." : "No internships yet."}</p>
          <p className="mt-1 text-muted">
            {filtering ? <Link href="/internships" className="text-brand underline">Clear the search and filters</Link> : "Found one? Post it for your classmates."}
          </p>
        </div>
      ) : (
        <>
          <p role="status" className="mt-6 text-sm text-muted">
            {posts.length} {posts.length === 1 ? "internship" : "internships"}
            {filtering && (
              <>
                {" "}
                found.{" "}
                <Link href="/internships" className="text-brand underline">
                  Clear
                </Link>
              </>
            )}
          </p>
          <ul className="mt-3 grid gap-4 md:grid-cols-2">
            {posts.map((post) => (
              <li key={post.id} className="relative flex flex-col rounded-lg border border-line bg-card p-5 hover:border-brand">
                <h2 className="text-lg font-semibold leading-snug">
                  <Link href={`/internships/${post.id}`} className="break-words after:absolute after:inset-0 after:rounded-lg">
                    {post.role}
                  </Link>
                  {post.is_demo && <SampleTag />}
                </h2>
                <p className="break-words text-muted">{post.company}</p>
                <p className="mt-3 break-words font-medium">{post.stipend}</p>
                <p className="break-words text-sm text-muted">
                  {/* Remote posts often give "Remote" as the location too. */}
                  {[...new Set([post.mode && MODES[post.mode], post.location].filter(Boolean))].join(", ")}
                </p>
                <p className="mb-4 mt-1 text-sm text-muted">{post.deadline ? `Apply by ${formatDate(post.deadline)}` : "No deadline given"}</p>
                {post.money_report_count > 0 && <p className="mb-3 text-sm font-semibold text-danger">{moneyReportText(post.money_report_count)}</p>}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line pt-3 text-sm">
                  {post.check && <ResultLabel result={post.check.result} />}
                  <span className="text-muted">Posted by {post.poster.name}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function FilterSelect({ name, label, value, options }: { name: string; label: string; value?: string; options: (readonly [string, string])[] }) {
  return (
    <div>
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <select id={name} name={name} defaultValue={value ?? ""} className="field">
        <option value="">Any</option>
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}
