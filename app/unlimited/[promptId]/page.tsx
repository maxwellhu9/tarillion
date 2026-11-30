import { notFound } from "next/navigation";
import { getOptionalUser } from "@/utils/supabase/auth";
import UnlimitedRound from "./round";

export default async function UnlimitedRoundPage({
  params,
}: {
  params: Promise<{ promptId: string }>;
}) {
  const { promptId } = await params;
  const id = Number(promptId);
  if (!/^\d+$/.test(promptId) || !Number.isSafeInteger(id) || id < 1)
    notFound();
  const user = await getOptionalUser();
  return <UnlimitedRound promptId={id} signedIn={user !== null} />;
}
