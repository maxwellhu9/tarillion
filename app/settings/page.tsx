import { requireUser } from "@/utils/supabase/auth";
import SettingsPage from "./settings-page";

export default async function Page() {
  const user = await requireUser();
  return <SettingsPage user={user} />;
}
