"use client";

import Link from "next/link";
import { useState } from "react";
import { CategoryPicker } from "@/components/game/category-picker";
import { GameNavigation } from "@/components/game/navigation";
import { QueryError } from "@/components/game/query-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/utils/trpc/api";

export default function UnlimitedPage() {
  const [categorySlug, setCategorySlug] = useState("");
  const prompt = api.prompts.getRandomPrompt.useQuery(
    { categorySlug: categorySlug || undefined },
    { enabled: false, retry: false, gcTime: 0 },
  );

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 py-8">
      <GameNavigation />
      <div>
        <h1 className="font-display text-4xl font-semibold">Unlimited</h1>
        <p className="text-muted-foreground mt-2">
          Keep exploring Carolina. Choose a category and find a random prompt,
          with a fresh score and three strikes each round.
        </p>
      </div>
      <CategoryPicker value={categorySlug} onChange={setCategorySlug} />
      <Button
        disabled={prompt.isFetching}
        onClick={() => void prompt.refetch()}
      >
        {prompt.isFetching ? "Finding a prompt…" : "Find a random prompt"}
      </Button>
      {prompt.isError && (
        <QueryError
          message={
            prompt.error.data?.code === "NOT_FOUND"
              ? "No prompts are available in this category yet. Try another category."
              : "Couldn't find a prompt."
          }
          retry={() => void prompt.refetch()}
        />
      )}
      {prompt.data && !prompt.isFetching && !prompt.isError && (
        <Card>
          <CardHeader>
            <CardTitle>{prompt.data.question}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">
              {prompt.data.category.name} · {prompt.data.answerCount} answers
            </p>
            <Button asChild>
              <Link href={`/unlimited/${prompt.data.id}`}>
                Play this prompt
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
