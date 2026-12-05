/*
# Fix idempotent pending Stripe purchase recording

1. Purpose
- Keep the Stripe webhook safe when the same confirmed payment notification is delivered more than once.
- Match the insert conflict target to the existing partial unique index on `credit_transactions.stripe_session_id`.

2. Modified function
- Replaces `add_credits_from_stripe` without changing its business behavior.
- The function records one pending purchase and leaves the user's usable balance unchanged until manual activation.
- Duplicate session IDs are ignored safely.

3. Security
- The function remains `SECURITY DEFINER` with a fixed `search_path`.
- Only `service_role` may execute it.
- Browser users still cannot write balances or credit transactions directly.
*/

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
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid user';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 10000 THEN
    RAISE EXCEPTION 'Invalid credit amount';
  END IF;
  IF p_stripe_session_id IS NULL OR trim(p_stripe_session_id) = '' THEN
    RAISE EXCEPTION 'Invalid Stripe session';
  END IF;

  INSERT INTO public.credit_transactions (
    user_id, type, credits, credits_used, balance_after, action,
    amount_cents, currency, stripe_session_id, pack, description,
    status, activated, activated_at
  ) VALUES (
    p_user_id, 'purchase', p_amount, NULL, NULL, 'purchase',
    p_amount_cents, 'usd', p_stripe_session_id, p_pack,
    'Credit purchase pending manual activation',
    'pending', false, NULL
  )
  ON CONFLICT (stripe_session_id) WHERE stripe_session_id IS NOT NULL DO NOTHING;

  SELECT credits
  INTO v_balance
  FROM public.user_credits
  WHERE user_id = p_user_id;

  IF v_balance IS NULL THEN
    RAISE EXCEPTION 'Credit account not found';
  END IF;

  RETURN v_balance;
END;
$$;

REVOKE ALL ON FUNCTION public.add_credits_from_stripe(uuid, integer, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_credits_from_stripe(uuid, integer, text, text, integer) TO service_role;
