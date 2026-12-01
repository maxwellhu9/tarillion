/** Friend procedures. See docs/SCHEMA_AND_API.md § friends. */

import { TRPCError } from "@trpc/server";
import { and, eq, or } from "drizzle-orm";
import { db } from "@/server/db";
import { friendshipsTable } from "@/server/db/schema";
import {
  FriendRequest,
  FriendResponse,
  ProfileIdentity,
} from "@/server/models/inputs";
import { Friend } from "@/server/models/responses";
import { createTRPCRouter, protectedProcedure } from "../trpc";

type FriendshipRow = typeof friendshipsTable.$inferSelect;
type Profile = NonNullable<
  Awaited<ReturnType<typeof db.query.profilesTable.findFirst>>
>;

/** Shapes a friendship row from `me`'s point of view. */
function toFriend(
  row: FriendshipRow & { requester: Profile; addressee: Profile },
  me: string,
) {
  const outgoing = row.requesterId === me;
  return Friend.parse({
    profile: outgoing ? row.addressee : row.requester,
    status: row.status,
    direction: outgoing ? "outgoing" : "incoming",
    since: row.createdAt,
  });
}

/** Both sides of the pair, in either direction. */
const pairWhere = (a: string, b: string) =>
  or(
    and(eq(friendshipsTable.requesterId, a), eq(friendshipsTable.addresseeId, b)),
    and(eq(friendshipsTable.requesterId, b), eq(friendshipsTable.addresseeId, a)),
  );

async function listFriendships(me: string, status: "pending" | "accepted") {
  const rows = await db.query.friendshipsTable.findMany({
    where: { status, OR: [{ requesterId: me }, { addresseeId: me }] },
    with: { requester: true, addressee: true },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => toFriend(row, me));
}

const getFriends = protectedProcedure
  .output(Friend.array())
  .query(({ ctx }) => listFriendships(ctx.subject.id, "accepted"));

/** Incoming and outgoing pending requests; `direction` tells them apart. */
const getPendingRequests = protectedProcedure
  .output(Friend.array())
  .query(({ ctx }) => listFriendships(ctx.subject.id, "pending"));

/**
 * Sends a request to `handle`. If they already sent me one, it is accepted
 * instead of creating a second row for the same pair.
 */
const sendRequest = protectedProcedure
  .input(FriendRequest)
  .output(Friend)
  .mutation(async ({ ctx, input }) => {
    const me = ctx.subject.id;
    const target = await db.query.profilesTable.findFirst({
      where: { handle: input.handle },
    });
    if (!target) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Player not found." });
    }
    if (target.id === me) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "You can't friend yourself.",
      });
    }

    const existing = await db.query.friendshipsTable.findFirst({
      where: {
        OR: [
          { requesterId: me, addresseeId: target.id },
          { requesterId: target.id, addresseeId: me },
        ],
      },
    });
    if (existing?.status === "accepted") {
      throw new TRPCError({ code: "CONFLICT", message: "Already friends." });
    }
    if (existing?.requesterId === me) {
      throw new TRPCError({ code: "CONFLICT", message: "Request already sent." });
    }
    if (existing) {
      await db
        .update(friendshipsTable)
        .set({ status: "accepted" })
        .where(pairWhere(me, target.id));
    } else {
      await db
        .insert(friendshipsTable)
        .values({ requesterId: me, addresseeId: target.id });
    }

    const row = await db.query.friendshipsTable.findFirst({
      where: {
        OR: [
          { requesterId: me, addresseeId: target.id },
          { requesterId: target.id, addresseeId: me },
        ],
      },
      with: { requester: true, addressee: true },
    });
    return toFriend(row!, me);
  });

/** Accepts or declines (deletes) a pending request sent to me. */
const respondToRequest = protectedProcedure
  .input(FriendResponse)
  .mutation(async ({ ctx, input }) => {
    const where = and(
      eq(friendshipsTable.requesterId, input.requesterId),
      eq(friendshipsTable.addresseeId, ctx.subject.id),
      eq(friendshipsTable.status, "pending"),
    );
    const changed = input.accept
      ? await db
          .update(friendshipsTable)
          .set({ status: "accepted" })
          .where(where)
          .returning()
      : await db.delete(friendshipsTable).where(where).returning();
    if (changed.length === 0) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Request not found." });
    }
  });

/** Removes a friend, or cancels/declines a pending request, either direction. */
const removeFriend = protectedProcedure
  .input(ProfileIdentity)
  .mutation(async ({ ctx, input }) => {
    await db
      .delete(friendshipsTable)
      .where(pairWhere(ctx.subject.id, input.profileId));
  });

export const friendsApiRouter = createTRPCRouter({
  getFriends,
  getPendingRequests,
  sendRequest,
  respondToRequest,
  removeFriend,
});
