import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

/** Public URL of a path in the `avatars` storage bucket. */
export const avatarPublicUrl = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${path}`;

export function ProfileAvatar({
  profile,
  className,
}: {
  profile: { name: string; avatarUrl: string | null };
  className?: string;
}) {
  return (
    <Avatar className={className}>
      <AvatarImage
        src={profile.avatarUrl ? avatarPublicUrl(profile.avatarUrl) : undefined}
        alt=""
      />
      <AvatarFallback>{profile.name.slice(0, 2).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}
