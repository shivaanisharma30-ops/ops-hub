import { useState, type FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Landmark,
  Plus,
  Trash2,
} from "lucide-react";
import {
  Board,
  Button,
  Card,
  Field,
  Input,
  Modal,
  Select,
  StatCard,
  Textarea,
} from "@/components/ui";
import { useCurrentUser } from "@/core/auth/authStore";
import { USERS, userById } from "@/core/auth/users";
import { formatDate, formatMoney, todayStr, uid } from "@/core/utils";
import {
  INVOICE_STATUS,
  SAMPLE_BANK_OPENING_BALANCE_GBP,
  invoiceTotalAmount,
  useFinanceDailyEntries,
  useFinanceDailyUpdates,
  useInvoices,
  type FinanceDailyAction,
  type FinanceDailyEntry,
  type FinanceDailyUpdate,
  type Invoice,
} from "@/modules/finance/data";

type CashRow = Pick<FinanceDailyEntry, "date" | "type" | "amount" | "currency">;
type CashTotals = Record<Invoice["currency"], number>;
type DailyUpdateDraft = Pick<
  FinanceDailyUpdate,
  | "headline"
  | "paymentFollowUps"
  | "upcomingPayments"
  | "issuesAndRisks"
  | "actions"
>;

const currencies: Invoice["currency"][] = ["GBP", "INR", "USD"];

const emptyTotals = (): CashTotals => ({ GBP: 0, INR: 0, USD: 0 });

const totalByType = (rows: CashRow[], type: CashRow["type"]) => {
  const totals = emptyTotals();
  for (const row of rows) {
    if (row.type === type) totals[row.currency] += row.amount;
  }
  return totals;
};

const applyCashRows = (balances: CashTotals, rows: CashRow[]) => {
  for (const row of rows) {
    balances[row.currency] += row.type === "receipt" ? row.amount : -row.amount;
  }
};

const formatCashTotals = (totals: CashTotals) => {
  const formatted = currencies
    .filter((currency) => currency === "GBP" || totals[currency] !== 0)
    .map((currency) => formatMoney(totals[currency], currency));
  return formatted.join(" · ");
};

const emptyDraft = (): DailyUpdateDraft => ({
  headline: "",
  paymentFollowUps: "",
  upcomingPayments: "",
  issuesAndRisks: "",
  actions: [],
});

const emptyActionDraft = (ownerId: string): FinanceDailyAction => ({
  id: "",
  description: "",
  ownerId,
  dueDate: "",
});

const savedDraft = (update: FinanceDailyUpdate): DailyUpdateDraft => ({
  headline: update.headline,
  paymentFollowUps: update.paymentFollowUps,
  upcomingPayments: update.upcomingPayments,
  issuesAndRisks: update.issuesAndRisks,
  actions: update.actions,
});

export function DailyUpdate() {
  const entries = useFinanceDailyEntries((state) => state.items);
  const invoices = useInvoices((state) => state.items);
  const updates = useFinanceDailyUpdates((state) => state.items);
  const user = useCurrentUser();
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<DailyUpdateDraft>(emptyDraft);
  const [actionDraft, setActionDraft] = useState<FinanceDailyAction>(() =>
    emptyActionDraft(user.id),
  );
  const [formError, setFormError] = useState("");

  const report = updates.find((update) => update.date === selectedDate);
  const paidInvoiceRows: CashRow[] = invoices
    .filter((invoice) => invoice.status === "paid")
    .map((invoice) => ({
      date: invoice.paidDate ?? invoice.updatedAt.slice(0, 10),
      type: "receipt",
      amount: invoiceTotalAmount(invoice),
      currency: invoice.currency,
    }));
  const cashRows: CashRow[] = [
    ...entries.map(({ date, type, amount, currency }) => ({
      date,
      type,
      amount,
      currency,
    })),
    ...paidInvoiceRows,
  ];
  const dailyRows = cashRows.filter((row) => row.date === selectedDate);
  const openingBalance = emptyTotals();
  openingBalance.GBP = SAMPLE_BANK_OPENING_BALANCE_GBP;
  applyCashRows(
    openingBalance,
    cashRows.filter((row) => row.date < selectedDate),
  );
  const closingBalance = { ...openingBalance };
  applyCashRows(closingBalance, dailyRows);
  const receipts = totalByType(dailyRows, "receipt");
  const payments = totalByType(dailyRows, "payment");

  const issuedInvoices = invoices.filter(
    (invoice) =>
      invoice.issueDate === selectedDate && invoice.status !== "draft",
  );
  const unpaidInvoices = invoices
    .filter(
      (invoice) => invoice.status !== "paid" && invoice.status !== "draft",
    )
    .sort((a, b) => invoiceTotalAmount(b) - invoiceTotalAmount(a));
  const overdueInvoices = unpaidInvoices.filter(
    (invoice) => invoice.dueDate < selectedDate,
  );

  const openEditor = () => {
    setDraft(report ? savedDraft(report) : emptyDraft());
    setActionDraft(emptyActionDraft(user.id));
    setFormError("");
    setEditorOpen(true);
  };

  const addAction = () => {
    const description = actionDraft.description.trim();
    if (!description || !actionDraft.ownerId || !actionDraft.dueDate) {
      setFormError("Enter an action, select an owner, and set a due date.");
      return;
    }
    setDraft((current) => ({
      ...current,
      actions: [...current.actions, { ...actionDraft, id: uid(), description }],
    }));
    setActionDraft(emptyActionDraft(user.id));
    setFormError("");
  };

  const removeAction = (actionId: string) => {
    setDraft((current) => ({
      ...current,
      actions: current.actions.filter((action) => action.id !== actionId),
    }));
  };

  const saveUpdate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const headline = draft.headline.trim();
    if (!headline) {
      setFormError("Add a short headline about how the day went.");
      return;
    }

    const values: DailyUpdateDraft = {
      ...draft,
      headline,
      paymentFollowUps: draft.paymentFollowUps.trim(),
      upcomingPayments: draft.upcomingPayments.trim(),
      issuesAndRisks: draft.issuesAndRisks.trim(),
      actions: draft.actions.map((action) => ({
        ...action,
        description: action.description.trim(),
      })),
    };
    const existing = useFinanceDailyUpdates
      .getState()
      .items.find((update) => update.date === selectedDate);
    if (existing) {
      useFinanceDailyUpdates
        .getState()
        .update(existing.id, { ...values, date: selectedDate });
    } else {
      useFinanceDailyUpdates
        .getState()
        .add({ ...values, date: selectedDate, ownerId: user.id });
    }
    setEditorOpen(false);
    setFormError("");
  };

  const updateActionLabel = report ? "Edit daily update" : "Write daily update";
  const showNote = (note?: string) =>
    note?.trim() ? (
      <p className="whitespace-pre-wrap text-sm text-ink-700">{note}</p>
    ) : (
      <p className="text-sm text-ink-400">
        Nothing recorded yet. Select “{updateActionLabel}” above to add a note.
      </p>
    );

  return (
    <div className="space-y-5">
      <Card title={`Daily finance update · ${formatDate(selectedDate)}`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-sm text-ink-500">
              {report?.headline ??
                "Review the figures for this date, then add a short summary and any next steps."}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Date to report" className="w-44">
              <Input
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
              />
            </Field>
            <Button onClick={openEditor} icon={<Plus size={15} />}>
              {updateActionLabel}
            </Button>
          </div>
        </div>
      </Card>

      <Card title="Cash in and out">
        <p className="mb-4 text-sm text-ink-500">
          Based on cash-flow entries and invoices marked paid on this date.
          Starting cash is a sample estimate, not live bank data.
        </p>
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatCard
            label="Starting cash"
            value={formatCashTotals(openingBalance)}
            hint="Before recorded activity"
            icon={Landmark}
            tone="blue"
          />
          <StatCard
            label="Money received"
            value={formatCashTotals(receipts)}
            hint="Receipts and invoices marked paid"
            icon={ArrowDownLeft}
            tone="green"
          />
          <StatCard
            label="Money paid out"
            value={formatCashTotals(payments)}
            hint="Recorded payments"
            icon={ArrowUpRight}
            tone="orange"
          />
          <StatCard
            label="Cash at end of day"
            value={formatCashTotals(closingBalance)}
            hint="Starting cash + received − paid"
            icon={Landmark}
            tone="blue"
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card title="Invoices issued on this date" padded={false}>
          <Board
            rows={issuedInvoices}
            titleHeader="Invoice"
            title={(invoice) => `${invoice.number} · ${invoice.client}`}
            emptyText="No invoices were issued on this date."
            columns={[
              {
                key: "amount",
                header: "Invoice total",
                type: "custom",
                width: 120,
                render: (invoice) => (
                  <span className="tabular-nums">
                    {formatMoney(invoiceTotalAmount(invoice), invoice.currency)}
                  </span>
                ),
              },
              {
                key: "dueDate",
                header: "Due date",
                type: "date",
                value: (invoice) => invoice.dueDate,
              },
              {
                key: "status",
                header: "Status",
                type: "status",
                options: INVOICE_STATUS,
                value: (invoice) => invoice.status,
              },
            ]}
          />
        </Card>

        <Card title="Unpaid invoices" padded={false}>
          <p className="px-4 pt-4 text-sm text-ink-500">
            Sorted by the original invoice total. For part-paid invoices, the
            remaining balance is not tracked, so the full total is shown.
          </p>
          <Board
            rows={unpaidInvoices}
            titleHeader="Invoice"
            title={(invoice) => `${invoice.number} · ${invoice.client}`}
            emptyText="There are no unpaid invoices to follow up."
            columns={[
              {
                key: "amount",
                header: "Invoice total",
                type: "custom",
                width: 120,
                render: (invoice) => (
                  <span className="tabular-nums">
                    {formatMoney(invoiceTotalAmount(invoice), invoice.currency)}
                  </span>
                ),
              },
              {
                key: "dueDate",
                header: "Due date",
                type: "date",
                value: (invoice) => invoice.dueDate,
              },
              {
                key: "status",
                header: "Status",
                type: "status",
                options: INVOICE_STATUS,
                value: (invoice) => invoice.status,
              },
            ]}
          />
        </Card>
      </div>

      <Card title="Overdue invoices" padded={false}>
        <p className="px-4 pt-4 text-sm text-ink-500">
          These invoices were past their due date on {formatDate(selectedDate)}.
          Use the update form to note who you contacted and when payment is
          expected.
        </p>
        <Board
          rows={overdueInvoices}
          titleHeader="Customer and invoice"
          title={(invoice) => `${invoice.client} · ${invoice.number}`}
          emptyText="No invoices were overdue on this date."
          columns={[
            {
              key: "amount",
              header: "Invoice total",
              type: "custom",
              width: 120,
              render: (invoice) => (
                <span className="tabular-nums">
                  {formatMoney(invoiceTotalAmount(invoice), invoice.currency)}
                </span>
              ),
            },
            {
              key: "dueDate",
              header: "Due date",
              type: "date",
              value: (invoice) => invoice.dueDate,
            },
          ]}
        />
        <div className="border-t border-line px-4 py-3">
          <h3 className="mb-2 text-sm font-medium text-ink-900">Follow-up notes</h3>
          {showNote(report?.paymentFollowUps)}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card title="Upcoming payments">
          <p className="mb-3 text-xs text-ink-400">
            Add payments you expect to make soon, such as salaries, supplier
            bills or taxes. Include the amount and due date.
          </p>
          {showNote(report?.upcomingPayments)}
        </Card>
        <Card title="Issues or risks">
          <p className="mb-3 text-xs text-ink-400">
            Note anything that could delay money coming in or cause unexpected
            costs.
          </p>
          {showNote(report?.issuesAndRisks)}
        </Card>
      </div>

      <Card title="Actions" padded={false}>
        <p className="px-4 pt-4 text-sm text-ink-500">
          Next steps, each with a person responsible and a due date.
        </p>
        <Board
          rows={report?.actions ?? []}
          titleHeader="Action"
          title={(action) => action.description}
          emptyText="No next steps recorded for this date."
          columns={[
            {
              key: "owner",
              header: "Owner",
              type: "custom",
              width: 140,
              render: (action) => userById(action.ownerId)?.name ?? "Unknown",
            },
            {
              key: "dueDate",
              header: "Due by",
              type: "date",
              value: (action) => action.dueDate,
            },
          ]}
        />
      </Card>

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={
          report ? "Edit daily update" : "Write daily update"
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="daily-finance-update-form">
              Save update
            </Button>
          </>
        }
      >
        <form
          id="daily-finance-update-form"
          onSubmit={saveUpdate}
          className="space-y-4"
        >
          <Field label="Date">
            <Input type="date" value={selectedDate} disabled />
          </Field>
          <Field label="Short summary">
            <Textarea
              rows={2}
              required
              value={draft.headline}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  headline: event.target.value,
                }))
              }
              placeholder="For example: Payments came in on time; one overdue invoice needs follow-up."
            />
          </Field>
          <Field label="Payment follow-ups">
            <Textarea
              rows={3}
              value={draft.paymentFollowUps}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  paymentFollowUps: event.target.value,
                }))
              }
              placeholder="Customer, who you contacted, their response, and expected payment date"
            />
          </Field>
          <Field label="Upcoming payments">
            <Textarea
              rows={3}
              value={draft.upcomingPayments}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  upcomingPayments: event.target.value,
                }))
              }
              placeholder="For example: Supplier bill — £1,200 — due 24 Dec"
            />
          </Field>
          <Field label="Issues or risks">
            <Textarea
              rows={3}
              value={draft.issuesAndRisks}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  issuesAndRisks: event.target.value,
                }))
              }
              placeholder="For example: A late customer payment or an unexpected expense"
            />
          </Field>
          <div className="space-y-3 rounded-lg border border-line p-3">
            <div>
              <h3 className="text-sm font-medium text-ink-900">Next steps</h3>
              <p className="mt-1 text-xs text-ink-500">
                Add each task with a person responsible and a due date.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Action">
                <Input
                  value={actionDraft.description}
                  onChange={(event) =>
                    setActionDraft((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="What needs doing?"
                />
              </Field>
              <Field label="Owner">
                <Select
                  value={actionDraft.ownerId}
                  onChange={(event) =>
                    setActionDraft((current) => ({
                      ...current,
                      ownerId: event.target.value,
                    }))
                  }
                  options={USERS.map((person) => ({
                    value: person.id,
                    label: person.name,
                  }))}
                />
              </Field>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Due by" className="w-44">
                <Input
                  type="date"
                  value={actionDraft.dueDate}
                  onChange={(event) =>
                    setActionDraft((current) => ({
                      ...current,
                      dueDate: event.target.value,
                    }))
                  }
                />
              </Field>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<Plus size={14} />}
                onClick={addAction}
              >
                Add action
              </Button>
            </div>
            {draft.actions.length > 0 && (
              <ul className="space-y-2">
                {draft.actions.map((action) => (
                  <li
                    key={action.id}
                    className="flex items-start justify-between gap-3 rounded-md bg-surface p-2 text-sm"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium text-ink-800">
                        {action.description}
                      </span>
                      <span className="text-xs text-ink-500">
                        {userById(action.ownerId)?.name ?? "Unknown"} · due{" "}
                        {formatDate(action.dueDate)}
                      </span>
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      icon={<Trash2 size={14} />}
                      aria-label={`Remove action: ${action.description}`}
                      onClick={() => removeAction(action.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
          {formError && (
            <p role="alert" className="text-sm text-tone-red">
              {formError}
            </p>
          )}
        </form>
      </Modal>
    </div>
  );
}
