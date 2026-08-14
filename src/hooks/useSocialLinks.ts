import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type SocialLink = { id: string; platform: string; label: string; url: string };

/** Admin-managed social/contact links, shown across the app footer. */
export function useSocialLinks() {
  const [links, setLinks] = useState<SocialLink[]>([]);

  useEffect(() => {
    let active = true;
    supabase
      .from("social_links")
      .select("id,platform,label,url")
      .eq("enabled", true)
      .order("sort_order")
      .then(({ data }) => {
        if (active) setLinks((data ?? []) as SocialLink[]);
      });
    return () => {
      active = false;
    };
  }, []);

  return links;
}
