import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { PostEditor } from "../../post-editor";
import { todayInIndia } from "@/lib/dates";
import { toForm } from "@/lib/posts/schema";
import { requireStudent } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Edit post" };

export default async function EditInternshipPage({ params }: PageProps<"/internships/[id]/edit">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const student = await requireStudent(`/internships/${id}/edit`);
  const supabase = await createClient();
  const { data: post, error } = await supabase.from("internships").select("*").eq("id", id).eq("poster_id", student.id).maybeSingle();
  if (error) throw new Error(`Could not load the post: ${error.message}`);
  if (!post) notFound();
  if (post.status === "hidden" && post.times_hidden >= 2) redirect(`/internships/${id}`);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-bold">Edit post</h1>
      <p className="mt-2 text-muted">
        {post.status === "live"
          ? "If you change anything, the post leaves the board until it passes the check again."
          : post.status === "hidden"
            ? "Students reported this post. Correct what was wrong, then check again. If it's hidden a second time, it stays hidden."
            : "Make your changes, then check again."}
      </p>
      <PostEditor today={todayInIndia()} saved={{ id: post.id, form: toForm(post) }} />
    </div>
  );
}
