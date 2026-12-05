/*
# Secure credit balances and add atomic credit movements

1. Existing data model
- Keeps `user_credits` as the single source of truth for each authenticated user's balance.
- Keeps `credit_transactions` as the complete audit trail for purchases, welcome credits, and feature consumption.

2. New transaction columns
- `credit_transactions.action`: stable action name such as `welcome_credits`, `marketing_strategy`, `icp_insights`, `content_creation`, `smm_strategy`, or `purchase`.
- `credit_transactions.credits_used`: movement amount recorded for the action.
- `credit_transactions.balance_after`: user's balance immediately after the movement.

3. Secure mutations
- Adds `check_credits` for a server-side balance check before a paid generation starts.
- Adds `deduct_credits` for an atomic, row-locked deduction that rejects insufficient balances.
- Adds `add_credits_from_stripe` for an idempotent server-only Stripe credit top-up.
- All mutation functions validate amounts, derive authorization from the signed-in caller or the service role, and write the transaction in the same database operation.

4. Security changes
- Users can read their own balance and history, but cannot directly insert, update, or delete balances or transactions from the browser.
- Credit mutation functions are callable only by authenticated users or the trusted service role; anonymous callers are rejected.
- A unique Stripe session index prevents a webhook retry from creating a second purchase.

5. New-account behavior
- The existing signup trigger continues to create 200 starter credits.
- It now records the initial 200-credit grant in `credit_transactions` with a balance-after value of 200.
*/

ALTER TABLE public.credit_transactions
  ADD COLUMN IF NOT EXISTS action text,
  ADD COLUMN IF NOT EXISTS credits_used integer,
  ADD COLUMN IF NOT EXISTS balance_after integer;

UPDATE public.credit_transactions
SET action = CASE
  WHEN type = 'purchase' THEN 'purchase'
  WHEN type = 'consumption' THEN 'consumption'
  WHEN type = 'refill' THEN 'welcome_credits'
  WHEN type = 'refund' THEN 'refund'
  ELSE type
END
WHERE action IS NULL;

UPDATE public.credit_transactions
SET credits_used = credits
WHERE credits_used IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS credit_transactions_stripe_session_unique
  ON public.credit_transactions(stripe_session_id)
  WHERE stripe_session_id IS NOT NULL;

ALTER TABLE public.user_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "insert_own_credits" ON public.user_credits;
DROP POLICY IF EXISTS "update_own_credits" ON public.user_credits;
DROP POLICY IF EXISTS "delete_own_credits" ON public.user_credits;
DROP POLICY IF EXISTS "insert_own_transactions" ON public.credit_transactions;
DROP POLICY IF EXISTS "update_own_transactions" ON public.credit_transactions;
DROP POLICY IF EXISTS "delete_own_transactions" ON public.credit_transactions;

REVOKE INSERT, UPDATE, DELETE ON public.user_credits FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.credit_transactions FROM anon, authenticated;
GRANT SELECT ON public.user_credits TO authenticated;
GRANT SELECT ON public.credit_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_credits TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.credit_transactions TO service_role;

CREATE OR REPLACE FUNCTION public.check_credits(p_user_id uuid, p_amount integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_balance integer;
BEGIN
  IF auth.uid() IS DISTINCT FROM p_user_id AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 1000 THEN
    RAISE EXCEPTION 'Invalid credit amount';
  END IF;

  SELECT credits INTO v_balance
  FROM public.user_credits
  WHERE user_id = p_user_id;

  IF v_balance IS NULL THEN
    RAISE EXCEPTION 'Credit account not found';
  END IF;

  RETURN v_balance;
END;
$$;

CREATE OR REPLACE FUNCTION public.deduct_credits(p_user_id uuid, p_amount integer, p_action text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_balance integer;
  v_new_balance integer;
  v_action text;
BEGIN
  IF auth.uid() IS DISTINCT FROM p_user_id AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 1000 THEN
    RAISE EXCEPTION 'Invalid credit amount';
  END IF;
  v_action := NULLIF(trim(p_action), '');
  IF v_action IS NULL OR length(v_action) > 80 THEN
    RAISE EXCEPTION 'Invalid credit action';
  END IF;

  SELECT credits INTO v_balance
  FROM public.user_credits
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF v_balance IS NULL THEN
    RAISE EXCEPTION 'Credit account not found';
  END IF;
  IF v_balance < p_amount THEN
    RAISE EXCEPTION 'INSUFFICIENT_CREDITS' USING ERRCODE = 'P0001';
  END IF;

  v_new_balance := v_balance - p_amount;
  UPDATE public.user_credits
  SET credits = v_new_balance,
      used_this_month = used_this_month + p_amount,
      updated_at = now()
  WHERE user_id = p_user_id;

  INSERT INTO public.credit_transactions (
    user_id, type, credits, credits_used, balance_after, action, description, status
  ) VALUES (
    p_user_id, 'consumption', -p_amount, p_amount, v_new_balance, v_action, v_action, 'completed'
  );

  RETURN v_new_balance;
END;
$$;

CREATE OR REPLACE FUNCTION public.add_credits_from_stripe(
  p_user_id uuid,
  p_amount integer,
  p_stripe_session_id text,
  p_pack text,
  p_amount_cents integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_balance integer;
  v_new_balance integer;
  v_existing_balance integer;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 10000 THEN
    RAISE EXCEPTION 'Invalid credit amount';
  END IF;
  IF p_stripe_session_id IS NULL OR trim(p_stripe_session_id) = '' THEN
    RAISE EXCEPTION 'Invalid Stripe session';
  END IF;

  SELECT balance_after INTO v_existing_balance
  FROM public.credit_transactions
  WHERE stripe_session_id = p_stripe_session_id
    AND type = 'purchase'
    AND status = 'completed'
  LIMIT 1;

  IF v_existing_balance IS NOT NULL THEN
    RETURN v_existing_balance;
  END IF;

  SELECT credits INTO v_balance
  FROM public.user_credits
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF v_balance IS NULL THEN
    RAISE EXCEPTION 'Credit account not found';
  END IF;

  v_new_balance := v_balance + p_amount;
  UPDATE public.user_credits
  SET credits = v_new_balance,
      updated_at = now()
  WHERE user_id = p_user_id;

  UPDATE public.credit_transactions
  SET status = 'completed',
      action = 'purchase',
      credits_used = p_amount,
      balance_after = v_new_balance,
      credits = p_amount,
      amount_cents = p_amount_cents,
      pack = p_pack,
      description = 'Credit purchase — ' || p_amount || ' credits'
  WHERE stripe_session_id = p_stripe_session_id
    AND user_id = p_user_id
    AND type = 'purchase';

  IF NOT FOUND THEN
    INSERT INTO public.credit_transactions (
      user_id, type, credits, credits_used, balance_after, action,
      amount_cents, currency, stripe_session_id, pack, description, status
    ) VALUES (
      p_user_id, 'purchase', p_amount, p_amount, v_new_balance, 'purchase',
      p_amount_cents, 'usd', p_stripe_session_id, p_pack,
      'Credit purchase — ' || p_amount || ' credits', 'completed'
    );
  END IF;

  RETURN v_new_balance;
END;
$$;

REVOKE ALL ON FUNCTION public.check_credits(uuid, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.deduct_credits(uuid, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.add_credits_from_stripe(uuid, integer, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_credits(uuid, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.deduct_credits(uuid, integer, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.add_credits_from_stripe(uuid, integer, text, text, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.create_user_credits_for_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_credits (id, user_id, credits, plan, renewal_date, used_this_month)
  VALUES (NEW.id, NEW.id, 200, 'starter', (date_trunc('month', now()) + interval '1 month')::date, 0)
  ON CONFLICT (user_id) DO NOTHING;

  IF FOUND THEN
    INSERT INTO public.credit_transactions (
      user_id, type, credits, credits_used, balance_after, action, description, status
    ) VALUES (
      NEW.id, 'refill', 200, 200, 200, 'welcome_credits', 'Welcome credits', 'completed'
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_credits ON auth.users;
CREATE TRIGGER on_auth_user_created_credits
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.create_user_credits_for_new_user();