/**
 * Route for today's dive (`/dive`), full screen with no header. Guests see the
 * surface and a sign-in link.
 */

import DivePage from "./dive-page";
import { getOptionalUser } from "@/utils/supabase/auth";

export default async function Page() {
  const user = await getOptionalUser();
  return <DivePage user={user} />;
}
