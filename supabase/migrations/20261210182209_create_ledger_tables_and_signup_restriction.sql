/*
# Ledger tables + signup email restriction

1. Plain-English summary
- Replaces browser local storage with cloud storage so entries and receipt
  settings sync across devices for the signed-in shop owner.

2. New Tables
- `ledger_entries`: one row per sale/purchase/expense entry.
  - `id` uuid primary key
  - `user_id` uuid, owner, defaults to the signed-in user
  - `entry_date` date, `entry_type` (sale|purchase|expense),
    `description` text, `quantity` numeric > 0, `unit_price` numeric,
    `amount` numeric > 0, `note` text, `created_at` timestamptz
- `receipt_settings`: one row per user of receipt print settings
  (shop name, address/phone, color theme, footer text).

3. Security
- RLS enabled on both tables.
- Four owner-scoped policies per table (SELECT/INSERT/UPDATE/DELETE)
  TO authenticated, using auth.uid() = user_id.
- Grants limited to the privileges the app uses.
- Trigger on auth.users signup that rejects every email except the
  allowed owner email with a Burmese error message.
*/

CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  entry_type text NOT NULL CHECK (entry_type IN ('sale','purchase','expense')),
  description text NOT NULL,
  quantity numeric NOT NULL CHECK (quantity > 0),
  unit_price numeric,
  amount numeric NOT NULL CHECK (amount > 0),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ledger_entries_user_date_idx
  ON public.ledger_entries (user_id, entry_date);

CREATE TABLE IF NOT EXISTS public.receipt_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  shop_name text NOT NULL DEFAULT 'ဆိုင်စာရင်း',
  address_phone text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT 'black' CHECK (color IN ('black','blue','green','purple')),
  footer_text text NOT NULL DEFAULT 'ဝယ်ယူအားပေးမှုအတွက် ကျေးဇူးတင်ပါသည်',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipt_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own entries" ON public.ledger_entries;
DROP POLICY IF EXISTS "Users can insert own entries" ON public.ledger_entries;
DROP POLICY IF EXISTS "Users can update own entries" ON public.ledger_entries;
DROP POLICY IF EXISTS "Users can delete own entries" ON public.ledger_entries;
DROP POLICY IF EXISTS "Users can read own receipt settings" ON public.receipt_settings;
DROP POLICY IF EXISTS "Users can insert own receipt settings" ON public.receipt_settings;
DROP POLICY IF EXISTS "Users can update own receipt settings" ON public.receipt_settings;
DROP POLICY IF EXISTS "Users can delete own receipt settings" ON public.receipt_settings;

CREATE POLICY "Users can read own entries" ON public.ledger_entries
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own entries" ON public.ledger_entries
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own entries" ON public.ledger_entries
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own entries" ON public.ledger_entries
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Users can read own receipt settings" ON public.receipt_settings
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own receipt settings" ON public.receipt_settings
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own receipt settings" ON public.receipt_settings
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own receipt settings" ON public.receipt_settings
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ledger_entries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.receipt_settings TO authenticated;

CREATE OR REPLACE FUNCTION public.restrict_signup_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF lower(NEW.email) <> 'tclt5659@gmail.com' THEN
    RAISE EXCEPTION 'ခွင့်ပြုချက်မရှိသော အီးမေးလ်ဖြစ်ပါသည်';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS restrict_signup_email_trigger ON auth.users;
CREATE TRIGGER restrict_signup_email_trigger
BEFORE INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.restrict_signup_email();

REVOKE EXECUTE ON FUNCTION public.restrict_signup_email() FROM PUBLIC, anon, authenticated;
