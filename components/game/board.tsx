"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
      setText("");
      setFeedback({
        message:
          result.result === "duplicate"
            ? "You already tried that answer. No points or strike added."
            : result.result === "wrong"
              ? "That answer didn't match. One strike added."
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

  return (
    <Card>
      <CardHeader>
        <p className="text-muted-foreground text-sm">
          {prompt.category.name} · {prompt.answerCount} answers
        </p>
        <CardTitle className="text-2xl">{prompt.question}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {!signedIn ? (
          <div className="space-y-3">
            <p>Sign in to play and save your score.</p>
            <Button asChild>
              <Link href="/login">Sign in to play</Link>
            </Button>
          </div>
        ) : (
          <>
            {mode === "daily" && daily.isPending && (
              <p role="status">Loading your round…</p>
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
                    Name as many answers as you can. Three wrong guesses end the
                    round. Find rare answers for more points and the hidden
                    Golden Ram for a 250 point bonus.
                  </p>
                  <Button
                    disabled={busy}
                    onClick={() => {
                      setFeedback(undefined);
                      start.mutate({ promptId: prompt.id, mode });
                    }}
                  >
                    {start.isPending ? "Starting…" : "Start or resume round"}
                  </Button>
                </div>
              )}
            {play && (
              <>
                <dl className="bg-muted grid grid-cols-3 gap-3 rounded-md p-4 text-center">
                  <div>
                    <dt className="text-muted-foreground text-sm">Score</dt>
                    <dd className="text-2xl font-bold tabular-nums">
                      {play.score}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-sm">Found</dt>
                    <dd className="text-2xl font-bold tabular-nums">
                      {found.length}/{prompt.answerCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-sm">Strikes</dt>
                    <dd className="text-2xl font-bold tabular-nums">
                      {play.strikes}/{play.maxStrikes}
                    </dd>
                  </div>
                </dl>
                {play.status === "in_progress" && (
                  <form onSubmit={submitGuess} className="space-y-2">
                    <Label htmlFor={`guess-${prompt.id}`}>Your answer</Label>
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
                      />
                      <Button type="submit" disabled={busy || !text.trim()}>
                        {submit.isPending ? "Checking…" : "Guess"}
                      </Button>
                    </div>
                  </form>
                )}
                <section aria-label="Found answers" className="space-y-2">
                  <h2 className="font-semibold">Found answers</h2>
                  {found.length === 0 ? (
                    <p className="text-muted-foreground text-sm">
                      Your correct answers will appear here.
                    </p>
                  ) : (
                    <ul className="divide-y rounded-md border">
                      {found.map((guess) => (
                        <li
                          key={guess.id}
                          className="flex justify-between gap-3 p-3 text-sm"
                        >
                          <span>
                            {guess.matchedAnswer}
                            {guess.isGolden && (
                              <span className="ml-2 text-amber-600 dark:text-amber-400">
                                Golden Ram
                              </span>
                            )}
                          </span>
                          <span className="tabular-nums">+{guess.points}</span>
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
                        {start.isPending ? "Starting…" : "Play this prompt again"}
                      </Button>
                    )}
                  </>
                )}
              </>
            )}
            <div role={feedback?.error ? "alert" : "status"} aria-live="polite">
              {feedback?.message}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
