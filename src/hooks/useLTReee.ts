import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usernameError } from "@/lib/validation";
import { toast } from "sonner";
import { reorderRows } from "@/lib/reorder";
import { pendingMigrationRpc } from "@/lib/pending-migration-rpc";
import { ownerQueryKey } from "@/lib/owner-query";
import { useOwnerId } from "@/hooks/useOwnerId";
import type { Database } from "@/integrations/supabase/types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type LinkRow = Database["public"]["Tables"]["links"]["Row"];

export function useSession() {
  const ownerId = useOwnerId();
  return useQuery({
    queryKey: ownerQueryKey(ownerId, "session"),
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error || data.user?.id !== ownerId)
        throw new Error("Your session changed. Please refresh.");
      return data.user;
    },
    staleTime: 60_000,
  });
}

export function useProfile() {
  const ownerId = useOwnerId();
  return useQuery({
    queryKey: ownerQueryKey(ownerId, "profile"),
    queryFn: async (): Promise<Profile | null> => {
      const { data: userData, error: authError } = await supabase.auth.getUser();
      const user = userData.user;
      if (authError || user?.id !== ownerId)
        throw new Error("Your session changed. Please refresh.");
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useLinks(profileId: string | undefined) {
  const ownerId = useOwnerId();
  return useQuery({
    queryKey: ownerQueryKey(ownerId, "links", profileId),
    enabled: Boolean(profileId),
    queryFn: async (): Promise<LinkRow[]> => {
      const { data, error } = await supabase
        .from("links")
        .select("*")
        .eq("profile_id", profileId!)
        .order("display_order", { ascending: true })
        .order("id", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCreateProfile() {
  const ownerId = useOwnerId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { username: string; display_name: string }) => {
      const errorMessage = usernameError(input.username);
      if (errorMessage) throw new Error(errorMessage);
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (user?.id !== ownerId) throw new Error("Your session changed. Please sign in again.");
      const { data, error } = await supabase
        .from("profiles")
        .insert({ user_id: user.id, username: input.username, display_name: input.display_name })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ownerQueryKey(ownerId, "profile") }),
  });
}

export function useUpdateProfile() {
  const ownerId = useOwnerId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<Profile> & { id: string }) => {
      const { id, ...rest } = patch;
      if (rest.username !== undefined) {
        const errorMessage = usernameError(rest.username);
        if (errorMessage) throw new Error(errorMessage);
      }
      const { data, error } = await supabase
        .from("profiles")
        .update(rest)
        .eq("id", id)
        .eq("user_id", ownerId)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      qc.setQueryData(ownerQueryKey(ownerId, "profile"), data);
    },
  });
}

export function useLinkMutations(profileId: string | undefined) {
  const ownerId = useOwnerId();
  const qc = useQueryClient();
  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ownerQueryKey(ownerId, "links", profileId) });

  const create = useMutation({
    mutationFn: async (input: {
      title: string;
      url: string;
      platform: string;
      display_order: number;
      is_private?: boolean;
    }) => {
      const { error } = await supabase.from("links").insert({ ...input, profile_id: profileId! });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: async (patch: Partial<LinkRow> & { id: string }) => {
      const { id, ...rest } = patch;
      const { error } = await supabase.from("links").update(rest).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("links").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const reorder = useMutation({
    scope: { id: `links-reorder:${ownerId}:${profileId}` },
    mutationFn: (ordered: LinkRow[]) =>
      reorderRows(profileId, ordered, (args) =>
        pendingMigrationRpc(supabase)<void>("reorder_links", args),
      ),
    onError: () =>
      toast.error("Could not save order. The latest order will be reloaded; please retry."),
    onSettled: invalidate,
  });

  return { create, update, remove, reorder };
}

export async function checkUsernameAvailable(username: string): Promise<boolean> {
  const { checkUsernameAvailability } = await import("@/lib/username.functions");
  const result = await checkUsernameAvailability({ data: { username } });
  return Boolean(result.available);
}
