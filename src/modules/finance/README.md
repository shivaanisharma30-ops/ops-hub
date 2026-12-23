# Finance module · Owner: Kritika

Start here:

Finance supports GBP and INR. Previously saved USD records are retained but
excluded from Finance views and totals.

1. `data.ts` has the invoice collection, saved client address book, company invoice profile, daily receipt/payment ledger, and planned-payment collections.
2. `pages/Invoices.tsx` is a working Board with invoice view/edit/delete/download actions; only drafts can be edited or deleted, and sent/overdue invoices can be voided without removing their record or number. Voided invoices are excluded from outstanding totals and active reminders.
3. `invoiceService.ts` enforces draft edit/delete and sent/overdue void rules for invoice mutations and syncs reminder state.
4. `pages/GenerateInvoice.tsx` powers **New invoice** and **Invoice settings** from the Invoices tab. The invoice view creates numbered drafts in GBP or INR with currency-based tax defaults (GBP: 20% VAT, INR: 18% GST); settings manages company details and saved clients.
5. `pages/PaymentFollowUps.tsx` lists unpaid issued invoices, putting overdue invoices first, and automatically schedules one linked payment reminder 6 days before each sent invoice's due date. Per-invoice contact dates, notes, promised payment dates, and next follow-up dates are stored separately in `finance.invoice-follow-ups`, not on invoice records.
6. `pages/CashFlow.tsx` records daily receipts and payments, includes paid invoices as receipts and planned payments marked Paid as outflows, calculates a sample bank cash position, and shows a separate 30-day estimate from sent invoices and upcoming planned payments.
7. `pages/Payments.tsx` tracks planned one-off and monthly expenses, schedules six-day reminders, and adds each paid occurrence to Cash flow once.
8. `pages/DailyUpdate.tsx` saves dated finance reports with a headline, ledger-based cash position, invoice and overdue lists, payment follow-up notes, an automatic seven-day unpaid planned-payment list with currency totals, risks, and owned actions. Actions have Open/Done status; unfinished actions carry forward by reference and are marked overdue after their due date.
9. `pages/MonthlyCashFlow.tsx` compares receipts and payments by month for the last 12 months, with a currency selector, paid invoices included as receipts, and paid payment occurrences from the Payments tab included as payments.

## To build (from the Ops requirements doc)

- [x] Cash flow tracker with daily receipts/payments, paid invoice receipts, and a sample bank cash position (not a live bank feed)
- [x] Planned one-off and monthly payments with reminders and automatically recorded paid occurrences
- [x] Daily finance notes/summary
- [ ] Low bank-balance alert (threshold is hard-coded in `FinanceOverview.tsx`; make it a setting) + reminders for large upcoming payments
- [x] Monitor invoice due dates (example; add create/edit form)
- [x] Customer payment follow-ups linked to invoice due dates
- [x] Generate draft invoices from the template with sequential invoice numbers
- [ ] Pending email actions from inbox/sent (needs the backend, see `docs/ROADMAP.md`)

Use `formatMoney(amount, 'GBP' | 'INR')` for all money and the `currency` column type on Boards.
