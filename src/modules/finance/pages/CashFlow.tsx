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
import { formatDate, formatMoney, todayStr } from "@/core/utils";
import {
  SAMPLE_BANK_OPENING_BALANCE_GBP,
  invoiceTotalAmount,
  useFinanceCompanyProfile,
  useFinanceDailyEntries,
  useInvoices,
  type FinanceDailyEntry,
  type Invoice,
} from "@/modules/finance/data";

type DailyLedgerRow = {
  id: string;
  date: string;
  type: FinanceDailyEntry["type"];
  description: string;
  amount: number;
  currency: Invoice["currency"];
  source: "Manual" | "Paid invoice";
  bankProfileId: string;
  invoiceNumber?: string;
};

type DailyEntryDraft = Pick<
  FinanceDailyEntry,
  "date" | "type" | "description" | "currency"
> & { amount: string };

const currencies: Invoice["currency"][] = ["GBP", "INR", "USD"];
const currencyOptions = currencies.map((currency) => ({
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
    USD: 0,
  };
  for (const row of rows) {
    if (row.type === type) totals[row.currency] += row.amount;
  }
  const formatted = currencies
    .filter((currency) => totals[currency] > 0)
    .map((currency) => formatMoney(totals[currency], currency));
  return formatted.length ? formatted.join(" · ") : formatMoney(0, "GBP");
};

const netByCurrency = (rows: DailyLedgerRow[]) => {
  const totals: Record<Invoice["currency"], number> = {
    GBP: 0,
    INR: 0,
    USD: 0,
  };
  for (const row of rows) {
    totals[row.currency] += row.type === "receipt" ? row.amount : -row.amount;
  }
  const formatted = currencies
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

const sampleCashPosition = (rows: DailyLedgerRow[], date: string) => {
  const balances: Record<Invoice["currency"], number> = {
    GBP: SAMPLE_BANK_OPENING_BALANCE_GBP,
    INR: 0,
    USD: 0,
  };
  for (const row of rows) {
    if (row.date <= date) {
      balances[row.currency] +=
        row.type === "receipt" ? row.amount : -row.amount;
    }
  }
  return currencies
    .filter((currency) => currency === "GBP" || balances[currency] !== 0)
    .map((currency) => formatMoney(balances[currency], currency))
    .join(" · ");
};

export function CashFlow() {
  const entries = useFinanceDailyEntries((state) => state.items);
  const invoices = useInvoices((state) => state.items);
  const companyProfile = useFinanceCompanyProfile((state) => state.items[0]);
  const user = useCurrentUser();
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [search, setSearch] = useState("");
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
    .filter((invoice) => invoice.status === "paid")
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

  const manualRows: DailyLedgerRow[] = entries.map((entry) => ({
    id: entry.id,
    date: entry.date,
    type: entry.type,
    description: entry.description,
    amount: entry.amount,
    currency: entry.currency,
    source: "Manual" as const,
    bankProfileId: entry.bankProfileId,
  }));
  const allRows = [...manualRows, ...paidInvoiceRows];
  const dailyRows = allRows
    .filter((row) => row.date === selectedDate)
    .sort((a, b) => a.description.localeCompare(b.description));
  const selectedMonth = selectedDate.slice(0, 7);
  const monthlyRows = allRows.filter(
    (row) => row.date.slice(0, 7) === selectedMonth,
  );
  const cashPosition = sampleCashPosition(allRows, selectedDate);
  const dateDescription =
    selectedDate === todayStr() ? "today" : formatDate(selectedDate);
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
            hint={`Money paid ${dateDescription}`}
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
            hint="Recorded payments"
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
                      : "Manual entry"}
                  </p>
                </div>
                {entry && (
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

      <Card title="Paid invoices" padded={false}>
        <div className="p-4 pb-0">
          <p className="mb-4 text-sm text-ink-500">
            Invoices marked Paid are added automatically as receipts and
            included in the daily totals above.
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
