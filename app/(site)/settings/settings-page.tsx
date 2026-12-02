"use client";

import { GameNavigation } from "@/components/game/navigation";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AtSign } from "lucide-react";
import { QueryError } from "@/components/game/query-error";
import { ProfileAvatar } from "@/components/profile-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Subject } from "@/server/models/auth";
import { createSupabaseComponentClient } from "@/utils/supabase/clients/component";
import { uploadAvatarFileToSupabase } from "@/utils/supabase/storage";
import { api, RouterOutputs } from "@/utils/trpc/api";

export default function SettingsPage({ user }: { user: Subject }) {
  const profile = api.profiles.getAuthedUserProfile.useQuery();

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 py-8">
      <GameNavigation />
      <h1 className="font-display text-4xl font-semibold">Edit profile</h1>
      {profile.isPending && <p role="status">Loading profile…</p>}
      {profile.isError && (
        <QueryError
          message="Couldn't load your profile."
          retry={() => void profile.refetch()}
        />
      )}
      {profile.data && (
        <>
          <AvatarForm user={user} profile={profile.data} />
          <DetailsForm profile={profile.data} />
        </>
      )}
    </main>
  );
}

type Profile = RouterOutputs["profiles"]["getAuthedUserProfile"];

function AvatarForm({ user, profile }: { user: Subject; profile: Profile }) {
  const utils = api.useUtils();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const updateAvatar = api.profiles.updateAvatar.useMutation({
    onSuccess: () => utils.profiles.invalidate(),
    onError: (e) => setError(e.message),
  });

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const supabase = createSupabaseComponentClient();
      const avatarUrl = await uploadAvatarFileToSupabase(supabase, user, file);
      updateAvatar.mutate({ avatarUrl });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const busy = uploading || updateAvatar.isPending;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Avatar</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-4">
        <ProfileAvatar profile={profile} className="h-20 w-20 text-2xl" />
        <Label className="cursor-pointer">
          <span className="border-ink bg-card hover:bg-accent rounded-xl border-2 px-3 py-2 text-sm">
            {busy ? "Uploading…" : "Upload image"}
          </span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(e) => void upload(e.target.files?.[0])}
          />
        </Label>
        {profile.avatarUrl && (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => updateAvatar.mutate({ avatarUrl: null })}
          >
            Remove
          </Button>
        )}
        {error && (
          <p role="alert" className="text-destructive w-full text-sm">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function DetailsForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const utils = api.useUtils();
  const [name, setName] = useState(profile.name);
  const [handle, setHandle] = useState(profile.handle);
  const update = api.profiles.updateProfile.useMutation({
    onSuccess: async (updated) => {
      await utils.profiles.invalidate();
      router.push(`/profile/${updated.handle}`);
    },
  });
  const fieldErrors = update.error?.data?.zodError?.fieldErrors;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Details</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate({ name, handle });
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="handle">Handle</Label>
            <div className="relative">
              <AtSign className="absolute top-2.5 left-2 h-4 w-4" />
              <Input
                id="handle"
                className="pl-8"
                value={handle}
                onChange={(e) => setHandle(e.target.value.toLowerCase())}
                required
              />
            </div>
            <p className="text-muted-foreground text-xs">
              3–20 lowercase letters, numbers, or underscores.
            </p>
          </div>
          {update.error && (
            <p role="alert" className="text-destructive text-sm">
              {fieldErrors
                ? Object.values(fieldErrors).flat().join(" ")
                : update.error.message}
            </p>
          )}
          <Button type="submit" disabled={update.isPending}>
            {update.isPending ? "Saving…" : "Save"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
