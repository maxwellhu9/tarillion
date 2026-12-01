/**
 * Header component appearing at the top of all pages.
 *
 * @author Ajay Gandecha <agandecha@unc.edu>
 * @license MIT
 * @see https://comp426-25f.github.io/
 */

"use client";

import { LogOut, Settings, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { ProfileAvatar } from "./profile-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { createSupabaseComponentClient } from "@/utils/supabase/clients/component";
import { useRouter } from "next/navigation";
import { api } from "@/utils/trpc/api";

export default function Header() {
  // Create necessary hooks for clients and providers.
  const supabase = createSupabaseComponentClient();
  const router = useRouter();
  const apiUtils = api.useUtils();

  // Fetch the user profile data so that it can be displayed in the header.
  const { data } = api.profiles.getAuthedUserProfile.useQuery(undefined, {
    retry: false,
  });

  return (
    <header className="border-ink shrink-0 border-b-2 bg-white">
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-2 px-4">
        <Link
          href="/"
          className="flex items-center gap-3"
          aria-label="Tarillion home"
        >
          <span
            aria-hidden
            className="bg-carolina border-ink font-display flex h-9 w-9 items-center justify-center rounded-[10px] border-2 text-lg font-bold shadow-[2px_2px_0_var(--ink)]"
          >
            T
          </span>
          <span className="leading-none">
            <span className="font-display block text-xl font-bold">
              Tarillion
            </span>
            <span className="label-caps block text-[0.7rem]">
              Chapel Hill · Daily
            </span>
          </span>
        </Link>
        {!data && (
          <Link
            href="/login"
            className="font-display border-ink bg-carolina hover:bg-carolina/80 rounded-xl border-2 px-3 py-1.5 text-sm font-bold shadow-[2px_2px_0_var(--ink)]"
          >
            Sign in
          </Link>
        )}
        {data && (
          <div className="flex items-center gap-3">
            {/* Dropdown menu for the user, if it exists. */}
            <DropdownMenu>
              <DropdownMenuTrigger>
                <ProfileAvatar profile={data} className="mt-1" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => router.push(`/profile/${data.handle}`)}
                >
                  <UserRound /> My Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push("/friends")}>
                  <Users /> Friends
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push("/settings")}>
                  <Settings /> Edit profile
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={async () => {
                    await supabase.auth.signOut();
                    // Upon signing out, we need to hard-refresh the user profile
                    // query so that the header profile photo updates to indicate
                    // that there is no longer a valid user. We can select this
                    // specific query to refresh in the React Query client by
                    // supplying the query key.
                    apiUtils.profiles.getAuthedUserProfile.invalidate();
                    router.push("/login");
                    router.refresh();
                  }}
                >
                  <LogOut /> Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
    </header>
  );
}
