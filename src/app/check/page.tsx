import type { Metadata } from "next";
import { requireStudent } from "@/lib/session";
import { Checker } from "./checker";

export const metadata: Metadata = { title: "Check a message" };

export default async function CheckPage() {
  const student = await requireStudent("/check");
  return <Checker studentId={student.id} />;
}
