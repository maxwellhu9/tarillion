import { requireUser } from "@/utils/supabase/auth";
import FriendsPage from "./friends-page";

export default async function Page() {
  await requireUser();
  return <FriendsPage />;
}
