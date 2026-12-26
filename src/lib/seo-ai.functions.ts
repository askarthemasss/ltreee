import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { pendingMigrationRpc } from "./pending-migration-rpc";

const Input = z.object({
  display_name: z.string().max(60),
  username: z.string().max(40),
  bio: z.string().max(300),
  location: z.string().max(80),
  focus: z.string().max(200),
  link_titles: z.array(z.string().max(80)).max(30),
  project_titles: z.array(z.string().max(120)).max(30),
});

export type SeoSuggestion = { title: string; description: string };

export const generateProfileSeo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => Input.parse(data))
  .handler(async ({ data, context }) => {
    const { runSeoGeneration } = await import("./seo-admission.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { generateTextWithAI } = await import("./ai.server");
    const rpc = pendingMigrationRpc(supabaseAdmin);
    const prompt = [
      `Name: ${data.display_name || "@" + data.username}`,
      `Username: ${data.username}`,
      data.bio && `Bio: ${data.bio}`,
      data.location && `Location: ${data.location}`,
      data.focus && `What they want to be found for: ${data.focus}`,
      data.link_titles.length && `Links: ${data.link_titles.join(", ")}`,
      data.project_titles.length && `Projects: ${data.project_titles.join(", ")}`,
    ]
      .filter(Boolean)
      .join("\n");

    return runSeoGeneration(
      { userId: context.userId, claims: context.claims },
      prompt,
      process.env,
      {
        reserve: async (userId, limits) => {
          const { data, error } = await rpc<unknown>("reserve_seo_generation", {
            p_user_id: userId,
            p_user_limit: limits.userLimit,
            p_global_limit: limits.globalLimit,
            p_global_concurrent: limits.globalConcurrent,
          }).abortSignal(AbortSignal.timeout(5000));
          if (error) throw new Error("SEO admission unavailable");
          return data;
        },
        finish: async (id, userId) => {
          const { data, error } = await rpc<boolean>("finish_seo_generation", {
            p_id: id,
            p_user_id: userId,
          }).abortSignal(AbortSignal.timeout(5000));
          if (error || data !== true) throw new Error("SEO finalization unavailable");
        },
        generate: (prompt) =>
          generateTextWithAI({
            system:
              "You write SEO metadata for a person's public link-in-bio page on LTReee. " +
              'Reply with ONLY a JSON object: {"title": string, "description": string}. ' +
              "Title: at most 60 characters, include the person's name, end with ' | LTReee' if it fits. " +
              "Description: 140-155 characters, natural, specific, mention what they do and what visitors find. " +
              "Never invent facts not given. No emojis, no quotes around the whole thing.",
            prompt,
          }),
        log: (event) => console.error("[seo-ai]", event),
      },
    );
  });
