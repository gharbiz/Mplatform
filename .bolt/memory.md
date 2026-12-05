# Project memory

## Product intent & audience

- App generates marketing/business strategy documents with structured sections: description, needs, problems, ideal client profile, channels, tactics, prospecting kit, and calendar.
- Users can generate a strategy, view results, then save it. Saved strategies are accessible on a dedicated page.
- App includes a pricing page with a "Coût par élément" section showing credit costs per service.

## Brand personality & voice

- UI and user communication are in French.
- Credit-based pricing model.

## Visual design & UX direction

- Saved strategy page has a download button positioned top-right.
- Result page (post-generation, pre-save) has its own export button (currently still PDF).

## Decisions, constraints & rationale

- Pricing page "Coût par élément" now shows fixed credit costs: Ideal Customer Profile −80, Marketing Strategy −50, Content Creation −50, SMM Strategy −20. Previous items (post, bannière, etc.) were removed.
- Saved strategy page: export changed from PDF to Markdown (.md) to capture all strategy information in a single editable file.
- Result page export remains PDF for now — pending user confirmation on whether to also convert it.
- Stack: Vite + React (JSX), Tailwind CSS, Lucide React icons. No extra UI/icon packages.

## Open questions & assumptions

- Should the result page (right after generation, before saving) also switch its export from PDF to Markdown?
- Assumption: Markdown export is generated client-side from strategy data structure.
- Assumption: credit costs on the pricing page are hardcoded; unclear if they should be driven by backend/config values.