import type { Metadata } from "next";
import { todayInIndia } from "@/lib/dates";
import { requireStudent } from "@/lib/session";
import { PostEditor } from "../post-editor";

export const metadata: Metadata = { title: "Post an internship" };

export default async function NewInternshipPage() {
  await requireStudent("/internships/new");
  return (
    <div>
      <h1 className="title">Post an internship</h1>
      <p className="mt-4 max-w-xl text-lg">Our bot checks it first. It goes on the board only if no scam signs are found.</p>
      <PostEditor today={todayInIndia()} />
    </div>
  );
}
