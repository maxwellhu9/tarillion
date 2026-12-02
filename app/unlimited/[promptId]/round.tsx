"use client";

import { Chip, DiveFrame } from "@/components/dive/dive-frame";
import { GameBoard } from "@/components/game/board";
import { QueryError } from "@/components/game/query-error";
import { api } from "@/utils/trpc/api";

export default function UnlimitedRound({
  promptId,
  signedIn,
}: {
  promptId: number;
  signedIn: boolean;
}) {
  const prompt = api.prompts.getPrompt.useQuery({ promptId }, { retry: false });
  if (prompt.data)
    return (
      <GameBoard
        key={promptId}
        prompt={prompt.data}
        mode="unlimited"
        signedIn={signedIn}
      />
    );
  return (
    <DiveFrame
      title="Unlimited round"
      exitHref="/unlimited"
      feet={0}
      light={0.5}
      lantern
      hud={<Chip>Unlimited</Chip>}
    >
      {prompt.isError ? (
        <QueryError
          message={
            prompt.error.data?.code === "NOT_FOUND"
              ? "This prompt doesn't exist."
              : "Couldn't load the prompt."
          }
          retry={() => void prompt.refetch()}
        />
      ) : (
        <p role="status">Loading the prompt…</p>
      )}
    </DiveFrame>
  );
}
