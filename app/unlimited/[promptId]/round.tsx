"use client";

import Link from "next/link";
import { GameBoard } from "@/components/game/board";
import { GameNavigation } from "@/components/game/navigation";
import { QueryError } from "@/components/game/query-error";
import { Button } from "@/components/ui/button";
import { api } from "@/utils/trpc/api";

export default function UnlimitedRound({
  promptId,
  signedIn,
}: {
  promptId: number;
  signedIn: boolean;
}) {
  const prompt = api.prompts.getPrompt.useQuery({ promptId }, { retry: false });
  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 py-8">
      <GameNavigation />
      <h1 className="font-display text-4xl font-semibold">Unlimited round</h1>
      <p className="text-muted-foreground">
        Practice rounds count toward your stats, but not the daily leaderboard.
      </p>
      {prompt.isPending && <p role="status">Loading the prompt…</p>}
      {prompt.isError && (
        <QueryError
          message={
            prompt.error.data?.code === "NOT_FOUND"
              ? "This prompt doesn't exist."
              : "Couldn't load the prompt."
          }
          retry={() => void prompt.refetch()}
        />
      )}
      {prompt.data && (
        <GameBoard
          key={promptId}
          prompt={prompt.data}
          mode="unlimited"
          signedIn={signedIn}
        />
      )}
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link href="/unlimited">Choose another prompt</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/archive">Back to archive</Link>
        </Button>
      </div>
    </main>
  );
}
