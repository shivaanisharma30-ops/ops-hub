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
