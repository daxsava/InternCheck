"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { CheckSummary, ResultLabel } from "@/components/check-result";
import { ScreenshotReader } from "@/components/screenshot-reader";
import type { FoundIdentifier } from "@/lib/check-conversation";
import { type Turn, clearConversation, loadConversation, saveConversation } from "@/lib/saved-conversation";
import { checkMessagesAction } from "./actions";
import { CampusReports } from "./campus-reports";
import { newReasons } from "./changes";
import { NextSteps } from "./next-steps";

const never = () => () => {};

export function Checker({ studentId }: { studentId: string }) {
  // The saved conversation is only in the browser, so wait until the page is running there.
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  return inBrowser ? (
    <Conversation studentId={studentId} />
  ) : (
    <p role="status" className="mt-6 text-muted">
      Loading…
    </p>
  );
}

function Conversation({ studentId }: { studentId: string }) {
  const [turns, setTurns] = useState<Turn[]>(() => loadConversation(studentId));
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState<string>();
  const [pending, start] = useTransition();
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const justChecked = useRef(false);

  useEffect(() => {
    if (justChecked.current) resultHeading.current?.focus();
    justChecked.current = false;
  }, [turns]);

  function update(next: Turn[]) {
    setTurns(next);
    saveConversation(studentId, next);
  }

  function check(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) {
      setMessage("Paste a message first.");
      input.current?.focus();
      return;
    }
    setMessage(undefined);
    start(async () => {
      try {
        const outcome = await checkMessagesAction([...turns.map((turn) => turn.text), text]);
        if (outcome.kind === "failed") return setMessage(outcome.message);
        justChecked.current = true;
        update([...turns, { text, outcome }]);
        setDraft("");
      } catch {
        setMessage("We couldn't reach the server. Check your connection and try again. Your text is still here.");
      }
    });
  }

  function clear() {
    clearConversation();
    setTurns([]);
    setDraft("");
    setMessage(undefined);
    input.current?.focus();
  }

  function markReported(updated: FoundIdentifier[]) {
    const last = turns.at(-1);
    if (!last) return;
    const same = (a: FoundIdentifier) => (b: FoundIdentifier) => a.type === b.type && a.value === b.value;
    const known = last.outcome.identifiers.map((item) => updated.find(same(item)) ?? item);
    const identifiers = [...known, ...updated.filter((item) => !known.some(same(item)))];
    update([...turns.slice(0, -1), { ...last, outcome: { ...last.outcome, identifiers } }]);
  }

  const latest = turns.at(-1);
  const previous = turns.at(-2);

  return (
    <div className="mt-6 space-y-5">
      <ol aria-label="Conversation" className="space-y-5">
        {turns.map((turn, i) => (
          <li key={i} className="space-y-3">
            <div className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-brand px-5 py-4 text-white">
              <p className="text-sm font-medium text-white/85">Message {i + 1}</p>
              <p tabIndex={0} className="max-h-60 overflow-y-auto whitespace-pre-line break-words">{turn.text}</p>
            </div>
            {turn !== latest && <ResultLabel result={turn.outcome.check.result} />}
          </li>
        ))}
        {pending && (
          <li className="rise">
            <p className="scan ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-brand px-5 py-4 text-white">
              <span className="line-clamp-6 whitespace-pre-line break-words">{draft}</span>
            </p>
          </li>
        )}
      </ol>

      {latest && (
        <>
          <CheckSummary check={latest.outcome.check} headingRef={resultHeading}>
            {previous && <Changes added={newReasons(previous.outcome.check, latest.outcome.check)} />}
          </CheckSummary>
          <CampusReports key={turns.length} identifiers={latest.outcome.identifiers} onReported={markReported} />
          <NextSteps />
        </>
      )}

      <form onSubmit={check} noValidate className="space-y-4 panel">
        <div>
          <label htmlFor="message" className="subtitle block pb-1.5">
            {latest ? "Add a later message" : "Paste the message"}
          </label>
          <p id="message-hint" className="text-sm text-muted">
            {latest ? "Did they send something after this? The bot rechecks the whole conversation." : "Remove any OTPs and account numbers first."}
          </p>
          <textarea
            ref={input}
            id="message"
            rows={latest ? 4 : 7}
            maxLength={5000}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            aria-describedby="message-hint message-problem"
            className="field"
          />
        </div>
        <ScreenshotReader label="Or use a screenshot" useLabel="Use this text" onUse={(text) => setDraft((current) => (current.trim() ? `${current.trim()}\n${text}` : text))} />
        <div id="message-problem" role="alert">
          {message && <p className="rounded-xl bg-danger-soft p-4 text-danger">{message}</p>}
        </div>
        <div className="flex flex-wrap gap-3">
          <button className="button" disabled={pending}>
            {pending ? "Checking…" : latest ? "Check again" : "Check message"}
          </button>
          {latest && (
            <button type="button" onClick={clear} disabled={pending} className="button-quiet">
              Clear conversation
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function Changes({ added }: { added: string[] }) {
  return (
    <div className="mt-4 border-t border-current/20 pt-3">
      <h3 className="font-semibold">Since the last message</h3>
      {added.length === 0 ? (
        <p className="mt-1">Nothing new. Anything found earlier still counts.</p>
      ) : (
        <ul className="mt-1 space-y-1.5">
          {added.map((reason) => (
            <li key={reason} className="break-words">
              <strong>New:</strong> {reason}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
