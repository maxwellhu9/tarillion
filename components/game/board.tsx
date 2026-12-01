"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Fouls,
  GoldenRamTag,
  ScoreCell,
  periodLabel,
} from "@/components/scoreboard";
import { cn } from "@/utils/cn";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, type RouterOutputs } from "@/utils/trpc/api";
import { QueryError } from "./query-error";
import { AnswerReveal } from "./reveal";

type Prompt = RouterOutputs["prompts"]["getPrompt"];
type Play = RouterOutputs["game"]["getPlay"];

export function GameBoard({
  prompt,
  mode,
  signedIn,
}: {
  prompt: Prompt;
  mode: "daily" | "unlimited";
  signedIn: boolean;
}) {
  const utils = api.useUtils();
  const [playId, setPlayId] = useState<number>();
  const [text, setText] = useState("");
  const [feedback, setFeedback] = useState<{
    message: string;
    error?: boolean;
  }>();
  const [confirmEnd, setConfirmEnd] = useState(false);
  // Bumped when the Golden Ram is found, to replay the scoreboard flash.
  const [goldenFlash, setGoldenFlash] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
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
    setFeedback({ message: error.message, error: true });
  }
  const start = api.game.startPlay.useMutation({
    onSuccess: (updated) => {
      savePlay(updated);
      setText("");
      setFeedback(undefined);
      setConfirmEnd(false);
    },
    onError: showError,
  });
  const submit = api.game.submitGuess.useMutation({
    onSuccess: (result) => {
      savePlay(result.play);
      if (result.guess?.isGolden) setGoldenFlash((n) => n + 1);
      setText("");
      setFeedback({
        message:
          result.result === "duplicate"
            ? "Already counted. No points, no foul."
            : result.result === "wrong"
              ? result.play.status === "finished"
                ? "Fouled out. That's the final buzzer."
                : "No match. Foul called."
              : `${result.guess?.matchedAnswer}: +${result.guess?.points} points${result.guess?.isGolden ? " — Golden Ram!" : "!"}`,
      });
      inputRef.current?.focus();
    },
    onError: showError,
  });
  const end = api.game.endPlay.useMutation({
    onSuccess: savePlay,
    onError: showError,
  });
  const busy = start.isPending || submit.isPending || end.isPending;
  const found =
    play?.guesses.filter((guess) => guess.matchedAnswer !== null) ?? [];

  function submitGuess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!play || busy || !text.trim()) return;
    setFeedback(undefined);
    submit.mutate({ playId: play.id, text: text.trim() });
  }

  const lastResult = submit.data?.result;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-3 border-b bg-gradient-to-b from-white/[0.03] to-transparent">
        <p className="label-caps flex flex-wrap gap-x-3">
          {mode === "daily" && prompt.dailyPosition && (
            <span className="text-carolina">
              {periodLabel(prompt.dailyPosition)} period
            </span>
          )}
          <span>{prompt.category.name}</span>
          <span>{prompt.answerCount} answers</span>
        </p>
        <CardTitle className="font-display text-3xl leading-tight font-medium tracking-normal normal-case sm:text-4xl">
          {prompt.question}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        {!signedIn ? (
          <div className="space-y-3">
            <p className="text-muted-foreground">
              Sign in to play and save your score.
            </p>
            <Button asChild size="lg">
              <Link href="/login">Sign in to play</Link>
            </Button>
          </div>
        ) : (
          <>
            {mode === "daily" && daily.isPending && (
              <p role="status" className="text-muted-foreground">
                Loading your round…
              </p>
            )}
            {mode === "daily" && daily.isError && (
              <QueryError
                message="Couldn't load your daily round."
                retry={() => void daily.refetch()}
              />
            )}
            {mode === "unlimited" &&
              playId !== undefined &&
              unlimited.isError && (
                <QueryError
                  message="Couldn't load your round."
                  retry={() => void unlimited.refetch()}
                />
              )}
            {!play &&
              (mode === "unlimited"
                ? playId === undefined
                : daily.isSuccess) && (
                <div className="space-y-4">
                  <p className="text-muted-foreground">
                    Name as many answers as you can. Three wrong guesses (fouls)
                    end the round. Rare answers score more, and one hidden
                    answer, the Golden Ram, is worth a 250 point bonus.
                  </p>
                  <Button
                    size="lg"
                    disabled={busy}
                    onClick={() => {
                      setFeedback(undefined);
                      start.mutate({ promptId: prompt.id, mode });
                    }}
                  >
                    {start.isPending ? "Starting…" : "Tip off"}
                  </Button>
                </div>
              )}
            {play && (
              <>
                <dl
                  key={goldenFlash}
                  className={cn(
                    "scoreboard grid grid-cols-3 gap-2 p-2",
                    goldenFlash > 0 && "golden-flash",
                  )}
                >
                  <ScoreCell label="Score">
                    <span
                      key={play.score}
                      className={cn(
                        "led inline-block text-3xl font-bold sm:text-4xl",
                        lastResult === "correct" && "score-pop",
                      )}
                    >
                      {play.score}
                    </span>
                  </ScoreCell>
                  <ScoreCell label="Found">
                    <span className="led-blue text-2xl font-bold sm:text-3xl">
                      {found.length}/{prompt.answerCount}
                    </span>
                  </ScoreCell>
                  <ScoreCell label="Fouls">
                    <Fouls strikes={play.strikes} max={play.maxStrikes} />
                  </ScoreCell>
                </dl>
                {play.status === "in_progress" && (
                  <form onSubmit={submitGuess} className="space-y-2">
                    <Label
                      htmlFor={`guess-${prompt.id}`}
                      className="label-caps"
                    >
                      Your answer
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        ref={inputRef}
                        id={`guess-${prompt.id}`}
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        maxLength={80}
                        autoComplete="off"
                        readOnly={busy}
                        required
                        placeholder="Type one answer…"
                        className="h-12 text-lg"
                      />
                      <Button
                        type="submit"
                        size="lg"
                        className="h-12"
                        disabled={busy || !text.trim()}
                      >
                        {submit.isPending ? "Checking…" : "Guess"}
                      </Button>
                    </div>
                  </form>
                )}
                <div
                  role={feedback?.error ? "alert" : "status"}
                  aria-live="polite"
                  className={cn(
                    "font-display rounded-md px-3 text-sm transition-colors empty:hidden",
                    feedback &&
                      (feedback.error
                        ? "border-foul/40 bg-foul/10 text-foul border py-2"
                        : lastResult === "wrong"
                          ? "border-foul/40 bg-foul/10 text-foul border py-2"
                          : lastResult === "duplicate"
                            ? "text-muted-foreground border py-2"
                            : submit.data?.guess?.isGolden
                              ? "border-gold/50 bg-gold/10 text-gold border py-2"
                              : "border-carolina/40 bg-carolina/10 text-carolina border py-2"),
                  )}
                >
                  {feedback?.message}
                </div>
                <section aria-label="Found answers" className="space-y-2">
                  <h2 className="label-caps">Found answers</h2>
                  {found.length === 0 ? (
                    <p className="text-muted-foreground text-sm">
                      Your correct answers will appear here.
                    </p>
                  ) : (
                    <ul className="divide-y overflow-hidden rounded-md border">
                      {[...found].reverse().map((guess) => (
                        <li
                          key={guess.id}
                          className="flex items-center justify-between gap-3 bg-white/[0.02] px-3 py-2.5"
                        >
                          <span className="font-medium">
                            {guess.matchedAnswer}
                            {guess.isGolden && <GoldenRamTag />}
                          </span>
                          <span
                            className={cn(
                              "font-led text-sm tabular-nums",
                              guess.isGolden ? "text-gold" : "text-led",
                            )}
                          >
                            +{guess.points}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {play.guesses.some(
                    (guess) => guess.matchedAnswer === null,
                  ) && (
                    <p className="text-muted-foreground text-sm">
                      Wrong guesses:{" "}
                      {play.guesses
                        .filter((guess) => guess.matchedAnswer === null)
                        .map((guess) => guess.rawText)
                        .join(", ")}
                    </p>
                  )}
                </section>
                {play.status === "in_progress" &&
                  (confirmEnd ? (
                    <div className="space-y-3 rounded-md border p-4">
                      <p>
                        Finish this round and reveal all answers? Your score
                        will be saved.
                      </p>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          disabled={busy}
                          onClick={() => setConfirmEnd(false)}
                        >
                          Keep playing
                        </Button>
                        <Button
                          disabled={busy}
                          onClick={() => {
                            setFeedback(undefined);
                            end.mutate({ playId: play.id });
                          }}
                        >
                          {end.isPending ? "Finishing…" : "Finish round"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => setConfirmEnd(true)}
                    >
                      Finish and reveal answers
                    </Button>
                  ))}
                {play.status === "finished" && (
                  <>
                    <AnswerReveal play={play} />
                    {mode === "unlimited" && (
                      <Button
                        disabled={busy}
                        onClick={() => {
                          setFeedback(undefined);
                          start.mutate({ promptId: prompt.id, mode });
                        }}
                      >
                        {start.isPending
                          ? "Starting…"
                          : "Play this prompt again"}
                      </Button>
                    )}
                  </>
                )}
              </>
            )}
            {!play && feedback && (
              <div role="alert" className="text-foul text-sm">
                {feedback.message}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
