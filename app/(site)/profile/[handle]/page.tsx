import { getOptionalUser } from "@/utils/supabase/auth";
import ProfilePage from "./profile-page";

export default async function Page({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const user = await getOptionalUser();
  return <ProfilePage handle={handle} viewerId={user?.id ?? null} />;
}
