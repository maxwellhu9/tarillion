/**
 * Route for the home page (`/`).
 *
 * This is a Server Component. It runs only on the server, where it loads the
 * current user, if signed in. Guests can browse the daily prompts.
 *
 * @author Ajay Gandecha <agandecha@unc.edu>
 * @license MIT
 * @see https://comp426-25f.github.io/
 */

import HomePage from "./home-page";
import { getOptionalUser } from "@/utils/supabase/auth";

export default async function Page() {
  const user = await getOptionalUser();
  return <HomePage user={user} />;
}
