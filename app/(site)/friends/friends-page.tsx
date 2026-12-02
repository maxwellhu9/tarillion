"use client";

import { GameNavigation } from "@/components/game/navigation";
import Link from "next/link";
import { type ReactNode, useDeferredValue, useState } from "react";
import { QueryError } from "@/components/game/query-error";
import { useFriendActions } from "@/components/friends/use-friend-actions";
import { ProfileAvatar } from "@/components/profile-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, RouterOutputs } from "@/utils/trpc/api";

type Profile = RouterOutputs["profiles"]["getProfile"];

export default function FriendsPage() {
  const friends = api.friends.getFriends.useQuery();
  const pending = api.friends.getPendingRequests.useQuery();
  const actions = useFriendActions();
  const { respond, remove, isPending } = actions;

  const incoming =
    pending.data?.filter((f) => f.direction === "incoming") ?? [];
  const outgoing =
    pending.data?.filter((f) => f.direction === "outgoing") ?? [];

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 py-8">
      <GameNavigation />
      <h1 className="font-display text-4xl font-semibold">Friends</h1>
      {actions.error && (
        <p role="alert" className="text-destructive text-sm">
          {actions.error.message}
        </p>
      )}

      <SearchCard
        knownIds={
          new Set(
            [...(friends.data ?? []), ...(pending.data ?? [])].map(
              (f) => f.profile.id,
            ),
          )
        }
        actions={actions}
      />

      <Card>
        <CardHeader>
          <CardTitle>Requests</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {pending.isPending && <p role="status">Loading requests…</p>}
          {pending.isError && (
            <QueryError
              message="Couldn't load requests."
              retry={() => void pending.refetch()}
            />
          )}
          {pending.isSuccess && pending.data.length === 0 && (
            <p className="text-muted-foreground">No pending requests.</p>
          )}
          {incoming.map((f) => (
            <ProfileRow key={f.profile.id} profile={f.profile}>
              <Button
                size="sm"
                disabled={isPending}
                onClick={() =>
                  respond.mutate({ requesterId: f.profile.id, accept: true })
                }
              >
                Accept
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() =>
                  respond.mutate({ requesterId: f.profile.id, accept: false })
                }
              >
                Decline
              </Button>
            </ProfileRow>
          ))}
          {outgoing.map((f) => (
            <ProfileRow key={f.profile.id} profile={f.profile}>
              <span className="text-muted-foreground text-sm">Sent</span>
              <Button
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => remove.mutate({ profileId: f.profile.id })}
              >
                Cancel
              </Button>
            </ProfileRow>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Your friends{friends.data ? ` (${friends.data.length})` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {friends.isPending && <p role="status">Loading friends…</p>}
          {friends.isError && (
            <QueryError
              message="Couldn't load your friends."
              retry={() => void friends.refetch()}
            />
          )}
          {friends.isSuccess && friends.data.length === 0 && (
            <p className="text-muted-foreground">
              No friends yet. Search for players above to add some.
            </p>
          )}
          {friends.data?.map((f) => (
            <ProfileRow key={f.profile.id} profile={f.profile}>
              <Button
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => remove.mutate({ profileId: f.profile.id })}
              >
                Remove
              </Button>
            </ProfileRow>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}

function SearchCard({
  knownIds,
  actions,
}: {
  knownIds: Set<string>;
  actions: ReturnType<typeof useFriendActions>;
}) {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query.trim());
  const results = api.profiles.searchProfiles.useQuery(
    { query: deferred },
    { enabled: deferred.length > 0 },
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Find players</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input
          type="search"
          aria-label="Search players by handle or name"
          placeholder="Search by handle or name"
          maxLength={30}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {deferred && results.isSuccess && results.data.length === 0 && (
          <p className="text-muted-foreground">
            No players match “{deferred}”.
          </p>
        )}
        {deferred && results.isError && (
          <QueryError
            message="Search failed."
            retry={() => void results.refetch()}
          />
        )}
        {deferred &&
          results.data?.map((profile) => (
            <ProfileRow key={profile.id} profile={profile}>
              {knownIds.has(profile.id) ? (
                <span className="text-muted-foreground text-sm">Added</span>
              ) : (
                <Button
                  size="sm"
                  disabled={actions.isPending}
                  onClick={() =>
                    actions.send.mutate({ handle: profile.handle })
                  }
                >
                  Add
                </Button>
              )}
            </ProfileRow>
          ))}
      </CardContent>
    </Card>
  );
}

function ProfileRow({
  profile,
  children,
}: {
  profile: Profile;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <Link
        href={`/profile/${profile.handle}`}
        className="flex min-w-0 flex-1 items-center gap-3 hover:underline"
      >
        <ProfileAvatar profile={profile} />
        <span className="min-w-0">
          <span className="block truncate font-medium">{profile.name}</span>
          <span className="text-muted-foreground block truncate text-sm">
            @{profile.handle}
          </span>
        </span>
      </Link>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}
