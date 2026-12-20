# Legal Module: Contract Lifecycle Management (CLM) Spec

> For the AI coding agent. Read `CLAUDE.md`, `CONTRIBUTING.md`, `docs/ROADMAP.md` and this whole file before writing code.
> Build one phase at a time (section 7). After each phase run `npm run build`, fix every error, summarise what changed, and wait for "continue".

## 0. Where this fits

Ops Hub is React 19 + TypeScript + Vite + Tailwind v4, with zustand stores and a module registry (`src/core/registry.ts`). The Legal module already exists at `src/modules/legal/`, with a basic Contract tracker (`pages/Contracts.tsx`, `data.ts`) and a "Remind" button that writes to central reminders.

Goal: grow that tracker into a full CLM, with a feature set modelled on tools like Juro (templates, requests, approvals, signature tracking, a searchable repository, renewals, notice deadlines and reminders). Use Ops Hub's own design system. Don't copy any third-party product's name, branding or UI.

**We are in Roadmap Phase 2 (frontend only, localStorage).** Build everything that works without a server now. Anything that needs a backend (sending emails, real e-signature, file storage, server-side permissions, scheduled jobs) gets a clean interface or placeholder now, labelled as "Phase 3", with a `<ComingSoon>` or an inline note where the user would see it.

## 1. Hard rules (from CLAUDE.md, restated so nothing is missed)

- Edit only `src/modules/legal/**`. Do **not** touch `src/core/`, `src/components/` or `src/layout/`. If something shared is truly needed, stop and propose it as a separate PR for Shivani.
- Add pages only through the `pages` array in `src/modules/legal/index.tsx`. Don't build page headers or module tabs.
- Every tracker or table is a `<Board>` (with `<BoardToolbar>` for search or create). Use `groups` + `groupOf` for status-grouped views. There is no separate Kanban component, so don't build one.
- Every form is a `<Modal>` with `<Field>` + `<Input>` / `<Select>` / `<Textarea>`.
- Use only shared components from `@/components/ui` and `Can` / `useCan`. No hex colours, no new fonts. Tones mean: green = done/signed/active, orange = in progress/expiring, red = overdue/expired/rejected, blue = waiting/sent, gray = not started/archived, purple = special stage (legal review, approval).
- Store data only with `createCollection<T>('legal.<thing>', seed)`. Every type `extends Entity`. People are user IDs (`u-muskan`). Dates are `yyyy-MM-dd` strings, handled with the helpers in `@/core/utils`.
- All deadlines go into `useReminders` from `@/core/reminders/reminderStore`. Never build a separate reminder store.
- **No new npm dependencies** without asking first. That means no chart library, rich-text editor or PDF library unless approved. Charts are `StatCard`s, simple CSS bars with tone tokens, or lists.
- Keep business logic in pure functions in `src/modules/legal/lib/` so it can move to the backend later unchanged.

## 2. Data model (`src/modules/legal/data.ts`)

**Extend the existing `Contract` type. Don't replace it.** Users already have contracts saved in localStorage, so every new field must be optional or defaulted on read. Keep the existing collection key `legal.contracts` and the existing field names (`party`, `contractType`, `startDate`, `endDate`, `renewalDate`, `documentUrl`).

### Contract (extended)
Existing fields, plus:
- `contractNumber?` auto `LEG-YYYY-NNNN`
- `contractType`: add `'msa' | 'sow' | 'dpa' | 'consultant'` to the existing union
- `status`: replace with the full lifecycle below, mapping old values (`review` → `legal_review`, `signature` → `out_for_signature`, `renewal` → `expiring_soon`)
- `counterpartyId?` (link to Counterparty; keep `party` as the display name for old records)
- `entity?`: `'derisk360_uk' | 'thegen_ai_india' | 'other'`
- `departmentId?`: requesting team (`'executive' | 'recruitment' | 'finance' | 'hr' | 'legal' | 'other'`)
- `value?: number`, `currency?: 'GBP' | 'INR' | 'USD' | 'EUR'`
- `noticePeriodDays?: number`, `autoRenew?: boolean`, `renewalTermMonths?: number`
- `governingLaw?: string`
- `confidential?: boolean` (visible only to owner, `legal.*` roles and admin; UI-only until Phase 3 RLS)
- `parentContractId?` (SOW → MSA, amendment → original, renewal → previous)
- `templateId?`, `body?: string` (generated text from a template), `tags?: string[]`
- `signedDate?`

**Status lifecycle** (export `CONTRACT_STATUS: StatusOption[]` with these tones):
`draft` (gray) → `legal_review` (purple) → `pending_approval` (purple) → `approved` (blue) → `out_for_signature` (blue) → `partially_signed` (orange) → `active` (green) → `expiring_soon` (orange) → `renewed` (green) / `expired` (red) / `terminated` (gray). Plus `rejected` (red) and `archived` (gray).

### New collections
- `legal.counterparties`: `name`, `legalName?`, `kind` (client, vendor, partner, employee, other), `country?`, `registrationNo?`, `contactName?`, `contactEmail?`, `notes?`
- `legal.requests`: a contract request from any team. `title`, `contractType`, `counterpartyName`, `requesterId`, `departmentId`, `neededBy`, `value?`, `currency?`, `details`, `status` (`new` gray, `in_progress` orange, `converted` green, `declined` red), `contractId?`
- `legal.templates`: `name`, `contractType`, `body` (plain text with `{{variable}}` placeholders), `questions` (array of `{ key, label, type: 'text' | 'date' | 'number' | 'select', options?, required }`), `active`, `sampleOnly: boolean`
- `legal.clauses`: `title`, `category` (confidentiality, liability, termination, payment, IP, data protection, governing law), `body`, `isFallback`, `notes?`
- `legal.approvalPolicies`: `name`, `conditions` (`{ contractTypes?: string[]; minValue?: number; currency?: string; confidential?: boolean }`), `approverIds: string[]` (in order)
- `legal.approvals`: `contractId`, `approverId`, `step`, `status` (`pending` blue, `approved` green, `rejected` red), `comment?`, `decidedAt?`
- `legal.signatories`: `contractId`, `name`, `email`, `internal: boolean`, `order`, `status` (`pending` gray, `sent` blue, `viewed` orange, `signed` green, `declined` red), `signedDate?`
- `legal.comments`: `contractId`, `authorId`, `body`, `mentions: string[]`, `internalOnly`, `resolved`
- `legal.obligations`: `contractId`, `description`, `ownerId`, `dueDate`, `recurrence` (none, monthly, quarterly, yearly), `status` (open, done)
- `legal.versions`: `contractId`, `versionNo`, `body?`, `documentUrl?`, `changeSummary`, `authorId`

Files: there is no file storage until Phase 3, so **don't put files in localStorage**. Contracts and versions use `documentUrl` (a SharePoint / OneDrive / Drive link). Show it as an "Open document" button.

Seed about 15 contracts across all statuses, entities, currencies and types (including an MSA with two SOWs, an auto-renewing vendor contract whose notice deadline is 10 days away, an expired NDA and a confidential employment contract), 5 counterparties, 3 requests, 5 templates (Mutual NDA, One-way NDA, MSA, SOW, Consultant Agreement, each marked `sampleOnly: true` with body text that starts "SAMPLE TEXT: have Legal review before use"), 10 clauses and 2 approval policies. Owners: mostly `u-muskan`, some `u-shivani`, `u-kritika`, `u-soundarya`.

## 3. Pure logic (`src/modules/legal/lib/`)

- `dates.ts`: `noticeDeadline(c)` = `endDate - noticePeriodDays` (undefined if either is missing), `daysToExpiry(c)`, `daysToNotice(c)`, `rollForward(endDate, months)`. Handle month ends and leap years with date-fns.
- `lifecycle.ts`: `ALLOWED_TRANSITIONS`, `canTransition(from, to, role)`, `nextActions(contract, role)`, and `autoStatus(contract, today)`. `autoStatus` returns `active` once signed and the start date has passed, `expiring_soon` within 90 days of `endDate`, and `expired` after `endDate` (unless `autoRenew`, in which case it rolls the end date forward and logs it). Run `autoStatus` once when the Legal module mounts, updating only what changed. This stands in for the Phase 3 daily job.
- `approvals.ts`: `matchPolicy(contract, policies)` and `buildApprovalSteps(...)`. If no policy matches, approval is skipped.
- `templates.ts`: `fillTemplate(body, answers)` replaces `{{key}}`. Unfilled keys stay visible as `[[key]]`.
- `reminders.ts`: see section 5.
- `numbering.ts`: next `LEG-YYYY-NNNN`.

The repo has no test runner. At the end of Phase 1, ask whether to add `vitest` (dev dependency only). If approved, add tests for `dates`, `lifecycle`, `approvals`, `templates` and `reminders`, including edge cases: 31 Jan + 1 month, a leap day, a notice period longer than the remaining term, and a missing end date.

## 4. Pages (`index.tsx` `pages` array)

| path | label | permission | what it is |
|---|---|---|---|
| `''` | Overview | `legal.view` | Dashboard |
| `contracts` | Contracts | `legal.view` | Repository (the existing tracker, upgraded) |
| `contracts/:id` | (hidden) | `legal.view` | Contract workspace |
| `requests` | Requests | `legal.request` | Request a contract and track it |
| `approvals` | My approvals | `legal.view` | Approvals waiting on me |
| `renewals` | Renewals & deadlines | `legal.view` | Upcoming expiries, notice deadlines and obligations |
| `templates` | Templates & clauses | `legal.admin` | Template and clause library |
| `counterparties` | Counterparties | `legal.view` | Counterparty directory |
| `reports` | Reports | `legal.view` | Reports + CSV export |
| `policies` | Policies | `legal.view` | Keep the existing `<ComingSoon>` |

Permissions in `index.tsx`:
```ts
permissions: {
  legal: ['legal.*'],
  management: ['legal.view', 'legal.request', 'legal.approve'],
  ops: ['legal.view', 'legal.request'],
  finance: ['legal.request', 'legal.approve'],
  recruitment_manager: ['legal.request'],
  hr_admin: ['legal.request'],
}
```
Non-legal requesters see only contracts they own or requested. Use `useCan('legal.*')`-style checks via `useCan('legal.admin')` / `useCan('legal.edit')` inside pages. Hide confidential contracts unless the user is the owner, has `legal.edit`, or is admin.

Add a `HomeWidget` that shows the counts of contracts expiring in 30 days and notice deadlines in 30 days.

### 4.1 Overview
- `StatCard` row: Active, Awaiting my action, Out for signature, Expiring ≤ 30 / ≤ 90 days, Notice deadlines ≤ 30 days, Active value per currency (`formatMoney`).
- **Needs attention** `<Board>`: rows where the current user is the pending approver, the owner of something expiring or past its notice date, or the owner of an unresolved comment that mentions them. Sort by urgency.
- Next-12-months strip: a simple month-by-month list or CSS bars of expiries and notice deadlines (no chart library).
- Buttons: New from template, Add existing contract, Request a contract.

### 4.2 Contracts (repository)
- Upgrade the existing `Contracts.tsx` `<Board>`. Columns: number, counterparty, type, status (editable only to allowed next statuses via `canTransition`), owner, entity, value (currency), start, end, notice deadline, days left, auto-renew, reminder state.
- A `Select` for view: All, My contracts, Expiring soon, Awaiting signature, NDAs, MSAs & SOWs, Confidential (legal only). A second `Select` to group by status / type / entity / owner (via `groups`).
- `searchRows` across number, title, party, tags and body.
- Clicking a row opens `/legal/contracts/:id`. The "New contract" modal stays for quick manual entry.
- Export CSV of the current view (build the CSV in `lib/csv.ts` and download with a Blob).

### 4.3 Contract workspace (`contracts/:id`)
Use `useParams`. Two-column layout of `Card`s (don't build tabs):
- **Left (wide):** title, status pill, the next-action `Button`s from `nextActions` (Send to review, Submit for approval, Send for signature, Mark signed, Renew, Terminate, Archive), "Open document" button, the generated body in a read-only `<pre>`-style block (or an editable `Textarea` while in `draft`), and Versions (list, "Save as new version" with a change summary, and a basic line diff between two versions written in `lib/diff.ts`).
- **Right:** Details (all metadata, edit via Modal), Approvals (steps, approve/reject with comment, shown only to the current approver), Signatories (add/edit, order, status updated manually for now, with a note "Automatic e-signature arrives in Phase 3"), Reminders (all central reminders linked to this contract, with state from `reminderState`), Obligations, Comments (threaded list, @mention picker from `USERS`, internal-only toggle, resolve), Linked contracts (parent, children, renewals), Activity (from `useActivity`, filtered to this contract's id and its child records).

### 4.4 Requests
`<Board>` of requests. Requesters see their own; legal sees all. The modal form asks for type, counterparty, needed-by date, value, and details. Creating a request also adds a central reminder for the request owner (Legal: `u-muskan`) on `neededBy` with category `legal`. Legal can **Convert to contract**, which opens the template picker prefilled from the request, then links `contractId` and marks the request `converted`.

### 4.5 Create from template
A modal flow: pick a template → answer its `questions` (rendered as `Field`s) → preview `fillTemplate` output → create the contract as `draft` with `body`, `templateId` and version 1. Offer "Insert clause" to add a clause from the library into the body while in draft.

### 4.6 Approvals
On "Submit for approval", run `matchPolicy`. Create `legal.approvals` steps in order and set the status to `pending_approval`. Each step adds a central reminder for that approver (due in 2 days, intervals `[1]`, category `legal`, escalate to `u-muskan`). Approve moves to the next step, and the last approval sets the contract to `approved`. Any rejection sets it to `rejected`, after which the owner can return it to `draft`. The My approvals page is a `<Board>` of my pending steps.

### 4.7 Renewals & deadlines
A `<Board>` grouped into: Notice deadline passed (red), Notice due ≤ 30 days (orange), Expiring ≤ 90 days (orange), Auto-renewing (purple), and Obligations due (blue). The row action **Renew** creates a linked contract with dates rolled forward by `renewalTermMonths` (default 12), copies the metadata and latest body, marks the old one `renewed`, and moves the reminders across.

### 4.8 Templates & clauses (`legal.admin`)
Two `<Board>`s. Modals to create or edit a template (name, type, body `Textarea`, a question builder with add/remove rows) and a clause. Show a red `Badge` "Sample, needs legal review" on `sampleOnly` templates.

### 4.9 Counterparties
`<Board>` + modal. Each row shows its contract count. When a contract is created with a new `party` name, offer to create the counterparty.

### 4.10 Reports
`Card`s with `<Board>`s and CSV export: expiries in a date range, contracts by status / type / entity (counts as CSS bars), average days from `createdAt` to `signedDate` by type, and active value by counterparty and currency.

## 5. Reminders (the key requirement)

All in `lib/reminders.ts`, using only the public `useReminders` API (`items`, `add`, `update`, `remove`).

Each contract can own up to three central reminders, identified by `link`:
- **Expiry**: `link: /legal/contracts/<id>#expiry`, `dueDate: endDate`, category `contracts`, intervals `[90, 60, 30, 7, 1]`, owner = contract owner, `escalateToId: 'u-muskan'` (or `'u-coo'` if Muskan is the owner), priority `high`.
- **Notice deadline** (only if `noticePeriodDays` is set): `link: ...#notice`, `dueDate: noticeDeadline(c)`, category `legal`, intervals `[30, 14, 7, 2]`, priority `critical` when `autoRenew`, with the title "Notice deadline: <title>: auto-renews unless notice is given".
- **Renewal decision** (if `renewalDate` is set and differs from the notice deadline): `link: ...#renewal`, category `contracts`, default intervals from `categoryById('contracts')`.

Also: one reminder per obligation (`#obligation-<id>`, category `legal`, `[7, 1]`), one per pending approval step (`#approval-<stepId>`), and one per request (`/legal/requests#<id>`).

`syncContractReminders(contract)`:
- Create any missing reminders, update `dueDate` / `title` / `ownerId` on ones that exist, and remove ones that no longer apply. It must be **idempotent**: calling it twice changes nothing.
- When a contract becomes `terminated`, `archived`, `expired` or `renewed`, mark its open reminders `done`.
- Call it after every create or update of a contract or obligation, and once for all contracts in the mount pass (section 3) so older contracts get reminders too.
- Replace the existing manual "Remind" button with a reminder-state indicator. Keep a manual "Add custom reminder" button that opens a Modal (date, intervals, owner, note) and creates a central reminder with `link: ...#custom-<uid>`.

Emails, escalation emails and a weekly digest to Legal are **Phase 3** (server job). Add a short comment in `lib/reminders.ts` pointing to `docs/ROADMAP.md` step 5. Don't build any email code now.

## 6. Phase 3 hooks (interfaces only, no implementation)

In `lib/providers.ts`, export TypeScript interfaces plus a local no-op/manual implementation for:
- `SignatureProvider` (`send`, `status`, `void`): later DocuSign for UK contracts and Leegality/Aadhaar eSign + e-stamping for Indian ones. Add a comment that typed or drawn signatures are simple electronic signatures and that legal sufficiency must be checked per jurisdiction.
- `DocumentStore` (`upload`, `getUrl`): later Supabase Storage. Today it just stores a URL.
- `MetadataExtractor` (`extract(text)`): later an LLM or OCR service. Today, a regex helper that suggests dates, notice periods and governing law from pasted text, used by an "Add existing contract → paste text" option.

## 7. Build phases

1. **Data + migration.** Extend the types, add the new collections, seed data, `lib/dates`, `lib/lifecycle`, `lib/numbering`, map old statuses, update `index.tsx` pages (stubs with `<ComingSoon>` where not built yet), permissions and `HomeWidget`. Ask about vitest.
2. **Repository + workspace.** Upgraded Contracts board, views, grouping, CSV, the contract workspace with Details, Linked, Activity, Versions and the document link. Counterparties page.
3. **Reminders.** `lib/reminders.ts`, the sync on every change, the mount pass, the reminder panel in the workspace, custom reminders, the Renewals & deadlines page, obligations, and the Overview dashboard.
4. **Templates + requests.** Template and clause library, create-from-template flow, Requests page, convert request to contract.
5. **Approvals + signatories.** Policies, approval steps and their reminders, My approvals page, the signatories panel (manual status), the `SignatureProvider` interface.
6. **Comments, renewals, reports.** Comments with @mentions, the Renew flow, the Reports page, the `providers.ts` interfaces, and the paste-text metadata extractor.
7. **Polish.** Empty states (`EmptyState`), permission checks per role using the "View as" switcher, a `src/modules/legal/README.md` (like `finance/README.md`) with a feature checklist and the list of Phase 3 items, and a final `npm run build`.

Reminders come right after the repository on purpose: tracking expiries and notice deadlines on existing contracts is the most urgent need.
