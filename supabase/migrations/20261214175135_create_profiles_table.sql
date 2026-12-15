/*
# Create profiles table

1. Purpose
NEXUS stores one profile row per signed-up user, holding display preferences and identity details shown across the app.

2. New Tables
- `profiles`
  - `id` (uuid, primary key, references auth.users, on delete cascade)
  - `display_name` (text)
  - `avatar_url` (text, nullable)
  - `timezone` (text, default 'Asia/Kolkata')
  - `theme` (text, default 'dark')
  - `created_at` (timestamptz, default now)
  - `updated_at` (timestamptz, default now, auto-updated by trigger)

3. Security
- Enable Row Level Security on `profiles`.
- Grant SELECT, INSERT (id, display_name, avatar_url, timezone, theme), UPDATE (same columns) to `authenticated` only.
- Four owner-scoped policies: each authenticated user can SELECT, INSERT (only where id = auth.uid()), UPDATE, and DELETE their own profile row and nothing else. The `id` column defaults to `auth.uid()` so a frontend insert that omits the id still satisfies the policy.
- No `anon` access: unauthenticated visitors cannot read or write any profile.

4. Automation
- Trigger `handle_new_user` automatically creates a profile row whenever a new user signs up, pulling display_name from signup metadata (falling back to the email prefix) so no duplicate or missing profiles can occur.
- Trigger `set_updated_at` refreshes `updated_at` on every profile update.
*/

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  display_name text NOT NULL DEFAULT '' ,
  avatar_url text,
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  theme text NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light', 'system')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT (id, display_name, avatar_url, timezone, theme) ON public.profiles TO authenticated;
GRANT UPDATE (display_name, avatar_url, timezone, theme) ON public.profiles TO authenticated;
GRANT DELETE ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can delete own profile" ON public.profiles;
CREATE POLICY "Users can delete own profile"
ON public.profiles FOR DELETE
TO authenticated
USING (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, theme)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(NEW.raw_user_meta_data ->> 'display_name', ''),
      split_part(NEW.email, '@', 1)
    ),
    'dark'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP FUNCTION IF EXISTS public.set_updated_at_timestamp() CASCADE;
CREATE FUNCTION public.set_updated_at_timestamp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at_timestamp();

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO authenticated;
