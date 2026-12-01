"use client";

import Link from "next/link";
import { useState } from "react";
import { CategoryPicker } from "@/components/game/category-picker";
import { GameNavigation } from "@/components/game/navigation";
import { QueryError } from "@/components/game/query-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatGameDate } from "@/utils/game";
import { api } from "@/utils/trpc/api";

export default function ArchivePage() {
  const [categorySlug, setCategorySlug] = useState("");
  const archive = api.prompts.getArchive.useInfiniteQuery(
    { limit: 12, categorySlug: categorySlug || undefined },
    { getNextPageParam: (page) => page.nextCursor ?? undefined },
  );
  const prompts = archive.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <main className="mx-auto w-full max-w-3xl py-8">
      <GameNavigation />
      <h1 className="font-display text-4xl font-semibold">Archive</h1>
      <p className="text-muted-foreground mt-2 mb-6">
        Revisit past daily prompts in Unlimited mode. These rounds count toward
        your stats, but not the daily leaderboard.
      </p>
      <CategoryPicker value={categorySlug} onChange={setCategorySlug} />
      {archive.isPending && (
        <p role="status" className="mt-6">
          Loading past prompts…
        </p>
      )}
      {archive.isError && (
        <div className="mt-6">
          <QueryError
            message="Couldn't load the archive."
            retry={() => void archive.refetch()}
          />
        </div>
      )}
      {archive.isSuccess && prompts.length === 0 && (
        <p className="text-muted-foreground mt-6">
          No past prompts in this category yet. Try another category or come
          back tomorrow.
        </p>
      )}
      <div className="my-6 grid gap-4 sm:grid-cols-2">
        {prompts.map((prompt) => (
          <Card key={prompt.id}>
            <CardHeader>
              <p className="text-muted-foreground text-sm">
                {prompt.dailyDate && formatGameDate(prompt.dailyDate)} · Round{" "}
                {prompt.dailyPosition}
              </p>
              <CardTitle className="text-lg">{prompt.question}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground text-sm">
                {prompt.category.name} · {prompt.answerCount} answers
              </p>
              <Button asChild variant="outline">
                <Link href={`/unlimited/${prompt.id}`}>Play prompt</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
      {archive.hasNextPage && (
        <Button
          variant="outline"
          disabled={archive.isFetchingNextPage}
          onClick={() => void archive.fetchNextPage()}
        >
          {archive.isFetchingNextPage ? "Loading…" : "Load more prompts"}
        </Button>
      )}
    </main>
  );
}
