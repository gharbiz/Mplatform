# Project memory

## Product intent & audience

- French-language app generating marketing/business strategy documents with structured sections: description, needs, problems, ideal client profile, channels, tactics, prospecting kit, calendar.
- Users generate a strategy, view results, save it; saved strategies accessible on a dedicated page.
- Pricing page includes a "Coût par élément" section with fixed credit costs per service.
- Credit-based model backed by real Stripe payments with manual activation flow.

## Brand personality & voice

- UI and user communication in French.
- Credit/pricing messaging includes proactive prompts to recharge when balance is low or zero.

## Visual design & UX direction

- Dashboard shows credit tracking: balance, pending purchases awaiting activation, and consumption history (e.g. 200 → −80 ICP → −50 Marketing → −50 Content → −20 SMM → 0).
- Purchase funnel: dashboard "Mettre à niveau" CTA → pricing page → "Acheter des crédits" → `/dashboard/balance`, where the user picks a pack and proceeds to Stripe checkout.

## Decisions, constraints & rationale

- Credit pack ↔ Stripe product mapping (one-time, EUR), matched in `stripe-checkout` by price amount → product name (accents/underscores normalized), billing real Stripe price IDs:
  - Populaire — 80 € → 200 crédits (Starter)
  - Meilleur_rapport — 175 € → 500 crédits (Pro)
  - Économisez_le_plus — 300 € → 1000 crédits (Enterprise)
- "Coût par élément" fixed costs: ICP −80, Marketing −50, Content −50, SMM −20.
- Payment flow (Stripe + Supabase):
  - Transaction created only in the `checkout.session.completed` webhook, idempotent per session ID; status `pending` with manual `activated` toggle in Supabase.
  - Admin flips `activated` → trigger credits balance atomically, status becomes `completed`.
  - Signup bonus (200 free credits) and usage entries pre-marked activated so the toggle never blocks them.
- Webhook: Stripe Dashboard endpoint for `checkout.session.completed` points at the deployed `stripe-webhook` function URL with signing secret matching `STRIPE_WEBHOOK_SECRET`. Stripe integration is live and must not be removed.
- Verified: `stripe-checkout` and `stripe-webhook` deployed/active, secrets present, typecheck + production build pass.
- Pricing "Acheter des crédits" CTA now routes to `/dashboard/balance` (previously pointed to signup); build + types validated after change.
- Saved strategy export is Markdown (.md); result page export remains PDF pending confirmation.
- Stack: Vite + React (JSX), Tailwind CSS, Lucide React icons; no extra UI/icon packages.

## Open questions & assumptions

- Should the result page (post-generation, pre-save) also switch export from PDF to Markdown?
- Assumption: Markdown export is generated client-side from strategy data.
- Assumption: pricing-page credit costs are hardcoded; unclear if they should come from backend/config.
- Unknown: whether activation should stay manual long-term or move to automatic webhook-based crediting.