# Roadmap

## Phase 1: Frontend foundation (done)

App shell, design system, `<Board>`, module registry, role permissions, central reminders, activity log. Data saved in the browser (localStorage), so every person sees their own copy. Good for building UI, not for real use.

## Phase 2: Department features (in progress)

Each owner replaces the `<ComingSoon>` tabs in their module with real pages.

- **Executive (Shivani):** Information vault, Meeting prep, Weekly report
- **Reminders (Shivani):** email notifications + escalation (needs Phase 3)
- **Recruitment (Soundarya):** Candidates, Clients, Submissions, Interviews, Offers, Reports, Excel import/export
- **Finance (Kritika):** Cash flow model, Daily update, Payment follow-ups, Invoice generation, low-balance alerts

## Phase 3: Backend (shared, Shivani leads)

Needed for real shared data, login, email and file storage. Recommended: **Supabase** (Postgres database, login, file storage and scheduled functions in one service, with a free tier).

1. Create tables matching each module's types (one table per `createCollection` key).
2. Replace the inside of `src/core/store/createCollection.ts` with Supabase calls. Modules keep the same `add / update / remove / items` API, so no module code changes.
3. Replace `core/auth/users.ts` and the "View as" switcher with real login (Microsoft 365 sign-in fits, since the team uses Outlook).
4. Enforce permissions on the server too (Supabase Row Level Security), not only in the UI. Required for salary data and candidate documents.
5. Daily scheduled job: for each open reminder, if today is an alert date (`dueDate - interval`), send email to the owner; if overdue, email `escalateToId`.
6. Outlook integration (Microsoft Graph API) for Email follow-ups and Finance's "pending email actions": read inbox and sent items, flag threads waiting on a reply.
7. File storage for CVs, offer letters and the executive vault, with restricted access.

## Phase 4: Nice to have

Excel import/export helper in core (Recruitment and Finance both need it), calendar view for reminders, mobile layout, dark mode.
