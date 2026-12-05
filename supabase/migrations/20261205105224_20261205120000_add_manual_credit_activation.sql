/*
# Add manual activation for Stripe credit purchases

1. Purpose
- Stripe payments are recorded first as pending credit purchases.
- Credits become available only after a trusted operator manually activates the transaction.
- Existing completed transactions remain active and usable.

2. New columns on `credit_transactions`
- `activated` (boolean): the manual activation switch; pending Stripe purchases start false.
- `activated_at` (timestamptz): when the purchase was activated and credited.

3. Stripe purchase behavior
- `add_credits_from_stripe` remains idempotent but now records a pending purchase.
- It no longer increases `user_credits` during webhook processing.
- Duplicate Stripe webhook deliveries remain safe through the existing unique session index.

4. Manual activation behavior
- Updating `credit_transactions.activated` from false to true for a pending purchase atomically locks the user's credit account, adds the purchased credits, records the new balance, marks the transaction completed, and timestamps activation.
- Activated purchases cannot be deactivated through this workflow.
- The trigger runs with server-side privileges and is not callable as a public RPC.

5. Security
- Browser users retain read-only access to balances and transactions.
- Credit balances and transaction activation remain outside client-writable privileges.
- The activation trigger validates the transaction type and pending state before adding credits.
*/

ALTER TABLE public.credit_transactions
  ADD COLUMN IF NOT EXISTS activated boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS activated_at timestamptz;

UPDATE public.credit_transactions
SET activated = true,
    activated_at = COALESCE(activated_at, created_at, now())
WHERE status <> 'pending'
  AND activated = false;

CREATE INDEX IF NOT EXISTS credit_transactions_pending_activation_idx
  ON public.credit_transactions(user_id, created_at DESC)
  WHERE type = 'purchase' AND status = 'pending' AND activated = false;

CREATE OR REPLACE FUNCTION public.activate_credit_transaction()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_balance integer;
  v_new_balance integer;
BEGIN
  IF OLD.activated = true AND NEW.activated = false THEN
    RAISE EXCEPTION 'Activated credit purchases cannot be deactivated';
  END IF;

  IF OLD.activated = false
     AND NEW.activated = true
     AND NEW.type = 'purchase'
     AND OLD.status = 'pending' THEN
    IF NEW.credits IS NULL OR NEW.credits <= 0 THEN
      RAISE EXCEPTION 'Invalid pending credit amount';
    END IF;

    SELECT credits
    INTO v_balance
    FROM public.user_credits
    WHERE user_id = NEW.user_id
    FOR UPDATE;

    IF v_balance IS NULL THEN
      RAISE EXCEPTION 'Credit account not found';
    END IF;

    v_new_balance := v_balance + NEW.credits;

    UPDATE public.user_credits
    SET credits = v_new_balance,
        updated_at = now()
    WHERE user_id = NEW.user_id;

    NEW.status := 'completed';
    NEW.activated_at := COALESCE(NEW.activated_at, now());
    NEW.credits_used := NEW.credits;
    NEW.balance_after := v_new_balance;
    NEW.action := 'purchase';
    NEW.description := COALESCE(NEW.description, 'Credit purchase — ' || NEW.credits || ' credits');
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_credit_transaction_activation ON public.credit_transactions;
CREATE TRIGGER on_credit_transaction_activation
  BEFORE UPDATE OF activated ON public.credit_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.activate_credit_transaction();

REVOKE EXECUTE ON FUNCTION public.activate_credit_transaction() FROM PUBLIC, anon, authenticated;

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
  ON CONFLICT (stripe_session_id) DO NOTHING;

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
