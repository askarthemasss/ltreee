export type PublicLink = {
  id: string;
  title: string;
  url: string;
  platform: string;
  display_order: number;
};

export type PublicProject = {
  id: string;
  title: string;
  description: string;
  demo_url: string | null;
  repo_url: string | null;
  cover_path: string | null;
  tags: string[];
  display_order: number;
};

export type PublicProfile = {
  id: string;
  user_id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  location: string | null;
  website_url: string | null;
  email: string | null;
  phone: string | null;
  seo_title: string | null;
  seo_description: string | null;
  links: PublicLink[];
  projects: PublicProject[];
};

type QueryResult<T> = { data: T | null; error: unknown };
type ProfileRow = Omit<PublicProfile, "links" | "projects">;
type PublicProfileQueries = {
  profile: () => PromiseLike<QueryResult<ProfileRow>>;
  links: (id: string) => PromiseLike<QueryResult<PublicLink[]>>;
  projects: (id: string) => PromiseLike<QueryResult<PublicProject[]>>;
};

async function read<T>(stage: string, query: () => PromiseLike<QueryResult<T>>): Promise<T | null> {
  try {
    const result = await query();
    if (result.error) throw new Error("query failed");
    return result.data;
  } catch {
    // Log only the stage, never provider payloads/credentials or user data.
    console.warn(`[public-profile] ${stage} unavailable`);
    throw new Error("Public profile temporarily unavailable. Please retry.");
  }
}

export async function loadPublicProfile(
  queries: PublicProfileQueries,
): Promise<PublicProfile | null> {
  const profile = await read("profile", queries.profile);
  if (!profile) return null;
  const [links, projects] = await Promise.all([
    read("links", () => queries.links(profile.id)),
    read("projects", () => queries.projects(profile.id)),
  ]);
  if (!links || !projects) throw new Error("Public profile temporarily unavailable. Please retry.");
  return { ...profile, links, projects };
}
