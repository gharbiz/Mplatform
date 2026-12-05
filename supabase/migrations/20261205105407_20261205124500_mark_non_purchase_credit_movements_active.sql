/*
# Mark non-purchase credit movements as active

1. Purpose
- Keep welcome credits immediately usable for newly created accounts.
- Keep generation consumption rows marked as active in the audit history.

2. Modified trigger and function
- `create_user_credits_for_new_user` now records the initial 200 credits with `activated = true` and `activated_at`.
- `deduct_credits` now records completed consumption movements with `activated = true` and `activated_at`.

3. Security
- No browser write access is added.
- Existing server-side authorization, row locks, and service-role boundaries remain unchanged.
*/

CREATE OR REPLACE FUNCTION public.create_user_credits_for_new_user()
RETURNS trigger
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
      user_id, type, credits, credits_used, balance_after, action,
      description, status, activated, activated_at
    ) VALUES (
      NEW.id, 'refill', 200, 200, 200, 'welcome_credits',
      'Welcome credits', 'completed', true, now()
    );
  END IF;

  RETURN NEW;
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
    user_id, type, credits, credits_used, balance_after, action,
    description, status, activated, activated_at
  ) VALUES (
    p_user_id, 'consumption', -p_amount, p_amount, v_new_balance, v_action,
    v_action, 'completed', true, now()
  );

  RETURN v_new_balance;
END;
$$;

REVOKE ALL ON FUNCTION public.deduct_credits(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.deduct_credits(uuid, integer, text) TO authenticated, service_role;
