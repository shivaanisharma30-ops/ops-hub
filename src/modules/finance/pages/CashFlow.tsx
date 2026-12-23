import { useState, type FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Landmark,
  Plus,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Board,
  BoardToolbar,
  Button,
  Card,
  Field,
  Input,
  Modal,
  Select,
  StatCard,
  searchRows,
} from "@/components/ui";
import { useCurrentUser } from "@/core/auth/authStore";
import { daysFromToday, formatDate, formatMoney, todayStr } from "@/core/utils";
import {
  FINANCE_CURRENCIES,
  SAMPLE_BANK_OPENING_BALANCE_GBP,
  isFinanceCurrency,
  invoiceTotalAmount,
  useFinanceCompanyProfile,
  useFinanceDailyEntries,
  useFinancePaymentOccurrences,
  useFinancePaymentPlans,
  useInvoices,
  type FinanceDailyEntry,
  type Invoice,
} from "@/modules/finance/data";
import { getScheduledFinancePayments } from "@/modules/finance/paymentService";

type DailyLedgerRow = {
  id: string;
  date: string;
  type: FinanceDailyEntry["type"];
  description: string;
  amount: number;
  currency: Invoice["currency"];
  source: "Manual" | "Paid invoice" | "Planned payment";
  bankProfileId: string;
  invoiceNumber?: string;
};

type DailyEntryDraft = Pick<
  FinanceDailyEntry,
  "date" | "type" | "description" | "currency"
> & { amount: string };

type ForecastRow = {
  id: string;
  dueDate: string;
  type: "Invoice" | "Upcoming payment";
  description: string;
  amount: number;
  currency: Invoice["currency"];
};

const currencyOptions = FINANCE_CURRENCIES.map((currency) => ({
  value: currency,
  label: currency,
}));

const emptyDraft = (date: string): DailyEntryDraft => ({
  date,
  type: "receipt" as const,
  description: "",
  amount: "",
  currency: "GBP",
});

const totalByCurrency = (
  rows: DailyLedgerRow[],
  type: DailyLedgerRow["type"],
) => {
  const totals: Record<Invoice["currency"], number> = {
    GBP: 0,
    INR: 0,
  };
  for (const row of rows) {
    if (row.type === type) totals[row.currency] += row.amount;
  }
  const formatted = FINANCE_CURRENCIES
    .filter((currency) => totals[currency] > 0)
    .map((currency) => formatMoney(totals[currency], currency));
  return formatted.length ? formatted.join(" · ") : formatMoney(0, "GBP");
};

const netByCurrency = (rows: DailyLedgerRow[]) => {
  const totals: Record<Invoice["currency"], number> = {
    GBP: 0,
    INR: 0,
  };
  for (const row of rows) {
    totals[row.currency] += row.type === "receipt" ? row.amount : -row.amount;
  }
  const formatted = FINANCE_CURRENCIES
    .filter((currency) => totals[currency] !== 0)
    .map(
      (currency) =>
        `${totals[currency] > 0 ? "+" : "-"}${formatMoney(
          Math.abs(totals[currency]),
          currency,
        )}`,
    );
  return formatted.length ? formatted.join(" · ") : formatMoney(0, "GBP");
};

const invoicePaidDate = (invoice: Invoice) =>
  invoice.paidDate ?? invoice.updatedAt.slice(0, 10);

const sampleCashBalances = (rows: DailyLedgerRow[], date: string) => {
  const balances: Record<Invoice["currency"], number> = {
    GBP: SAMPLE_BANK_OPENING_BALANCE_GBP,
    INR: 0,
  };
  for (const row of rows) {
    if (row.date <= date) {
      balances[row.currency] +=
        row.type === "receipt" ? row.amount : -row.amount;
    }
  }
  return balances;
};

const sampleCashPosition = (rows: DailyLedgerRow[], date: string) => {
  const balances = sampleCashBalances(rows, date);
  return FINANCE_CURRENCIES
    .filter((currency) => currency === "GBP" || balances[currency] !== 0)
    .map((currency) => formatMoney(balances[currency], currency))
    .join(" · ");
};

export function CashFlow() {
  const entries = useFinanceDailyEntries((state) => state.items);
  const invoices = useInvoices((state) => state.items);
  const paymentPlans = useFinancePaymentPlans((state) => state.items);
  const paidPaymentOccurrences = useFinancePaymentOccurrences(
    (state) => state.items,
  );
  const companyProfile = useFinanceCompanyProfile((state) => state.items[0]);
  const user = useCurrentUser();
  const today = todayStr();
  const forecastEndDate = daysFromToday(30);
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [search, setSearch] = useState("");
  const [paidPaymentSearch, setPaidPaymentSearch] = useState("");
  const [paidInvoiceSearch, setPaidInvoiceSearch] = useState("");
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [draft, setDraft] = useState<DailyEntryDraft>(() =>
    emptyDraft(todayStr()),
  );
  const [formError, setFormError] = useState("");
  const [entryToDelete, setEntryToDelete] = useState<FinanceDailyEntry | null>(
    null,
  );

  if (!companyProfile) {
    throw new Error("Finance company profile is missing.");
  }

  const paidInvoiceRows: DailyLedgerRow[] = invoices
    .filter(
      (invoice) =>
        invoice.status === "paid" && isFinanceCurrency(invoice.currency),
    )
    .map((invoice) => ({
      id: `invoice-${invoice.id}`,
      date: invoicePaidDate(invoice),
      type: "receipt" as const,
      description: `Invoice ${invoice.number} payment - ${invoice.client}`,
      amount: invoiceTotalAmount(invoice),
      currency: invoice.currency,
      source: "Paid invoice" as const,
      bankProfileId: companyProfile.id,
      invoiceNumber: invoice.number,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const manualRows: DailyLedgerRow[] = entries
    .filter((entry) => isFinanceCurrency(entry.currency))
    .map((entry) => ({
      id: entry.id,
      date: entry.date,
      type: entry.type,
      description: entry.description,
      amount: entry.amount,
      currency: entry.currency,
      source: entry.plannedPaymentOccurrenceId
        ? ("Planned payment" as const)
        : ("Manual" as const),
      bankProfileId: entry.bankProfileId,
    }));
  const allRows = [...manualRows, ...paidInvoiceRows];
  const paidPaymentRows = manualRows
    .filter((row) => row.source === "Planned payment")
    .sort((a, b) => b.date.localeCompare(a.date));
  const dailyRows = allRows
    .filter((row) => row.date === selectedDate)
    .sort((a, b) => a.description.localeCompare(b.description));
  const selectedMonth = selectedDate.slice(0, 7);
  const monthlyRows = allRows.filter(
    (row) => row.date.slice(0, 7) === selectedMonth,
  );
  const cashPosition = sampleCashPosition(allRows, selectedDate);
  const startingForecastBalances = sampleCashBalances(allRows, today);
  const forecastInvoices = invoices.filter(
    (invoice) =>
      isFinanceCurrency(invoice.currency) &&
      invoice.status === "sent" &&
      invoice.dueDate >= today &&
      invoice.dueDate <= forecastEndDate,
  );
  const overdueInvoices = invoices.filter(
    (invoice) =>
      isFinanceCurrency(invoice.currency) &&
      invoice.status !== "paid" &&
      invoice.status !== "void" &&
      (invoice.status === "overdue" ||
        (invoice.status === "sent" && invoice.dueDate < today)),
  );
  const scheduledPayments = getScheduledFinancePayments(
    paymentPlans.filter((plan) => isFinanceCurrency(plan.currency)),
    paidPaymentOccurrences,
    today,
  );
  const forecastPayments = scheduledPayments.filter(
    (payment) =>
      payment.status === "upcoming" &&
      payment.dueDate <= forecastEndDate,
  );
  const overduePayments = scheduledPayments.filter(
    (payment) => payment.status === "overdue",
  );
  const forecastRows: ForecastRow[] = [
    ...forecastInvoices.map((invoice) => ({
      id: `invoice-${invoice.id}`,
      dueDate: invoice.dueDate,
      type: "Invoice" as const,
      description: `${invoice.number} · ${invoice.client}`,
      amount: invoiceTotalAmount(invoice),
      currency: invoice.currency,
    })),
    ...forecastPayments.map((payment) => ({
      id: payment.id,
      dueDate: payment.dueDate,
      type: "Upcoming payment" as const,
      description: payment.plan.payee,
      amount: payment.plan.amount,
      currency: payment.plan.currency,
    })),
  ].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const forecastByCurrency = FINANCE_CURRENCIES.map((currency) => {
    const expectedReceipts = forecastInvoices.reduce(
      (total, invoice) =>
        invoice.currency === currency
          ? total + invoiceTotalAmount(invoice)
          : total,
      0,
    );
    const expectedPayments = forecastPayments.reduce(
      (total, payment) =>
        payment.plan.currency === currency
          ? total + payment.plan.amount
          : total,
      0,
    );
    const startingBalance = startingForecastBalances[currency];
    return {
      currency,
      startingBalance,
      expectedReceipts,
      expectedPayments,
      projectedBalance:
        startingBalance + expectedReceipts - expectedPayments,
    };
  });
  const dateDescription =
    selectedDate === today ? "today" : formatDate(selectedDate);
  const monthDescription = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${selectedMonth}-01T00:00:00`));
  const bankLabel = companyProfile.bankName?.trim() || "Company bank account";
  const maskedAccount = companyProfile.accountNumber?.trim()
    ? ` · account ending ${companyProfile.accountNumber.trim().slice(-4)}`
    : "";

  const openEntryModal = () => {
    setDraft(emptyDraft(selectedDate));
    setFormError("");
    setEntryModalOpen(true);
  };

  const saveEntry = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const description = draft.description.trim();
    const amount = Number(draft.amount);
    if (!description || !Number.isFinite(amount) || amount <= 0) {
      setFormError("Enter a description and an amount greater than zero.");
      return;
    }

    useFinanceDailyEntries.getState().add({
      ...draft,
      description,
      amount,
      bankProfileId: companyProfile.id,
      ownerId: user.id,
    });
    setEntryModalOpen(false);
    setFormError("");
  };

  const deleteEntry = () => {
    if (!entryToDelete) {
      throw new Error("Cannot delete daily entry: no entry is selected.");
    }
    useFinanceDailyEntries.getState().remove(entryToDelete.id);
    setEntryToDelete(null);
  };

  return (
    <div className="space-y-5">
      <section className="space-y-3" aria-label="Daily cash summary">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink-900">
              Daily cash summary
            </h2>
            <p className="text-sm text-ink-500">
              Inflows and outflows for {dateDescription}.
            </p>
          </div>
          <Field label="Summary date" className="w-44">
            <Input
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatCard
            label="Cash inflow"
            value={totalByCurrency(dailyRows, "receipt")}
            hint={`Money received ${dateDescription}`}
            icon={ArrowDownLeft}
            tone="green"
          />
          <StatCard
            label="Cash outflow"
            value={totalByCurrency(dailyRows, "payment")}
            hint={`Money paid ${dateDescription}, including planned payments`}
            icon={ArrowUpRight}
            tone="orange"
          />
          <StatCard
            label="Net cash flow"
            value={netByCurrency(dailyRows)}
            hint="Money in minus money out"
            icon={ArrowLeftRight}
            tone="blue"
          />
          <StatCard
            label="Estimated bank balance"
            value={cashPosition}
            hint="Sample estimate, not live data"
            icon={Landmark}
            tone="blue"
          />
        </div>
      </section>

      <Card title="30-day forecast">
        <p className="mb-4 text-sm text-ink-500">
          Estimate only. Starts from today&apos;s estimated balance, adds sent
          invoices and subtracts upcoming planned payments due within 30 days.
          Overdue items are listed separately and excluded. Currencies are not
          converted.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {forecastByCurrency.map(
            ({
              currency,
              startingBalance,
              expectedReceipts,
              expectedPayments,
              projectedBalance,
            }) => (
              <div
                key={currency}
                className="rounded-lg border border-line bg-surface p-4"
              >
                <h3 className="mb-3 text-sm font-semibold text-ink-900">
                  {currency} estimate
                </h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-500">
                      Today&apos;s estimated balance
                    </dt>
                    <dd className="font-medium text-ink-900">
                      {formatMoney(startingBalance, currency)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-500">Sent invoices</dt>
                    <dd className="font-medium text-tone-green">
                      +{formatMoney(expectedReceipts, currency)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-500">Upcoming payments</dt>
                    <dd className="font-medium text-tone-orange">
                      −{formatMoney(expectedPayments, currency)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-line pt-2">
                    <dt className="font-semibold text-ink-900">
                      Estimated in 30 days
                    </dt>
                    <dd className="font-semibold text-ink-900">
                      {formatMoney(projectedBalance, currency)}
                    </dd>
                  </div>
                </dl>
              </div>
            ),
          )}
        </div>
      </Card>

      <Card title="Forecast items due within 30 days" padded={false}>
        <Board
          rows={forecastRows}
          titleHeader="Forecast item"
          title={(row) => row.description}
          emptyText="No sent invoices or upcoming payments are due in the next 30 days."
          columns={[
            {
              key: "type",
              header: "Type",
              type: "custom",
              width: 150,
              render: (row) => row.type,
            },
            {
              key: "dueDate",
              header: "Due date",
              type: "date",
              value: (row) => row.dueDate,
            },
            {
              key: "amount",
              header: "Amount",
              type: "custom",
              width: 120,
              render: (row) => formatMoney(row.amount, row.currency),
            },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card title="Overdue invoices">
          {overdueInvoices.length ? (
            <ul className="divide-y divide-line">
              {overdueInvoices.map((invoice) => (
                <li
                  key={invoice.id}
                  className="flex flex-wrap justify-between gap-2 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-medium text-ink-900">
                      {invoice.number} · {invoice.client}
                    </p>
                    <p className="text-xs text-ink-500">
                      Due {formatDate(invoice.dueDate)}
                    </p>
                  </div>
                  <p className="text-sm font-medium text-ink-900">
                    {formatMoney(invoiceTotalAmount(invoice), invoice.currency)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-500">No overdue invoices.</p>
          )}
        </Card>
        <Card title="Overdue payments">
          {overduePayments.length ? (
            <ul className="divide-y divide-line">
              {overduePayments.map((payment) => (
                <li
                  key={payment.id}
                  className="flex flex-wrap justify-between gap-2 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-medium text-ink-900">
                      {payment.plan.payee}
                    </p>
                    <p className="text-xs text-ink-500">
                      Due {formatDate(payment.dueDate)}
                    </p>
                  </div>
                  <p className="text-sm font-medium text-ink-900">
                    {formatMoney(payment.plan.amount, payment.plan.currency)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-500">No overdue payments.</p>
          )}
        </Card>
      </div>

      <section className="space-y-3" aria-label="Monthly cash summary">
        <div>
          <h2 className="text-sm font-semibold text-ink-900">
            Monthly cash summary · {monthDescription}
          </h2>
          <p className="text-sm text-ink-500">
            Full-month totals, grouped by currency with no currency conversion.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Monthly inflow"
            value={totalByCurrency(monthlyRows, "receipt")}
            hint="Manual receipts and paid invoices"
            icon={ArrowDownLeft}
            tone="green"
          />
          <StatCard
            label="Monthly outflow"
            value={totalByCurrency(monthlyRows, "payment")}
            hint="Recorded payments, including planned payments marked paid"
            icon={ArrowUpRight}
            tone="orange"
          />
          <StatCard
            label="Monthly net cash flow"
            value={netByCurrency(monthlyRows)}
            hint="Monthly inflow minus outflow"
            icon={ArrowLeftRight}
            tone="blue"
          />
        </div>
      </section>

      <Card title="Bank account">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-ink-900">
            {companyProfile.name} - {bankLabel}
            {maskedAccount}
          </p>
          <Badge tone="gray">Sample balance</Badge>
        </div>
        <p className="mt-2 text-sm text-ink-500">
          Starting from {formatMoney(SAMPLE_BANK_OPENING_BALANCE_GBP)}, this
          estimate adds recorded receipts and paid invoices, then subtracts
          payments through the selected date. It does not update from ABC Bank.
        </p>
      </Card>

      <Card
        title={`Cash flow activity for ${formatDate(selectedDate)}`}
        padded={false}
      >
        <div className="p-4 pb-0">
          <BoardToolbar
            search={search}
            onSearch={setSearch}
            onNew={openEntryModal}
            newLabel="Record transaction"
          />
        </div>
        <Board
          rows={searchRows(
            dailyRows,
            search,
            (row) =>
              `${row.description} ${row.source} ${row.invoiceNumber ?? ""}`,
          )}
          titleHeader="Transaction"
          title={(row) => {
            const entry = entries.find((item) => item.id === row.id);
            return (
              <div className="flex min-w-0 items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate">{row.description}</p>
                  <p className="text-xs font-normal text-ink-400">
                    {row.source === "Paid invoice"
                      ? "Automatically from invoice"
                      : row.source === "Planned payment"
                        ? "Automatically from planned payment"
                        : "Manual entry"}
                  </p>
                </div>
                {entry && !entry.plannedPaymentOccurrenceId && (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Trash2 size={14} />}
                    aria-label={`Delete ${entry.type}: ${entry.description}`}
                    onClick={() => setEntryToDelete(entry)}
                  />
                )}
              </div>
            );
          }}
          emptyText="No activity recorded for this date. Record a receipt or payment to get started."
          columns={[
            {
              key: "type",
              header: "Type",
              type: "custom",
              width: 60,
              render: (row) => (
                <Badge tone={row.type === "receipt" ? "green" : "orange"}>
                  {row.type === "receipt" ? "Receipt" : "Payment"}
                </Badge>
              ),
            },
            {
              key: "amount",
              header: "Amount",
              type: "custom",
              width: 85,
              render: (row) => (
                <span className="tabular-nums">
                  {row.type === "payment" ? "−" : "+"}
                  {formatMoney(row.amount, row.currency)}
                </span>
              ),
            },
          ]}
        />
      </Card>

      <Card title="All paid payments" padded={false}>
        <div className="p-4 pb-0">
          <p className="mb-4 text-sm text-ink-500">
            Planned payments marked Paid are added automatically to cash outflow
            on their payment date and included in daily and monthly totals.
          </p>
          <BoardToolbar
            search={paidPaymentSearch}
            onSearch={setPaidPaymentSearch}
          />
        </div>
        <Board
          rows={searchRows(
            paidPaymentRows,
            paidPaymentSearch,
            (row) => `${row.description} ${row.date}`,
          )}
          titleHeader="Paid payment"
          title={(row) => (
            <div className="min-w-0">
              <p className="truncate">{row.description}</p>
              <p className="text-xs font-normal text-ink-400">
                Paid {formatDate(row.date)}
              </p>
            </div>
          )}
          emptyText="No planned payments have been marked Paid yet."
          columns={[
            {
              key: "amount",
              header: "Cash outflow",
              type: "custom",
              width: 120,
              render: (row) => (
                <span className="tabular-nums">
                  {formatMoney(row.amount, row.currency)}
                </span>
              ),
            },
          ]}
        />
      </Card>

      <Card title="All paid invoices" padded={false}>
        <div className="p-4 pb-0">
          <p className="mb-4 text-sm text-ink-500">
            Invoices marked Paid are added automatically as receipts on the date
            payment was received.
          </p>
          <BoardToolbar
            search={paidInvoiceSearch}
            onSearch={setPaidInvoiceSearch}
          />
        </div>
        <Board
          rows={searchRows(
            paidInvoiceRows,
            paidInvoiceSearch,
            (row) => `${row.description} ${row.invoiceNumber ?? ""}`,
          )}
          titleHeader="Paid invoice"
          title={(row) => (
            <div className="min-w-0">
              <p className="truncate">{row.description}</p>
              <p className="text-xs font-normal text-ink-400">
                Received {formatDate(row.date)}
              </p>
            </div>
          )}
          emptyText="No paid invoices yet."
          columns={[
            {
              key: "amount",
              header: "Amount received",
              type: "custom",
              width: 110,
              render: (row) => (
                <span className="tabular-nums">
                  {formatMoney(row.amount, row.currency)}
                </span>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        open={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        title={
          draft.type === "receipt" ? "Record a receipt" : "Record a payment"
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setEntryModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="daily-entry-form"
              icon={<Plus size={15} />}
            >
              Save transaction
            </Button>
          </>
        }
      >
        <form id="daily-entry-form" onSubmit={saveEntry} className="space-y-4">
          <Field label="Type">
            <Select
              value={draft.type}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  type: event.target.value as DailyEntryDraft["type"],
                }))
              }
              options={[
                { value: "receipt", label: "Receipt" },
                { value: "payment", label: "Payment" },
              ]}
            />
          </Field>
          <Field label="Date">
            <Input
              type="date"
              required
              value={draft.date}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  date: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Description">
            <Input
              required
              value={draft.description}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              placeholder="e.g. Supplier payment or customer receipt"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount">
              <Input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={draft.amount}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    amount: event.target.value,
                  }))
                }
              />
            </Field>
            <Field label="Currency">
              <Select
                value={draft.currency}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    currency: event.target.value as Invoice["currency"],
                  }))
                }
                options={currencyOptions}
              />
            </Field>
          </div>
          <p className="text-xs text-ink-500">
            Linked to {bankLabel}. Paid invoices are added automatically, so
            avoid recording the same invoice payment twice.
          </p>
          {formError && (
            <p role="alert" className="text-sm text-tone-red">
              {formError}
            </p>
          )}
        </form>
      </Modal>

      <Modal
        open={entryToDelete !== null}
        onClose={() => setEntryToDelete(null)}
        title="Delete cash flow entry"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEntryToDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={deleteEntry}>
              Delete entry
            </Button>
          </>
        }
      >
        {entryToDelete && (
          <p className="text-sm text-ink-600">
            Delete the {entryToDelete.type} "{entryToDelete.description}"? This
            cannot be undone.
          </p>
        )}
      </Modal>
    </div>
  );
}
