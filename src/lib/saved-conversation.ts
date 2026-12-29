"use client";

import type { ConversationOutcome } from "./check-conversation";

type Checked = Extract<ConversationOutcome, { kind: "checked" }>;

export interface Turn {
  text: string;
  /** The screenshot or PDF the text was read from. */
  source?: { name: string; note?: string };
  outcome: Checked;
}

const KEY = "interncheck-conversation";

/**
 * Keeps the conversation in this tab only, so it survives a refresh and is gone when the tab closes.
 * It belongs to one student: anyone else signing in here starts empty.
 */
export function loadConversation(studentId: string): Turn[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { studentId: string; turns: Turn[] } | null;
    if (saved?.studentId === studentId) return saved.turns;
    clearConversation();
  } catch {
    clearConversation();
  }
  return [];
}

export function saveConversation(studentId: string, turns: Turn[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ studentId, turns }));
  } catch {
    // Storage can be switched off. The conversation still works until the page is closed.
  }
}

export function clearConversation() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
}
