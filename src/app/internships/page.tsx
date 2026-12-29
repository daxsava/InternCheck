import type { Metadata } from "next";
import Link from "next/link";
import { Flyer } from "@/components/flyer";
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
    .select("id, role, company, field, location, mode, stipend, deadline, is_demo, money_report_count, poster:profiles!internships_poster_id_fkey(name), check:checks!internships_last_check_id_fkey(result)")
    .eq("status", "live")
    .or(`deadline.is.null,deadline.gte.${todayInIndia()}`);
  if (filters.mode) query = query.eq("mode", filters.mode);
  if (filters.pay) query = query.eq("is_paid", filters.pay === "paid");
  if (filters.field) query = query.eq("field", filters.field);
  for (const condition of searchConditions(filters.q)) query = query.or(condition);
  const { data: posts, error } = await query.order("created_at", { ascending: false }).limit(100);
  if (error) console.error("Could not load the board", error.message);

  return (
    <div className="felt bleed -mb-8 -mt-[calc(2rem+1px)] min-h-[80dvh] flex-1 pb-20 pt-10 sm:-mb-12 sm:-mt-[calc(3rem+1px)]">
      <div className="flex flex-wrap items-end justify-between gap-4 text-white">
        <h1 className="title">Internships</h1>
        <Link href="/internships/new" className="button-marker">
          Post an internship
        </Link>
      </div>

      <form key={JSON.stringify(filters)} role="search" className="panel sheet mt-7 grid grid-cols-2 items-end gap-3 text-ink md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <div className="col-span-2 md:col-span-1">
          <label htmlFor="q" className="text-sm font-bold">
            Search
          </label>
          <input id="q" name="q" type="search" defaultValue={filters.q} maxLength={60} className="field" />
        </div>
        <FilterSelect name="mode" label="Mode" value={filters.mode} options={Object.entries(MODES)} />
        <FilterSelect name="pay" label="Pay" value={filters.pay} options={[["paid", "Paid"], ["unpaid", "Unpaid"]]} />
        <FilterSelect name="field" label="Field" value={filters.field} options={FIELDS.map((field) => [field, field])} />
        <button className="button">Search</button>
      </form>

      {error ? (
        <p role="alert" className="mt-8 rounded-xl bg-danger-soft p-4 font-medium text-danger">
          We couldn&apos;t load the board. Refresh the page to try again.
        </p>
      ) : posts.length === 0 ? (
        <div className="mt-14 text-white">
          <p className="subtitle">{filtering ? "Nothing matches your search." : "No internships yet."}</p>
          <p className="mt-3 text-lg">
            {filtering ? <Link href="/internships" className="font-bold text-marker underline">Clear the search and filters</Link> : "Found one? Post it for your classmates."}
          </p>
        </div>
      ) : (
        <>
          <p role="status" className="mt-6 font-medium text-white">
            {posts.length} {posts.length === 1 ? "internship" : "internships"}
            {filtering && (
              <>
                {" "}
                found.{" "}
                <Link href="/internships" className="font-bold text-marker underline">
                  Clear
                </Link>
              </>
            )}
          </p>
          <ul className="flyers mt-7 grid gap-x-7 gap-y-11 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <li key={post.id}>
                <Flyer
                  href={`/internships/${post.id}`}
                  role={post.role}
                  company={post.company}
                  stipend={post.stipend}
                  // Remote posts often give "Remote" as the location too.
                  place={[...new Set([post.mode && MODES[post.mode], post.location].filter(Boolean))].join(", ")}
                  field={post.field}
                  deadline={post.deadline ? `Apply by ${formatDate(post.deadline)}` : "No deadline given"}
                  isDemo={post.is_demo}
                  result={post.check?.result}
                  postedBy={post.poster.name}
                  warning={post.money_report_count > 0 ? moneyReportText(post.money_report_count) : undefined}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function FilterSelect({ name, label, value, options }: { name: string; label: string; value?: string; options: (readonly [string, string])[] }) {
  return (
    <div>
      <label htmlFor={name} className="text-sm font-bold">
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
