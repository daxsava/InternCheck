"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { CheckSummary, ResultLabel } from "@/components/check-result";
import { FileIcon, FilePicker, type Source } from "@/components/file-picker";
import type { FoundIdentifier } from "@/lib/check-conversation";
import { MAX_MESSAGE_LENGTH } from "@/lib/limits";
import { type Turn, clearConversation, loadConversation, saveConversation } from "@/lib/saved-conversation";
import { checkMessagesAction } from "./actions";
import { CampusReports } from "./campus-reports";
import { newReasons } from "./changes";
import { LinkReports } from "./link-reports";
import { NextSteps } from "./next-steps";

/** Made-up messages to try. They only fill in the box. */
const EXAMPLES = [
  { label: "A fake Infosys link", text: "Infosys has launched its internship programme for 2027 students. No interview needed. Apply here: https://student-offers.example/infosys" },
  { label: "A fee before joining", text: "Congratulations! You are selected for our marketing internship. Pay ₹999 today to quickhire.demo@examplebank to confirm your seat." },
  { label: "A normal invite", text: "Hello, thank you for applying to our marketing internship. Your interview with the team lead is on Monday at 11 am." },
];

const never = () => () => {};

export function Checker({ studentId }: { studentId: string }) {
  // The saved conversation is only in the browser, so wait until the page is running there.
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  return inBrowser ? (
    <Conversation studentId={studentId} />
  ) : (
    <div className="felt bleed -mb-8 -mt-8 min-h-[80dvh] flex-1 pt-10 text-white sm:-mb-12 sm:-mt-12 sm:pt-16">
      <p role="status">Loading…</p>
    </div>
  );
}

function Conversation({ studentId }: { studentId: string }) {
  const [turns, setTurns] = useState<Turn[]>(() => loadConversation(studentId));
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState<string>();
  const [reading, setReading] = useState(false);
  const [file, setFile] = useState<{ text: string; source: Source }>();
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
    send(text);
  }

  /** A file goes straight to its result. Anything typed beside it is checked with it. */
  function checkFile(text: string, source: Source) {
    const all = [draft.trim(), text].filter(Boolean).join("\n");
    const long = all.length > MAX_MESSAGE_LENGTH;
    const notes = [source.note, long && "It is very long, so only the first part was checked."].filter(Boolean).join(" ");
    send(all.slice(0, MAX_MESSAGE_LENGTH), { name: source.name, note: notes || undefined });
  }

  function send(text: string, source?: Source) {
    setFile(source && { text, source });
    setMessage(undefined);
    start(async () => {
      try {
        const outcome = await checkMessagesAction([...turns.map((turn) => turn.text), text]);
        if (outcome.kind === "failed") return setMessage(outcome.message);
        justChecked.current = true;
        update([...turns, { text, source, outcome }]);
        setDraft("");
        setFile(undefined);
      } catch {
        setMessage("We couldn't reach the server. Check your connection and try again. Nothing was lost.");
      }
    });
  }

  function clear() {
    clearConversation();
    setTurns([]);
    setDraft("");
    setFile(undefined);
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

  const form = (
    <form onSubmit={check} noValidate className="panel sheet space-y-5 text-ink">
      <div>
        <label htmlFor="message" className="subtitle block pb-1.5">
          {latest ? "Add a later message" : "Paste the message"}
        </label>
        <p id="message-hint" className="text-sm text-muted">
          {latest ? "Did the same person send something after this? The bot rechecks the whole conversation. For a different offer, start a new check." : "Include any links. Remove OTPs and account numbers first."}
        </p>
        <textarea
          ref={input}
          id="message"
          rows={latest ? 4 : 7}
          maxLength={MAX_MESSAGE_LENGTH}
          disabled={reading || pending}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          aria-describedby="message-hint message-problem"
          className="field"
        />
      </div>
      {pending && file ? (
        <div role="status" className="scan flex min-h-24 items-center gap-4 rounded-xl bg-brand-soft p-4">
          <FileIcon className="size-12 shrink-0 text-brand" />
          <div className="min-w-0">
            <p className="truncate font-bold">{file.source.name}</p>
            <p className="text-sm">Looking for scam signs…</p>
          </div>
        </div>
      ) : (
        <FilePicker label="Or add a screenshot or PDF" busy={pending} onReading={setReading} onText={checkFile} />
      )}
      <div id="message-problem" role="alert">
        {message && (
          <div className="rounded-xl bg-danger-soft p-4 text-danger">
            <p>{message}</p>
            {file && (
              <button type="button" onClick={() => send(file.text, file.source)} className="min-h-11 cursor-pointer break-all text-left font-bold underline">
                Try {file.source.name} again
              </button>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <button className={`button ${latest ? "" : "min-h-14 w-full text-lg"}`} disabled={pending || reading}>
          {pending ? "Checking…" : latest ? "Check again" : "Check message"}
        </button>
      </div>
    </form>
  );

  if (!latest) {
    return (
      <div className="felt bleed -mb-8 -mt-8 min-h-[80dvh] flex-1 pb-16 pt-8 text-white sm:-mb-12 sm:-mt-12 sm:pt-14">
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.1fr] lg:grid-rows-[auto_1fr] lg:gap-x-14">
          <div>
            <h1 className="poster text-[clamp(3rem,14.5vw,5.75rem)] leading-[0.92] lg:text-[clamp(4.75rem,6.8vw,5.75rem)]">
              Got an offer? <span className="marked swipe whitespace-nowrap">Check it</span> first.
            </h1>
            <p className="mt-6 max-w-md text-lg font-medium">Our bot reads the message, opens its links to see where they really go, and tells you what looks wrong.</p>
            <p className="mt-2 max-w-md text-white/85">We don&apos;t save your messages.</p>
          </div>
          <div className={`lg:col-start-2 lg:row-span-2 lg:row-start-1 ${pending ? "scan rounded-2xl" : ""}`}>{form}</div>
          <div>
            <h2 className="font-bold">No message? Try one of ours:</h2>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {EXAMPLES.map(({ label, text }) => (
                <button
                  key={label}
                  type="button"
                  disabled={pending || reading}
                  onClick={() => {
                    setDraft(text);
                    setMessage(undefined);
                    input.current?.focus();
                  }}
                  className="min-h-12 cursor-pointer rounded-full border-2 border-white/60 px-5 font-bold hover:border-marker hover:text-marker"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title">Your check</h1>
        <button type="button" onClick={clear} disabled={pending || reading} className="button">
          New check
        </button>
      </div>
      <div className="mt-7 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8">
        <ol aria-label="Conversation" className="min-w-0 space-y-4">
          {turns.map((turn, i) => (
            <li key={i} className="space-y-2.5">
              <div className="ml-auto w-fit max-w-[92%] rounded-2xl rounded-br-sm bg-brand px-5 py-4 text-white">
                <p className="text-sm font-medium text-white/85">Message {i + 1}</p>
                {turn.source ? (
                  <>
                    <p className="flex items-center gap-2 font-bold">
                      <FileIcon className="size-6 shrink-0" />
                      <span className="min-w-0 break-all">{turn.source.name}</span>
                    </p>
                    {turn.source.note && <p className="mt-1 text-sm">{turn.source.note}</p>}
                    <details className="mt-1 text-sm">
                      <summary className="min-h-11 cursor-pointer content-center font-medium underline">See what the bot read</summary>
                      <p tabIndex={0} className="max-h-60 overflow-y-auto whitespace-pre-line break-words">{turn.text}</p>
                    </details>
                  </>
                ) : (
                  <p tabIndex={0} className="max-h-60 overflow-y-auto whitespace-pre-line break-words">{turn.text}</p>
                )}
              </div>
              {turn !== latest && <ResultLabel result={turn.outcome.check.result} />}
            </li>
          ))}
          {pending && (
            <li className="rise">
              <p className="scan ml-auto w-fit max-w-[92%] rounded-2xl rounded-br-sm bg-brand px-5 py-4 text-white">
                <span className="line-clamp-6 whitespace-pre-line break-words">{file?.source.name ?? draft}</span>
              </p>
            </li>
          )}
        </ol>
        <div className="min-w-0 space-y-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <CheckSummary check={latest.outcome.check} headingRef={resultHeading}>
            {previous && <Changes added={newReasons(previous.outcome.check, latest.outcome.check)} />}
          </CheckSummary>
          {/* Conversations saved before links were checked have none. */}
          <LinkReports links={latest.outcome.links ?? []} />
          <NextSteps />
          <CampusReports key={turns.length} identifiers={latest.outcome.identifiers} onReported={markReported} />
        </div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">{form}</div>
      </div>
    </>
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
