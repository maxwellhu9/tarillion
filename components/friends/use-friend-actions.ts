"use client";

import { api } from "@/utils/trpc/api";

/** Friend mutations that refresh every friends query when they succeed. */
export function useFriendActions() {
  const utils = api.useUtils();
  const onSuccess = () => utils.friends.invalidate();
  const send = api.friends.sendRequest.useMutation({ onSuccess });
  const respond = api.friends.respondToRequest.useMutation({ onSuccess });
  const remove = api.friends.removeFriend.useMutation({ onSuccess });
  return {
    send,
    respond,
    remove,
    isPending: send.isPending || respond.isPending || remove.isPending,
    error: send.error ?? respond.error ?? remove.error,
  };
}
