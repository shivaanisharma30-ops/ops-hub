# Legal module

The Legal module provides a local-first contract lifecycle workspace. Its pages and data are available through the Ops Hub module registry and use the shared design system, central reminders, activity log, role permissions, and the existing `legal.*` collections.

## Feature checklist

- [x] Contract repository with lifecycle status, filters, grouping, CSV export, document links and PDF upload.
- [x] Contract workspace with metadata, versions, linked agreements, activity and document access.
- [x] Date-based contract status, renewal and notice deadline calculations.
- [x] Central reminders for contract deadlines, obligations, requests and approval steps.
- [x] Templates, clauses, contract requests and request-to-contract conversion.
- [x] Ordered approval policies, assigned decisions and manual signatory tracking.
- [x] Threaded comments, mentions, renewal creation, reports and CSV exports.
- [x] Confidential-contract and requester visibility checks that respond to the top-bar **View as** user.
- [x] Empty states for repository, workflow, library, deadline and workspace lists.

## Phase 3 follow-ups

These features need a backend or external service. The current UI is a localStorage-backed prototype; browser data is not shared between users, and UI permissions are not server-side security.

- [ ] Shared persistent storage and real sign-in; replace the demo **View as** switcher.
- [ ] Enforce authorization and confidentiality with server-side policies (for example, Supabase Row Level Security).
- [ ] Scheduled reminder delivery, email notifications, escalation emails and a weekly Legal digest.
- [ ] External document storage with controlled access instead of browser-local PDF storage and URL references.
- [ ] Production e-signature integrations (DocuSign for UK; Leegality/Aadhaar eSign and e-stamping for India), including jurisdiction-specific legal review.
- [ ] Outlook / Microsoft Graph integration for email follow-ups where needed.

The provider interfaces and current manual/local adapters are in `lib/providers.ts`. Do not treat those adapters as production integrations or as proof of legal sufficiency.

## Internal employee e-signature setup

The internal-only DocuSign integration is implemented as a server-backed Supabase Edge Function foundation.

- Live signing is disabled until Supabase Auth, project environment variables and DocuSign secrets are configured.
- The frontend uses registered `USERS` employee identities and never accepts external signatories or provider credentials.
- Signatory status can only be updated by verified webhook events or server reconciliation.
- SQL and RLS migration: `supabase/migrations/202612220001_legal_internal_signatures.sql`
- Edge Functions: `supabase/functions/create-signature-request`, `supabase/functions/get-signing-link`, `supabase/functions/signature-provider-webhook`, and `supabase/functions/void-signature-request`.

Required public frontend environment variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Required Supabase Edge Function secrets:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `DOCUSIGN_INTEGRATION_KEY`
- `DOCUSIGN_USER_ID`
- `DOCUSIGN_ACCOUNT_ID`
- `DOCUSIGN_RSA_PRIVATE_KEY`
- `DOCUSIGN_AUTH_SERVER`
- `DOCUSIGN_API_BASE`
- `DOCUSIGN_WEBHOOK_SECRET`
- `OPS_HUB_APP_URL`

Completed document and evidence downloads must be verified through the webhook completion path. No frontend click or polling state is authoritative proof of signing.
