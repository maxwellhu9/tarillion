/**
 * Helper file that abstracts functionality for uploading images to Supabase storage.
 *
 * @author Ajay Gandecha <agandecha@unc.edu>
 * @license MIT
 * @see https://comp426-25f.github.io/
 */

import { Subject } from "@/server/models/auth";
import { SupabaseClient } from "@supabase/supabase-js";

/**
 * Uploads to a new path each time so the public URL changes and browsers
 * don't keep showing the cached old avatar. Returns the stored path.
 */
// ponytail: old avatar files stay in the bucket; remove the previous path here if storage matters.
export const uploadAvatarFileToSupabase = async (
  supabase: SupabaseClient,
  subject: Subject,
  file: File,
): Promise<string> => {
  const { data, error } = await supabase.storage
    .from("avatars")
    .upload(`${subject.id}/${Date.now()}`, file, { contentType: file.type });
  if (error) throw new Error(`Couldn't upload avatar: ${error.message}`);
  return data.path;
};
