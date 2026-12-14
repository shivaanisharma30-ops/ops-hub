# Finance module · Owner: Kritika

Start here:

1. `data.ts` has the `Invoice` type and collection. Add cash-flow entries, bank balances, daily updates the same way.
2. `pages/Invoices.tsx` is a working Board, and its "Remind" button shows how to push a due date into the central Reminders.
3. In `index.tsx`, swap each `todo(...)` for your real page component.

## To build (from the Ops requirements doc)

- [ ] Cash flow update model
- [ ] Daily finance update model
- [ ] Low bank-balance alert (threshold is hard-coded in `FinanceOverview.tsx`; make it a setting) + reminders for large upcoming payments
- [x] Monitor invoice due dates (example; add create/edit form)
- [ ] Customer payment follow-ups
- [ ] Automatic invoice generation
- [ ] Pending email actions from inbox/sent (needs the backend, see `docs/ROADMAP.md`)

Use `formatMoney(amount, 'GBP' | 'INR')` for all money and the `currency` column type on Boards.
