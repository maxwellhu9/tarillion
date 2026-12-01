/**
 * Profile procedures: reading, creating and editing user profiles.
 * See docs/SCHEMA_AND_API.md § profiles.
 */

import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { db } from "@/server/db";
import { profilesTable } from "@/server/db/schema";
import {
  DraftProfileImage,
  NewUser,
  ProfileHandle,
  ProfileIdentity,
  ProfileSearch,
  ProfileUpdate,
} from "@/server/models/inputs";
import { Profile } from "@/server/models/responses";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "../trpc";

/** The signed-in user's profile. */
const getAuthedUserProfile = protectedProcedure
  .output(Profile)
  .query(async ({ ctx }) => {
    const profile = await db.query.profilesTable.findFirst({
      where: { id: ctx.subject.id },
    });
    if (!profile) throw new TRPCError({ code: "NOT_FOUND" });
    return Profile.parse(profile);
  });

/** Called once right after Supabase sign-up to create the profile row. */
const handleNewUser = protectedProcedure
  .input(NewUser)
  .mutation(async ({ ctx, input }) => {
    const taken = await db.query.profilesTable.findFirst({
      where: { handle: input.handle },
    });
    if (taken) {
      throw new TRPCError({ code: "CONFLICT", message: "Handle is taken." });
    }
    await db.insert(profilesTable).values({ id: ctx.subject.id, ...input });
  });

async function findProfile(where: { id: string } | { handle: string }) {
  const profile = await db.query.profilesTable.findFirst({ where });
  if (!profile) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Profile not found." });
  }
  return Profile.parse(profile);
}

const getProfile = publicProcedure
  .input(ProfileIdentity)
  .output(Profile)
  .query(({ input }) => findProfile({ id: input.profileId }));

const getProfileByHandle = publicProcedure
  .input(ProfileHandle)
  .output(Profile)
  .query(({ input }) => findProfile({ handle: input.handle }));

const updateProfile = protectedProcedure
  .input(ProfileUpdate)
  .output(Profile)
  .mutation(async ({ ctx, input }) => {
    if (input.handle) {
      const taken = await db.query.profilesTable.findFirst({
        where: { handle: input.handle, id: { ne: ctx.subject.id } },
      });
      if (taken) {
        throw new TRPCError({ code: "CONFLICT", message: "Handle is taken." });
      }
    }
    if (input.name === undefined && input.handle === undefined) {
      return findProfile({ id: ctx.subject.id });
    }
    const [profile] = await db
      .update(profilesTable)
      .set(input)
      .where(eq(profilesTable.id, ctx.subject.id))
      .returning();
    if (!profile) throw new TRPCError({ code: "NOT_FOUND" });
    return Profile.parse(profile);
  });

const updateAvatar = protectedProcedure
  .input(DraftProfileImage)
  .mutation(async ({ ctx, input }) => {
    await db
      .update(profilesTable)
      .set({ avatarUrl: input.avatarUrl })
      .where(eq(profilesTable.id, ctx.subject.id));
  });

/** Case-insensitive substring match on handle or name, excluding me. */
const searchProfiles = protectedProcedure
  .input(ProfileSearch)
  .output(Profile.array())
  .query(async ({ ctx, input }) => {
    const pattern = `%${input.query.trim().replace(/[\\%_]/g, "\\$&")}%`;
    const profiles = await db.query.profilesTable.findMany({
      where: {
        id: { ne: ctx.subject.id },
        OR: [{ handle: { ilike: pattern } }, { name: { ilike: pattern } }],
      },
      orderBy: { handle: "asc" },
      limit: 20,
    });
    return Profile.array().parse(profiles);
  });

export const profilesApiRouter = createTRPCRouter({
  getAuthedUserProfile,
  handleNewUser,
  getProfile,
  getProfileByHandle,
  updateProfile,
  updateAvatar,
  searchProfiles,
});
