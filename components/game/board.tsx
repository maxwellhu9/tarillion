"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Chip, DiveFrame, Steps } from "@/components/dive/dive-frame";
import { useSecondsLeft } from "@/components/dive/use-seconds-left";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROUND_SECONDS } from "@/server/api/scoring";
import { cn } from "@/utils/cn";
import { api, type RouterOutputs } from "@/utils/trpc/api";
import { QueryError } from "./query-error";
import { AnswerReveal } from "./reveal";

type Prompt = RouterOutputs["prompts"]["getPrompt"];
type Play = RouterOutputs["game"]["getPlay"];

/** The play's correct answer, if it found one (wrong guesses don't end it). */
function foundGuess(play: Play) {
  return play.guesses.find((guess) => guess.matchedAnswer !== null);
}

/** Why a finished play ended: by a correct answer, or by the clock. */
export function endReason(play: Play): "correct" | "golden" | "time" {
  const guess = foundGuess(play);
  if (!guess) return "time";
  return guess.isGolden ? "golden" : "correct";
}

const END_TITLES = {
  correct: "Nice find!",
  golden: "Golden Ram!",
  time: "Time's up!",
};

export function GameBoard({
  prompt,
  mode,
  signedIn,
  depthBefore = 0,
  questionNumber,
  questionCount = 3,
  onDescend,
  descendLabel,
  startOnMount,
}: {
  prompt: Prompt;
  mode: "daily" | "unlimited";
  signedIn: boolean;
  /** Feet already dropped on earlier questions today. */
  depthBefore?: number;
  questionNumber?: number;
  questionCount?: number;
  onDescend?: () => void;
  descendLabel?: string;
  /** Start the question as soon as we know it hasn't been started. */
  startOnMount?: boolean;
}) {
  const utils = api.useUtils();
  const [playId, setPlayId] = useState<number>();
  const [text, setText] = useState("");
  // `id` replays the announcement when the same text repeats ("Try again").
  const [message, setMessage] = useState<{
    text: string;
    error?: boolean;
    id?: number;
  }>();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pop, setPop] = useState<{
    key: number;
    text: string;
    golden?: boolean;
  } | null>(null);
  const daily = api.game.getMyDailyPlay.useQuery(
    { promptId: prompt.id },
    { enabled: signedIn && mode === "daily", retry: false },
  );
  const unlimited = api.game.getPlay.useQuery(
    { playId: playId ?? 0 },
    {
      enabled: signedIn && mode === "unlimited" && playId !== undefined,
      retry: false,
    },
  );
  const play = mode === "daily" ? daily.data : unlimited.data;

  function savePlay(updated: Play) {
    utils.game.getPlay.setData({ playId: updated.id }, updated);
    if (mode === "daily")
      utils.game.getMyDailyPlay.setData({ promptId: prompt.id }, updated);
    else setPlayId(updated.id);
    if (updated.status === "finished")
      void utils.game.revealAnswers.invalidate({ promptId: prompt.id });
  }
  function showError(error: { message: string }) {
    setMessage({ text: error.message, error: true });
  }
  const start = api.game.startPlay.useMutation({
    onSuccess: (updated) => {
      savePlay(updated);
      setText("");
      setMessage(undefined);
      setPop(null);
    },
    onError: showError,
  });
  const submit = api.game.submitGuess.useMutation({
    onSuccess: ({ result, guess, play: updated }) => {
      savePlay(updated);
      setText("");
      if (result === "wrong") {
        setMessage({ text: "Not an answer. Try again.", id: Date.now() });
        inputRef.current?.focus();
        return;
      }
      let said =
        updated.status === "finished" ? END_TITLES[endReason(updated)] : "";
      if (result === "correct" && guess) {
        const golden = guess.isGolden ? ", Golden Ram!" : "";
        setPop({
          key: guess.id,
          text: `+${guess.points} ft${golden}`,
          golden: guess.isGolden,
        });
        said = `${said} ${guess.matchedAnswer}, +${guess.points} ft.`;
      }
      setMessage({ text: said });
    },
    onError: showError,
  });
  const end = api.game.endPlay.useMutation({
    onSuccess: (updated) => {
      savePlay(updated);
      setMessage({ text: END_TITLES[endReason(updated)] });
    },
    onError: (error) => {
      // Let the effect below try again.
      endedRef.current = null;
      showError(error);
    },
  });
  const busy = start.isPending || submit.isPending || end.isPending;

  const active = play?.status === "in_progress";
  const secondsLeft = useSecondsLeft(active ? play : undefined);
  // End the round once when the clock runs out.
  const endedRef = useRef<number | null>(null);
  const endRound = end.mutate;
  // Wait for a guess in flight: the server's grace window may still count it.
  const guessing = submit.isPending;
  useEffect(() => {
    if (!play || play.status !== "in_progress" || secondsLeft > 0) return;
    if (guessing || endedRef.current === play.id) return;
    endedRef.current = play.id;
    endRound({ playId: play.id });
  }, [play, secondsLeft, guessing, endRound]);

  // After Descend, start the next question without a second click.
  const autoStartedRef = useRef(false);
  const startRound = start.mutate;
  useEffect(() => {
    if (!startOnMount || mode !== "daily" || daily.data !== null) return;
    if (autoStartedRef.current) return;
    autoStartedRef.current = true;
    startRound({ promptId: prompt.id, mode });
  }, [startOnMount, mode, daily.data, startRound, prompt.id]);

  function submitGuess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!play || busy || !text.trim()) return;
    setMessage(undefined);
    submit.mutate({ playId: play.id, text: text.trim() });
  }
  function startPlay() {
    setMessage(undefined);
    start.mutate({ promptId: prompt.id, mode });
  }

  const finished = play?.status === "finished";
  const reason = finished ? endReason(play) : null;

  // When a question we watched being played ends, the input unmounts; move
  // focus to the end card's heading (not Descend, so a late Enter can't skip it).
  const endHeadingRef = useRef<HTMLHeadingElement>(null);
  const sawActiveRef = useRef(false);
  useEffect(() => {
    if (active) sawActiveRef.current = true;
    else if (reason && sawActiveRef.current) {
      sawActiveRef.current = false;
      endHeadingRef.current?.focus();
    }
  }, [active, reason]);
  const outOfTime = reason === "time";
  const feet = depthBefore + (play?.score ?? 0);
  const light = active
    ? 0.15 + (0.35 * secondsLeft) / ROUND_SECONDS
    : outOfTime
      ? 0
      : 0.5;
  const questionLabel = questionNumber
    ? `Question ${questionNumber} of ${questionCount}`
    : prompt.category.name;
  const answer = play ? foundGuess(play)?.rawText : undefined;
  const waiting =
    signedIn &&
    !play &&
    (mode === "unlimited" ? playId === undefined : daily.isSuccess);

  let card;
  if (!signedIn) {
    card = (
      <>
        <h2 className="font-display mb-2.5 text-[21px] leading-tight font-semibold">
          {prompt.question}
        </h2>
        <Button asChild size="lg" className="w-full">
          <Link href="/login">Sign in to play</Link>
        </Button>
      </>
    );
  } else if (mode === "daily" && daily.isPending) {
    card = <p>Loading your question…</p>;
  } else if (mode === "daily" && daily.isError) {
    card = (
      <QueryError
        message="Couldn't load your question."
        retry={() => void daily.refetch()}
      />
    );
  } else if (
    mode === "unlimited" &&
    playId !== undefined &&
    unlimited.isError
  ) {
    card = (
      <QueryError
        message="Couldn't load your round."
        retry={() => void unlimited.refetch()}
      />
    );
  } else if (waiting) {
    card = (
      <>
        <h2 className="font-display text-[21px] leading-tight font-semibold">
          {questionLabel}
        </h2>
        <p className="mt-1 mb-3 text-sm">
          You&apos;ll have {ROUND_SECONDS} seconds to find a right answer. Wrong
          guesses are free. Rarer answers drop you deeper.
          {mode === "unlimited" &&
            " Practice rounds count toward your stats, not the daily leaderboard."}
        </p>
        <Button
          size="lg"
          className="w-full"
          disabled={busy}
          onClick={startPlay}
        >
          {start.isPending
            ? "Starting…"
            : questionNumber && questionNumber > 1
              ? `Descend to question ${questionNumber}`
              : "Start the dive"}
        </Button>
      </>
    );
  } else if (play && active) {
    card = (
      <>
        <h2 className="font-display mb-2.5 text-[21px] leading-tight font-semibold">
          {prompt.question}
        </h2>
        <div
          role="progressbar"
          aria-label="Time left"
          aria-valuemin={0}
          aria-valuemax={ROUND_SECONDS}
          aria-valuenow={Math.ceil(secondsLeft)}
          className="border-ink mb-2.5 h-2.5 overflow-hidden rounded-full border-2 bg-[#eef3f8]"
        >
          <span
            className={cn(
              "block h-full rounded-full",
              secondsLeft < 5 ? "bg-[#f2a541]" : "bg-carolina",
            )}
            style={{ width: `${(100 * secondsLeft) / ROUND_SECONDS}%` }}
          />
        </div>
        <form onSubmit={submitGuess} className="flex gap-2">
          <label htmlFor={`guess-${prompt.id}`} className="sr-only">
            Your answer
          </label>
          <Input
            ref={inputRef}
            id={`guess-${prompt.id}`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={80}
            autoComplete="off"
            // The player just pressed Start or Descend to get here.
            autoFocus
            readOnly={busy}
            required
            placeholder="Your answer"
            className="border-ink h-11 flex-1 rounded-xl border-2 bg-white text-base"
          />
          <Button
            type="submit"
            size="lg"
            className="h-11 px-4"
            disabled={busy || !text.trim()}
          >
            Drop
          </Button>
        </form>
      </>
    );
  } else if (play && reason) {
    card = (
      <>
        <h2
          ref={endHeadingRef}
          tabIndex={-1}
          className="font-display text-[21px] leading-tight font-semibold outline-none"
        >
          {END_TITLES[reason]}
        </h2>
        <p className="mt-1">
          {answer === undefined
            ? "No answer in time."
            : `Your answer: ${answer}`}
        </p>
        <p className="font-display mt-1 text-2xl font-bold">+{play.score} ft</p>
        {mode === "unlimited" && (
          <div className="mt-3">
            <AnswerReveal play={play} />
          </div>
        )}
        {mode === "daily" && onDescend && (
          <Button size="lg" className="mt-3 w-full" onClick={onDescend}>
            {descendLabel}
          </Button>
        )}
        {mode === "unlimited" && (
          <div className="mt-3 flex gap-2">
            <Button asChild size="lg" className="flex-1">
              <Link href="/unlimited">Play another</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="flex-1">
              <Link href="/archive">Back to archive</Link>
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <DiveFrame
      title={mode === "daily" ? "Today's dive" : "Unlimited round"}
      exitHref={mode === "daily" ? "/" : "/unlimited"}
      feet={feet}
      light={light}
      lantern={!outOfTime}
      dark={outOfTime ? 0.45 : 0}
      pop={pop}
      hud={
        <Chip>
          {questionNumber && (
            <Steps current={questionNumber} count={questionCount} />
          )}
          {questionLabel}
        </Chip>
      }
    >
      {card}
      <div role="status" aria-live="polite">
        {/* After the question ends the card shows the same thing, so screen readers only. */}
        <p
          key={message?.id}
          className={cn("mt-2 text-sm empty:hidden", !active && "sr-only")}
        >
          {!message?.error && message?.text}
        </p>
        {/* Said once per question as the clock crosses 5 s. */}
        <span className="sr-only">
          {active && secondsLeft <= 5 ? "5 seconds left" : ""}
        </span>
      </div>
      <p role="alert" className="mt-2 text-sm font-semibold empty:hidden">
        {message?.error && message.text}
      </p>
    </DiveFrame>
  );
}
