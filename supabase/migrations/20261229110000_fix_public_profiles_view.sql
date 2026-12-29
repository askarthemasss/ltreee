-- Fix public profile pages returning 500 ("Profile unavailable").
--
-- Root cause: public.public_profiles is SECURITY INVOKER, so it runs with
-- the caller's (anon) column grants. The app now selects email, phone,
-- seo_title and seo_description from the view, but anon was deliberately
-- never granted email/phone on public.profiles (opt-in contact details are
-- exposed only via the public.public_contacts mirror) and was never granted
-- the SEO columns either. Every anon read of the view therefore failed with
-- Postgres 42501 "permission denied for table profiles".
--
-- This migration:
--   1. Ensures the SEO columns exist on profiles (no-op where they already do).
--   2. Grants anon SELECT on only the safe public columns of profiles,
--      including seo_title/seo_description. email/phone stay ungranted.
--   3. Recreates public_profiles as SECURITY INVOKER, taking email/phone
--      from public_contacts (published + opted-in only) and including the
--      SEO columns. Published-only filtering is preserved.
-- It is idempotent and safe to re-run.

-- 1. SEO columns (present in production types, missing from repo migrations)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS seo_title text,
  ADD COLUMN IF NOT EXISTS seo_description text;

-- 2. Column-level anon grants: safe public columns only.
--    show_email/show_phone/is_published are needed by the public_contacts
--    RLS policy subquery when the view runs as anon.
--    Deliberately NOT granted: email, phone (see public_contacts mirror).
GRANT SELECT (
  id, user_id, username, display_name, bio, avatar_url,
  location, website_url, is_published, show_email, show_phone,
  seo_title, seo_description, created_at, updated_at
) ON public.profiles TO anon;

-- 3. Recreate the public view. Column set matches what the app selects in
--    src/lib/public-profile.functions.ts plus is_published (sitemap filter).
DROP VIEW IF EXISTS public.public_profiles;
CREATE VIEW public.public_profiles
WITH (security_invoker = on) AS
SELECT
  p.id,
  p.user_id,
  p.username,
  p.display_name,
  p.bio,
  p.avatar_url,
  p.location,
  p.website_url,
  p.is_published,
  c.email,
  c.phone,
  p.seo_title,
  p.seo_description
FROM public.profiles p
LEFT JOIN public.public_contacts c ON c.profile_id = p.id
WHERE p.is_published = true;

GRANT SELECT ON public.public_profiles TO anon, authenticated;
GRANT ALL ON public.public_profiles TO service_role;
