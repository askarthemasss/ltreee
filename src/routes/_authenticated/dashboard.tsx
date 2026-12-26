import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Copy, ExternalLink, Loader2 } from "lucide-react";
import { normalizeUrl, usernameError } from "@/lib/validation";
import { profileUrl, profileUrlDisplay } from "@/lib/site-url";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { PreviewPane } from "@/components/dashboard/PreviewPane";
import { ProfileEditor, type ProfileDraft } from "@/components/dashboard/ProfileEditor";
import { LinkManager } from "@/components/dashboard/LinkManager";
import { SeoGenerator } from "@/components/dashboard/SeoGenerator";
import { UsernameInput, type UsernameStatus } from "@/components/dashboard/UsernameInput";
import {
  useCreateProfile,
  useLinkMutations,
  useLinks,
  useProfile,
  useSession,
  useUpdateProfile,
  type LinkRow,
  type Profile,
} from "@/hooks/useLTReee";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Your editor — LTReee" },
      { name: "description", content: "Edit your LTReee profile, links and publish state." },
      { property: "og:title", content: "Your editor — LTReee" },
      { property: "og:description", content: "Edit your LTReee profile, links and publish state." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const profileQuery = useProfile();

  if (profileQuery.isLoading) {
    return (
      <DashboardLayout>
        <div className="grid place-items-center py-24 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          <span className="sr-only">Loading</span>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      {profileQuery.data ? <Editor profile={profileQuery.data} /> : <Onboarding />}
    </DashboardLayout>
  );
}

function Onboarding() {
  const createProfile = useCreateProfile();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [status, setStatus] = useState<UsernameStatus>("idle");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (status !== "available") return;
    try {
      await createProfile.mutateAsync({ username, display_name: displayName.trim() || username });
      toast.success("Your orbit is ready");
    } catch {
      toast.error("We couldn't create that profile. Try a different username.");
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-display text-2xl font-semibold">Claim your link</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This is the address you'll share. You can change it later.
      </p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-5 rounded-2xl glass p-5 sm:p-6">
        <UsernameInput value={username} onChange={setUsername} onStatusChange={setStatus} />
        <div className="space-y-2">
          <Label htmlFor="onboard-name">Display name</Label>
          <Input
            id="onboard-name"
            value={displayName}
            maxLength={60}
            placeholder="Your name"
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>
        <Button
          type="submit"
          className="w-full"
          disabled={status !== "available" || createProfile.isPending}
        >
          {createProfile.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          Create my LTReee
        </Button>
      </form>
    </div>
  );
}

function Editor({ profile }: { profile: NonNullable<ReturnType<typeof useProfile>["data"]> }) {
  const linksQuery = useLinks(profile.id);
  const updateProfile = useUpdateProfile();
  const links = useLinkMutations(profile.id);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [copied, setCopied] = useState(false);
  const [replacement, setReplacement] = useState("");
  const [replacementStatus, setReplacementStatus] = useState<UsernameStatus>("idle");
  const reservedCurrent = usernameError(profile.username) === "That username is reserved";

  const [draft, setDraft] = useState<ProfileDraft>({
    display_name: profile.display_name ?? "",
    bio: profile.bio ?? "",
    location: profile.location ?? "",
    website_url: profile.website_url ?? "",
    email: profile.email ?? "",
    phone: profile.phone ?? "",
    show_email: profile.show_email ?? false,
    show_phone: profile.show_phone ?? false,
    avatar_url: profile.avatar_url,
  });

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const publicUrl = profileUrl(profile.username);
  const publicUrlDisplay = profileUrlDisplay(profile.username);

  async function save(next: ProfileDraft) {
    setSaveState("saving");
    const website = next.website_url.trim() ? normalizeUrl(next.website_url) : null;
    if (next.website_url.trim() && !website) {
      setSaveState("idle");
      toast.error("Enter a valid website address starting with http:// or https://");
      return;
    }
    const email = next.email.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setSaveState("idle");
      toast.error("Enter a valid email address, or leave it empty.");
      return;
    }
    const phone = next.phone.trim();
    if (phone && !/^\+?[0-9 ()-]{5,20}$/.test(phone)) {
      setSaveState("idle");
      toast.error("Enter a valid mobile number, or leave it empty.");
      return;
    }
    try {
      await updateProfile.mutateAsync({
        id: profile.id,
        display_name: next.display_name,
        bio: next.bio,
        location: next.location || null,
        website_url: website,
        email: email || null,
        phone: phone || null,
        show_email: next.show_email,
        show_phone: next.show_phone,
        avatar_url: next.avatar_url,
      });
      setSaveState("saved");
    } catch {
      setSaveState("idle");
      toast.error("Changes couldn't be saved. Check your connection.");
    }
  }

  async function togglePublished(value: boolean) {
    try {
      await updateProfile.mutateAsync({ id: profile.id, is_published: value });
      toast.success(value ? "Your page is live" : "Your page is now private");
    } catch {
      toast.error("Couldn't update publish state.");
    }
  }

  const publicLinks = (linksQuery.data ?? []).filter((l) => !l.is_private);
  const activeLinks = publicLinks.filter((l) => l.is_active);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <section className="flex flex-col gap-4 rounded-2xl glass p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <h1 className="font-display text-lg font-semibold">Your page</h1>
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {profileUrlDisplay(profile.username)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                await navigator.clipboard.writeText(publicUrl);
                setCopied(true);
              }}
            >
              {copied ? (
                <Check className="size-4" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <a href={`/${profile.username}`} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-4" aria-hidden="true" />
                Visit
              </a>
            </Button>
            <div className="flex items-center gap-2 rounded-lg bg-secondary/60 px-3 py-1.5">
              <Switch
                id="published"
                checked={profile.is_published}
                onCheckedChange={(v) => void togglePublished(v)}
              />
              <Label htmlFor="published" className="text-sm">
                {profile.is_published ? "Published" : "Private"}
              </Label>
            </div>
          </div>
        </section>

        {reservedCurrent && (
          <section className="rounded-2xl glass p-5">
            <h2 className="font-semibold">Choose a new public username</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Your current username conflicts with an application route. Your data is unchanged;
              choose a new public address when ready.
            </p>
            <form
              className="mt-4 space-y-4"
              onSubmit={async (event) => {
                event.preventDefault();
                if (replacementStatus !== "available" || usernameError(replacement)) return;
                try {
                  await updateProfile.mutateAsync({ id: profile.id, username: replacement });
                  toast.success("Public username updated");
                } catch {
                  toast.error("Could not change the username. Check availability and try again.");
                }
              }}
            >
              <UsernameInput
                value={replacement}
                onChange={setReplacement}
                onStatusChange={setReplacementStatus}
              />
              <Button
                type="submit"
                disabled={replacementStatus !== "available" || updateProfile.isPending}
              >
                Change username
              </Button>
            </form>
          </section>
        )}
        <ProfileEditor
          profile={profile}
          draft={draft}
          onDraftChange={setDraft}
          onSave={(next) => void save(next)}
          saveState={saveState}
        />

        <LinkManager
          links={publicLinks}
          loading={linksQuery.isLoading}
          publicUrl={publicUrl}
          publicUrlDisplay={publicUrlDisplay}
          onCreate={async (value) => {
            await links.create.mutateAsync({
              ...value,
              display_order: (linksQuery.data ?? []).length,
            });
          }}
          onUpdate={async (id, value) => {
            await links.update.mutateAsync({ id, ...value });
          }}
          onDelete={async (id) => {
            await links.remove.mutateAsync(id);
          }}
          reorderPending={links.reorder.isPending}
          onReorder={(ordered: LinkRow[]) => links.reorder.mutate(ordered)}
        />

        <SeoGenerator
          profile={profile}
          details={{ display_name: draft.display_name, bio: draft.bio, location: draft.location }}
          linkTitles={activeLinks.map((l) => l.title)}
        />

        <AccountSettings profile={profile} />
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <PreviewPane
          profile={{
            username: profile.username,
            display_name: draft.display_name,
            bio: draft.bio,
            avatar_url: draft.avatar_url,
            location: draft.location,
            website_url: draft.website_url,
            email: draft.show_email ? draft.email : "",
            phone: draft.show_phone ? draft.phone : "",
          }}
          links={activeLinks}
        />
      </aside>
    </div>
  );
}

function AccountSettings({ profile }: { profile: Profile }) {
  const session = useSession();
  const updateProfile = useUpdateProfile();
  const [username, setUsername] = useState<string | null>(null);
  const [status, setStatus] = useState<UsernameStatus>("idle");

  const value = username ?? profile.username;
  const changed = value !== profile.username;

  async function saveUsername() {
    try {
      await updateProfile.mutateAsync({ id: profile.id, username: value });
      setUsername(null);
      toast.success("Username updated");
    } catch {
      toast.error("That username isn't available.");
    }
  }

  return (
    <section className="space-y-5 rounded-2xl glass p-5 sm:p-6" aria-labelledby="account-heading">
      <div className="border-b border-border pb-4">
        <h2 id="account-heading" className="font-display text-lg font-semibold">
          Account & settings
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Signed in as <span className="text-foreground">{session.data?.email ?? "—"}</span>
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold">Your link</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Changing your username changes your public address immediately.
          </p>
        </div>
        <UsernameInput value={value} onChange={setUsername} onStatusChange={setStatus} />
        <Button
          onClick={() => void saveUsername()}
          disabled={!changed || status !== "available" || updateProfile.isPending}
        >
          {updateProfile.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          Save username
        </Button>
      </div>
    </section>
  );
}
