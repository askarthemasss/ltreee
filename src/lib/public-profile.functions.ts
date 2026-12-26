import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

import {
  loadPublicProfile,
  type PublicProfile,
  type PublicLink,
  type PublicProject,
} from "./public-profile-data";
export type { PublicProfile, PublicLink, PublicProject } from "./public-profile-data";

export const getPublicProfile = createServerFn({ method: "GET" })
  .inputValidator((data: { username: string }) => ({
    username: String(data.username ?? "").toLowerCase(),
  }))
  .handler(async ({ data }): Promise<PublicProfile | null> => {
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const supabase = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
            h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });

    // Published profile view and anonymous RLS still enforce privacy.
    return loadPublicProfile({
      profile: async () => {
        const { data: profile, error } = await supabase
          .from("public_profiles" as never)
          .select(
            "id, user_id, username, display_name, bio, avatar_url, location, website_url, email, phone, seo_title, seo_description",
          )
          .eq("username", data.username)
          .maybeSingle();
        return {
          data: profile as unknown as Omit<PublicProfile, "links" | "projects"> | null,
          error,
        };
      },
      links: async (id) => {
        const { data: links, error } = await supabase
          .from("links")
          .select("id, title, url, platform, display_order")
          .eq("profile_id", id)
          .eq("is_active", true)
          .eq("is_private", false)
          .order("display_order", { ascending: true })
          .order("id", { ascending: true });
        return { data: links as PublicLink[] | null, error };
      },
      projects: async (id) => {
        const { data: projects, error } = await supabase
          .from("projects")
          .select("id, title, description, demo_url, repo_url, cover_path, tags, display_order")
          .eq("profile_id", id)
          .eq("is_visible", true)
          .order("display_order", { ascending: true })
          .order("id", { ascending: true });
        return { data: projects as PublicProject[] | null, error };
      },
    });
  });
