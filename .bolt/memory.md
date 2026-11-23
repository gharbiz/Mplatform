# Project memory

## Product intent & audience

- App generates marketing/business strategy documents with structured sections: description, needs, problems, ideal client profile, channels, tactics, prospecting kit, and calendar.
- Users can generate a strategy, view results, then save it. Saved strategies are accessible on a dedicated page.

## Brand personality & voice

- Communication with user is in French.

## Visual design & UX direction

- Saved strategy page has a download button positioned top-right.
- Result page (post-generation, pre-save) has its own export button (currently still PDF).

## Decisions, constraints & rationale

- Saved strategy page: export changed from PDF to Markdown (.md) to capture all strategy information in a single editable file.
- Markdown export includes all sections listed above.
- Result page export remains PDF for now — pending user confirmation on whether to also convert it.
- Stack: Vite + React (JSX), Tailwind CSS, Lucide React icons. No extra UI/icon packages.

## Open questions & assumptions

- Should the result page (right after generation, before saving) also switch its export from PDF to Markdown?
- Assumption: Markdown export is generated client-side from strategy data structure.