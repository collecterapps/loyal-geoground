import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  username: string | null;
  phone: string | null;
  organization: string | null;
  avatar_url: string | null;
};

/** Turns a stored avatars-bucket path into a temporary viewable URL. */
export async function signedAvatarUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  const { data } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60 * 24 * 7);
  return data?.signedUrl ?? null;
}

export function useProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setAvatarUrl(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from("profiles")
      .select("id,email,full_name,username,phone,organization,avatar_url")
      .eq("id", user.id)
      .maybeSingle();
    const p = (data as Profile | null) ?? {
      id: user.id,
      email: user.email ?? null,
      full_name: null,
      username: null,
      phone: null,
      organization: null,
      avatar_url: null,
    };
    setProfile(p);
    setAvatarUrl(await signedAvatarUrl(p.avatar_url));
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  return { profile, avatarUrl, loading, reload: load };
}
