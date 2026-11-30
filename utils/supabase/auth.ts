/**
 * Server-side helpers for optional and required authentication.
 * Public game pages use getOptionalUser; protected pages use requireUser,
 * which redirects guests to the login page.
 *
 * This replaces the `getServerSideProps` functions that each page
 * used to define in the Pages Router.
 *
 * @author Ajay Gandecha <agandecha@unc.edu>
 * @license MIT
 * @see https://comp426-25f.github.io/
 */

import { redirect } from "next/navigation";
import { Subject } from "@/server/models/auth";
import { createSupabaseServerClient } from "@/utils/supabase/clients/server";

export async function getOptionalUser(): Promise<Subject | null> {
  // Create the Supabase client that works specifically on the server.
  const supabase = await createSupabaseServerClient();

  // Attempt to load the user data.
  const { data: userData, error: userError } = await supabase.auth.getClaims();

  if (userError || !userData) {
    return null;
  }

  return { id: userData.claims.sub };
}

export async function requireUser(): Promise<Subject> {
  const user = await getOptionalUser();
  if (!user) redirect("/login");
  return user;
}
