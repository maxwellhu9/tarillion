"use client";

import { GameNavigation } from "@/components/game/navigation";
import Link from "next/link";
import { QueryError } from "@/components/game/query-error";
import { useFriendActions } from "@/components/friends/use-friend-actions";
import { ProfileAvatar } from "@/components/profile-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PlayHistory } from "@/components/stats/play-history";
import { ProfileStats } from "@/components/stats/stats-grid";
import { api } from "@/utils/trpc/api";

/**
 * Profile layout (shared with the leaderboards/stats ticket):
 * 1. header card: avatar, name, handle, join date, friend/edit action
 * 2. stats section
 * 3. play history section (own profile only)
 */
export default function ProfilePage({
  handle,
  viewerId,
}: {
  handle: string;
  viewerId: string | null;
}) {
  const profile = api.profiles.getProfileByHandle.useQuery(
    { handle },
    { retry: false },
  );

  if (profile.isPending) {
    return (
      <main className="mx-auto w-full max-w-3xl py-8">
        <GameNavigation />
        <p role="status">Loading profile…</p>
      </main>
    );
  }
  if (profile.isError) {
    return (
      <main className="mx-auto w-full max-w-3xl py-8">
        <GameNavigation />
        {profile.error.data?.code === "NOT_FOUND" ? (
          <p>No player with the handle @{handle}.</p>
        ) : (
          <QueryError
            message="Couldn't load this profile."
            retry={() => void profile.refetch()}
          />
        )}
      </main>
    );
  }

  const p = profile.data;
  const isMe = viewerId === p.id;
  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 py-8">
      <GameNavigation />
      <Card>
        <CardContent className="flex flex-wrap items-center gap-4">
          <ProfileAvatar profile={p} className="h-20 w-20 text-2xl" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display truncate text-3xl font-semibold">
              {p.name}
            </h1>
            <p className="text-muted-foreground">@{p.handle}</p>
            <p className="text-muted-foreground text-sm">
              Joined{" "}
              {p.createdAt.toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
          {isMe ? (
            <Button asChild variant="outline">
              <Link href="/settings">Edit profile</Link>
            </Button>
          ) : (
            viewerId && <FriendButton profileId={p.id} handle={p.handle} />
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="stats-heading">
        <h2 id="stats-heading" className="sr-only">
          Stats
        </h2>
        <ProfileStats profileId={p.id} />
      </section>

      {isMe && (
        <section aria-labelledby="history-heading" className="space-y-3">
          <h2 id="history-heading" className="text-xl font-semibold">
            Play history
          </h2>
          <PlayHistory />
        </section>
      )}
    </main>
  );
}

function FriendButton({
  profileId,
  handle,
}: {
  profileId: string;
  handle: string;
}) {
  const friends = api.friends.getFriends.useQuery();
  const pending = api.friends.getPendingRequests.useQuery();
  const { send, respond, remove, isPending, error } = useFriendActions();

  if (friends.isPending || pending.isPending) return null;
  const friendship = [...(friends.data ?? []), ...(pending.data ?? [])].find(
    (f) => f.profile.id === profileId,
  );

  let button;
  if (friendship?.status === "accepted") {
    button = (
      <Button
        variant="outline"
        disabled={isPending}
        onClick={() => remove.mutate({ profileId })}
      >
        Remove friend
      </Button>
    );
  } else if (friendship?.direction === "incoming") {
    button = (
      <Button
        disabled={isPending}
        onClick={() => respond.mutate({ requesterId: profileId, accept: true })}
      >
        Accept request
      </Button>
    );
  } else if (friendship) {
    button = (
      <Button
        variant="outline"
        disabled={isPending}
        onClick={() => remove.mutate({ profileId })}
      >
        Cancel request
      </Button>
    );
  } else {
    button = (
      <Button disabled={isPending} onClick={() => send.mutate({ handle })}>
        Add friend
      </Button>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {button}
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error.message}
        </p>
      )}
    </div>
  );
}
