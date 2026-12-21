# Finance module · Owner: Kritika

Start here:

1. `data.ts` has the invoice collection, saved client address book, company invoice profile, and daily receipt/payment ledger.
2. `pages/Invoices.tsx` is a working Board with invoice view/edit/delete/download actions; marking an invoice paid records its payment date. Invoice totals include saved tax details.
3. `pages/GenerateInvoice.tsx` creates numbered draft invoices with currency-based tax defaults (GBP: 20% VAT, INR: 18% GST, USD: no tax) and snapshots saved company/client addresses and bank details.
4. `pages/PaymentFollowUps.tsx` lists sent invoices only and automatically schedules one linked payment reminder 6 days before each due date; invoice edits keep reminder dates in sync.
5. `pages/CashFlow.tsx` records daily receipts and payments, reflects paid invoices automatically, and calculates a clearly labeled sample bank cash position.
6. `pages/DailyUpdate.tsx` saves dated finance reports with a headline, ledger-based cash position, invoice and overdue lists, payment follow-up notes, upcoming payments, risks, and owned actions.

## To build (from the Ops requirements doc)

- [x] Cash flow tracker with daily receipts/payments, paid invoice receipts, and a sample bank cash position (not a live bank feed)
- [x] Daily finance notes/summary
- [ ] Low bank-balance alert (threshold is hard-coded in `FinanceOverview.tsx`; make it a setting) + reminders for large upcoming payments
- [x] Monitor invoice due dates (example; add create/edit form)
- [x] Customer payment follow-ups linked to invoice due dates
- [x] Generate draft invoices from the template with sequential invoice numbers
- [ ] Pending email actions from inbox/sent (needs the backend, see `docs/ROADMAP.md`)

Use `formatMoney(amount, 'GBP' | 'INR')` for all money and the `currency` column type on Boards.
