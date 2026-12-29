import type { Metadata } from "next";
import { requireStudent } from "@/lib/session";
import { Checker } from "./checker";

export const metadata: Metadata = { title: "Check a message" };

export default async function CheckPage() {
  const student = await requireStudent("/check");
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="title">Check a message</h1>
      <p className="mt-4 text-lg">Got an internship message that feels wrong? Our bot looks for scam signs. We don&apos;t save your messages.</p>
      <Checker studentId={student.id} />
    </div>
  );
}
