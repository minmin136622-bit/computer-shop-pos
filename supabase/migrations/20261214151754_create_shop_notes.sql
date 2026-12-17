/*
# Create shop_notes table

1. Plain-English summary
- Adds a small note pad for the shop owner: reminders, stock orders,
  customer debts. Notes are private to the signed-in owner and sync
  across devices like the ledger entries.

2. New Tables
- `shop_notes`
  - `id` uuid primary key
  - `user_id` uuid, owner, defaults to the signed-in user
  - `title` text (note heading, required)
  - `details` text (note body, required)
  - `created_at` timestamptz, set when the note is first saved
  - `updated_at` timestamptz, refreshed on edit

3. Security
- RLS enabled on `shop_notes`.
- Four owner-scoped policies (SELECT/INSERT/UPDATE/DELETE)
  TO authenticated using auth.uid() = user_id.
- Grants limited to authenticated CRUD on the table.
*/

CREATE TABLE IF NOT EXISTS public.shop_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  details text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS shop_notes_user_created_idx
  ON public.shop_notes (user_id, created_at DESC);

ALTER TABLE public.shop_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own notes" ON public.shop_notes;
DROP POLICY IF EXISTS "Users can insert own notes" ON public.shop_notes;
DROP POLICY IF EXISTS "Users can update own notes" ON public.shop_notes;
DROP POLICY IF EXISTS "Users can delete own notes" ON public.shop_notes;

CREATE POLICY "Users can read own notes" ON public.shop_notes
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own notes" ON public.shop_notes
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own notes" ON public.shop_notes
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own notes" ON public.shop_notes
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.shop_notes TO authenticated;
