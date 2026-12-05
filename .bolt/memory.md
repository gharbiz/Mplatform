# Project memory

## Product intent & audience

- French-language app generating marketing/business strategy documents with structured sections: description, needs, problems, ideal client profile, channels, tactics, prospecting kit, calendar.
- Users generate a strategy, view results, save it; saved strategies accessible on a dedicated page.
- Pricing page includes a "Coût par élément" section with fixed credit costs per service.
- Credit-based model now backed by real Stripe payments with manual activation flow (Stripe products already created).

## Brand personality & voice

- UI and user communication in French.
- Credit/pricing messaging includes proactive prompts to recharge when balance is low or zero.

## Visual design & UX direction

- Dashboard shows credit tracking: balance, pending purchases awaiting activation, and consumption history (e.g. 200 → −80 ICP → −50 Marketing → −50 Content → −20 SMM → 0).
- Zero-balance state shows a message prompting a new purchase; the button opens Stripe checkout directly for the 200-credit pack.
- Saved strategy page: download button top-right; result page (pre-save) has its own export button.

## Decisions, constraints & rationale

- Pricing "Coût par élément" fixed costs: ICP −80, Marketing Strategy −50, Content Creation −50, SMM Strategy −20.
- Saved strategy export is Markdown (.md); result page export remains PDF pending confirmation.
- Payment flow (Stripe + Supabase):
  - Transaction is no longer inserted at checkout time; created only in the confirmed-payment webhook (idempotent — duplicates prevented even with partial index used by history).
  - Purchases land in `credit_transactions` with status `pending` and a manual `activated` toggle.
  - Admin flips `activated` to true in Supabase → balance is credited automatically and status becomes `completed`.
  - Signup bonus (200 free credits) and usage entries are marked as already activated so the toggle never blocks them.
- Stack: Vite + React (JSX), Tailwind CSS, Lucide React icons; no extra UI/icon packages. Stripe function deployed, build green.

## Open questions & assumptions

- Should the result page (post-generation, pre-save) also switch export from PDF to Markdown?
- Assumption: Markdown export is generated client-side from strategy data.
- Assumption: pricing-page credit costs are hardcoded; unclear if they should come from backend/config.
- Unknown: whether activation should stay manual long-term or move to automatic webhook-based crediting.