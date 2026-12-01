import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { db } from "@/server/db";
import { relations } from "@/server/db/relations";
import { profilesTable } from "@/server/db/schema";
import { friendsApiRouter } from "@/server/api/routers/friends";
import { profilesApiRouter } from "@/server/api/routers/profiles";

const postgres = new PGlite();
const memory = drizzle({ client: postgres, relations });
const original = {
  query: db.query,
  insert: db.insert,
  update: db.update,
  delete: db.delete,
};
const as = (id: string) => ({
  profiles: profilesApiRouter.createCaller({ subject: { id } }),
  friends: friendsApiRouter.createCaller({ subject: { id } }),
});
const alice = as("alice");
const bob = as("bob");
const guest = profilesApiRouter.createCaller({ subject: null });

before(async () => {
  await postgres.exec(`
    CREATE TYPE friendship_status AS ENUM ('pending', 'accepted');
    CREATE TABLE profiles (
      id text PRIMARY KEY, name text NOT NULL, handle text NOT NULL UNIQUE,
      avatar_url text, created_at timestamp NOT NULL DEFAULT now()
    );
    CREATE TABLE friendships (
      requester_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      addressee_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      status friendship_status NOT NULL DEFAULT 'pending',
      created_at timestamp NOT NULL DEFAULT now(),
      PRIMARY KEY (requester_id, addressee_id)
    );
  `);
  Object.assign(db, {
    query: memory.query,
    insert: memory.insert.bind(memory),
    update: memory.update.bind(memory),
    delete: memory.delete.bind(memory),
  });
});

beforeEach(async () => {
  await postgres.exec("TRUNCATE friendships, profiles;");
  await memory.insert(profilesTable).values([
    { id: "alice", name: "Alice Ram", handle: "alice" },
    { id: "bob", name: "Bob", handle: "bob_100" },
    { id: "carol", name: "Carol", handle: "bobx100" },
  ]);
});

after(async () => {
  Object.assign(db, original);
  await postgres.close();
});

test("profiles are readable by id and handle, NOT_FOUND otherwise", async () => {
  assert.equal((await guest.getProfile({ profileId: "bob" })).handle, "bob_100");
  assert.equal((await guest.getProfileByHandle({ handle: "alice" })).id, "alice");
  await assert.rejects(guest.getProfileByHandle({ handle: "nobody" }), {
    code: "NOT_FOUND",
  });
});

test("updateProfile edits fields and rejects a taken handle", async () => {
  const updated = await alice.profiles.updateProfile({ name: "Alice", handle: "ali" });
  assert.equal(updated.name, "Alice");
  assert.equal(updated.handle, "ali");
  // Keeping your own handle is fine.
  await alice.profiles.updateProfile({ handle: "ali" });
  await assert.rejects(alice.profiles.updateProfile({ handle: "bob_100" }), {
    code: "CONFLICT",
  });
  assert.equal((await alice.profiles.updateProfile({})).handle, "ali");
});

test("searchProfiles matches handle or name, excludes me, treats _ literally", async () => {
  const handles = async (query: string) =>
    (await alice.profiles.searchProfiles({ query })).map((p) => p.handle);
  assert.deepEqual(await handles("BOB"), ["bob_100", "bobx100"]);
  assert.deepEqual(await handles("b_1"), ["bob_100"]);
  assert.deepEqual(await handles("carol"), ["bobx100"]);
  assert.deepEqual(await handles("alice"), []);
  await assert.rejects(guest.searchProfiles({ query: "bob" }), {
    code: "UNAUTHORIZED",
  });
});

test("send, accept and remove a friend", async () => {
  const sent = await alice.friends.sendRequest({ handle: "bob_100" });
  assert.equal(sent.profile.id, "bob");
  assert.equal(sent.status, "pending");
  assert.equal(sent.direction, "outgoing");

  const [incoming] = await bob.friends.getPendingRequests();
  assert.equal(incoming!.profile.id, "alice");
  assert.equal(incoming!.direction, "incoming");
  await assert.rejects(alice.friends.sendRequest({ handle: "bob_100" }), {
    code: "CONFLICT",
  });

  await bob.friends.respondToRequest({ requesterId: "alice", accept: true });
  assert.deepEqual(await bob.friends.getPendingRequests(), []);
  assert.equal((await alice.friends.getFriends())[0]!.profile.id, "bob");
  assert.equal((await bob.friends.getFriends())[0]!.profile.id, "alice");
  await assert.rejects(bob.friends.sendRequest({ handle: "alice" }), {
    code: "CONFLICT",
  });

  await bob.friends.removeFriend({ profileId: "alice" });
  assert.deepEqual(await alice.friends.getFriends(), []);
});

test("sending back to someone who requested you accepts it", async () => {
  await alice.friends.sendRequest({ handle: "bob_100" });
  const friend = await bob.friends.sendRequest({ handle: "alice" });
  assert.equal(friend.status, "accepted");
  assert.equal(friend.direction, "incoming");
  assert.equal((await alice.friends.getFriends()).length, 1);
});

test("decline deletes; bad requests are rejected", async () => {
  await alice.friends.sendRequest({ handle: "bob_100" });
  // Only the addressee can respond.
  await assert.rejects(
    alice.friends.respondToRequest({ requesterId: "alice", accept: true }),
    { code: "NOT_FOUND" },
  );
  await bob.friends.respondToRequest({ requesterId: "alice", accept: false });
  assert.deepEqual(await alice.friends.getPendingRequests(), []);

  await assert.rejects(alice.friends.sendRequest({ handle: "alice" }), {
    code: "BAD_REQUEST",
  });
  await assert.rejects(alice.friends.sendRequest({ handle: "nobody" }), {
    code: "NOT_FOUND",
  });
});
