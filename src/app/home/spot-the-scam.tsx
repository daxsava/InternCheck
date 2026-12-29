"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Stamp } from "@/components/check-result";
import type { Question } from "./examples";

/** A four-message guessing game. The answers are the detector's own verdicts. */
export function SpotTheScam({ questions }: { questions: Question[] }) {
  const [index, setIndex] = useState(0);
  const [guesses, setGuesses] = useState<boolean[]>([]);
  const focusTarget = useRef<HTMLParagraphElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (moved.current) focusTarget.current?.focus();
  }, [index, guesses.length]);

  const isScam = (question: Question) => question.result === "SCAM" || question.result === "MIGHT_BE_SCAM";
  const score = guesses.filter((guess, i) => questions[i] && guess === isScam(questions[i])).length;
  const question = questions.at(index);
  const answered = guesses.length > index;

  function guess(scam: boolean) {
    moved.current = true;
    setGuesses([...guesses, scam]);
  }
  function restart() {
    setGuesses([]);
    setIndex(0);
  }

  if (!question || index >= questions.length) {
    return (
      <div className="panel flex min-h-80 flex-col items-start justify-center">
        <p ref={focusTarget} tabIndex={-1} className="poster text-6xl">
          {score} out of {questions.length}
        </p>
        <p className="mt-4 text-lg">{score === questions.length ? "You spotted every one. Now check the ones your friends forward." : "They're getting harder to spot. When you're unsure, let the bot look."}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/check" className="button">
            Check a message
          </Link>
          <button type="button" onClick={restart} className="button-quiet">
            Play again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="panel flex min-h-80 flex-col">
      <p className="text-sm font-bold text-muted">
        Message {index + 1} of {questions.length}
      </p>
      <p key={index} className="rise mt-3 w-fit rounded-2xl rounded-tl-sm bg-brand-soft px-5 py-4 text-lg font-medium">
        {question.text}
      </p>
      {answered ? (
        <div className="mt-5">
          <p ref={focusTarget} tabIndex={-1} className="font-bold">
            {guesses[index] === isScam(question) ? "You got it." : "Not this time."} The bot says:
          </p>
          <p className="mt-3 text-xl">
            <Stamp result={question.result} />
          </p>
          <p className="mt-3">{question.reason}</p>
          <button type="button" onClick={() => setIndex(index + 1)} className="button mt-5">
            {index + 1 === questions.length ? "See my score" : "Next message"}
          </button>
        </div>
      ) : (
        <div className="mt-auto flex flex-wrap gap-3 pt-6">
          <button type="button" onClick={() => guess(true)} className="button bg-danger hover:bg-ink">
            It&apos;s a scam
          </button>
          <button type="button" onClick={() => guess(false)} className="button bg-good hover:bg-ink">
            Looks genuine
          </button>
        </div>
      )}
    </div>
  );
}
