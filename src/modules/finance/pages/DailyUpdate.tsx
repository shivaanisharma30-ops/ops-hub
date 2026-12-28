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
import type { StatusOption } from "@/core/types";
import { useCurrentUser } from "@/core/auth/authStore";
import { USERS, userById } from "@/core/auth/users";
import { formatDate, formatMoney, todayStr, uid } from "@/core/utils";
import {
  FINANCE_CURRENCIES,
  INVOICE_STATUS,
  SAMPLE_BANK_OPENING_BALANCE_GBP,
  isFinanceCurrency,
  invoiceTotalAmount,
  useFinanceDailyEntries,
  useFinanceDailyUpdates,
  useFinancePaymentOccurrences,
  useFinancePaymentPlans,
  useInvoices,
  type FinanceDailyAction,
  type FinanceDailyActionStatus,
  type FinanceDailyEntry,
  type FinanceDailyUpdate,
  type Invoice,
} from "@/modules/finance/data";
import { getScheduledFinancePayments } from "@/modules/finance/paymentService";

type CashRow = Pick<FinanceDailyEntry, "date" | "type" | "amount" | "currency">;
type CashTotals = Record<Invoice["currency"], number>;
type DailyActionRow = FinanceDailyAction & {
  reportDate: string;
  status: FinanceDailyActionStatus;
};
type DailyUpdateDraft = Pick<
  FinanceDailyUpdate,
  | "headline"
  | "paymentFollowUps"
  | "upcomingPayments"
  | "issuesAndRisks"
  | "actions"
>;

const currencies = FINANCE_CURRENCIES;
const dailyActionStatuses: StatusOption[] = [
  { value: "open", label: "Open", tone: "gray" },
  { value: "done", label: "Done", tone: "green" },
];

const dateAfterDays = (date: string, days: number) => {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10);
};

const emptyTotals = (): CashTotals => ({ GBP: 0, INR: 0 });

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
  status: "open",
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
  const paymentPlans = useFinancePaymentPlans((state) => state.items);
  const paidPaymentOccurrences = useFinancePaymentOccurrences(
    (state) => state.items,
  );
  const user = useCurrentUser();
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<DailyUpdateDraft>(emptyDraft);
  const [actionDraft, setActionDraft] = useState<FinanceDailyAction>(() =>
    emptyActionDraft(user.id),
  );
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");

  const report = updates.find((update) => update.date === selectedDate);
  const dailyActions: DailyActionRow[] = updates
    .filter((update) => update.date <= selectedDate)
    .flatMap((update) =>
      update.actions
        .filter(
          (action) => update.date === selectedDate || action.status !== "done",
        )
        .map((action) => {
          const status: FinanceDailyActionStatus =
            action.status === "done" ? "done" : "open";
          return { ...action, reportDate: update.date, status };
        }),
    )
    .sort(
      (a, b) =>
        a.dueDate.localeCompare(b.dueDate) ||
        a.reportDate.localeCompare(b.reportDate),
    );
  const upcomingPaymentsEndDate = dateAfterDays(selectedDate, 7);
  const upcomingPayments = getScheduledFinancePayments(
    paymentPlans.filter((plan) => isFinanceCurrency(plan.currency)),
    paidPaymentOccurrences,
    selectedDate,
  ).filter(
    (payment) =>
      payment.status === "upcoming" &&
      payment.dueDate <= upcomingPaymentsEndDate,
  ).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const upcomingPaymentTotals = FINANCE_CURRENCIES.flatMap((currency) => {
    const currencyPayments = upcomingPayments.filter(
      (payment) => payment.plan.currency === currency,
    );
    return currencyPayments.length
      ? [
          {
            currency,
            total: currencyPayments.reduce(
              (sum, payment) => sum + payment.plan.amount,
              0,
            ),
          },
        ]
      : [];
  });
  const financeInvoices = invoices.filter((invoice) =>
    isFinanceCurrency(invoice.currency),
  );
  const cashRows: CashRow[] = [
    ...entries
      .filter((entry) => isFinanceCurrency(entry.currency))
      .map(({ date, type, amount, currency }) => ({
        date,
        type,
        amount,
        currency,
      })),
    ...financeInvoices
      .filter((invoice) => invoice.status === "paid")
      .map((invoice) => ({
        date: invoice.paidDate ?? invoice.updatedAt.slice(0, 10),
        type: "receipt" as const,
        amount: invoiceTotalAmount(invoice),
        currency: invoice.currency,
      })),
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

  const issuedInvoices = financeInvoices.filter(
    (invoice) =>
      invoice.issueDate === selectedDate && invoice.status !== "draft",
  );
  const unpaidInvoices = financeInvoices
    .filter(
      (invoice) =>
        invoice.status !== "paid" &&
        invoice.status !== "draft" &&
        invoice.status !== "void",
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

  const updateActionStatus = (
    actionId: string,
    status: FinanceDailyActionStatus,
  ) => {
    const sourceUpdate = useFinanceDailyUpdates
      .getState()
      .items.find((update) =>
        update.actions.some((action) => action.id === actionId),
      );
    if (!sourceUpdate) {
      const error = new Error(`Could not find daily action ${actionId}.`);
      console.error("Failed to update daily finance action.", error);
      setActionError(
        "Could not update this action. Refresh the page and try again.",
      );
      return;
    }

    try {
      useFinanceDailyUpdates.getState().update(sourceUpdate.id, {
        actions: sourceUpdate.actions.map((action) =>
          action.id === actionId ? { ...action, status } : action,
        ),
      });
      setActionError("");
    } catch (error) {
      console.error("Failed to update daily finance action.", error);
      setActionError(
        "Could not update this action in this browser. Check browser storage and try again.",
      );
    }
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
    try {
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
    } catch (error) {
      console.error("Failed to save daily finance update.", error);
      setFormError(
        "Could not save this update to this browser. Your changes are still in the form; check browser storage and try again.",
      );
    }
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
            Unpaid planned payments due from {formatDate(selectedDate)} through{" "}
            {formatDate(upcomingPaymentsEndDate)} are listed from the Payments
            tab.
          </p>
          <Board
            rows={upcomingPayments}
            titleHeader="Payee"
            title={(payment) => payment.plan.payee}
            emptyText="No payments due in the next 7 days"
            columns={[
              {
                key: "category",
                header: "Category",
                type: "text",
                value: (payment) => payment.plan.category,
              },
              {
                key: "amount",
                header: "Amount",
                type: "custom",
                width: 150,
                render: (payment) => (
                  <span className="tabular-nums">
                    {payment.plan.currency}{" "}
                    {formatMoney(payment.plan.amount, payment.plan.currency)}
                  </span>
                ),
              },
              {
                key: "dueDate",
                header: "Due date",
                type: "date",
                value: (payment) => payment.dueDate,
              },
            ]}
          />
          {upcomingPaymentTotals.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-sm">
              <span className="font-medium text-ink-700">Totals</span>
              {upcomingPaymentTotals.map(({ currency, total }) => (
                <span key={currency} className="font-semibold text-ink-900">
                  {currency} {formatMoney(total, currency)}
                </span>
              ))}
            </div>
          )}
          <div className="mt-3 border-t border-line pt-3">
            <h3 className="mb-2 text-sm font-medium text-ink-900">
              Manual note
            </h3>
            {showNote(report?.upcomingPayments)}
          </div>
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
          Open actions from this and earlier updates are shown once. Actions
          past their due date are marked overdue for this report date.
        </p>
        {actionError && (
          <p role="alert" className="px-4 pt-3 text-sm text-tone-red">
            {actionError}
          </p>
        )}
        <Board
          rows={dailyActions}
          titleHeader="Action"
          title={(action) => action.description}
          emptyText="No next steps recorded for this date."
          columns={[
            {
              key: "status",
              header: "Status",
              type: "status",
              width: 120,
              options: dailyActionStatuses,
              value: (action) => action.status,
              onChange: (action, value) => {
                if (value === "open" || value === "done") {
                  updateActionStatus(action.id, value);
                }
              },
            },
            {
              key: "owner",
              header: "Owner",
              type: "custom",
              width: 140,
              render: (action) => userById(action.ownerId)?.name ?? "Unknown",
            },
            {
              key: "reportDate",
              header: "Added",
              type: "date",
              value: (action) => action.reportDate,
              noOverdue: true,
            },
            {
              key: "dueDate",
              header: "Due by",
              type: "custom",
              width: 150,
              render: (action) => (
                <span className="whitespace-nowrap">
                  <span
                    className={
                      action.status === "open" && action.dueDate < selectedDate
                        ? "font-medium text-tone-red"
                        : ""
                    }
                  >
                    {formatDate(action.dueDate)}
                  </span>
                  {action.status === "open" &&
                    action.dueDate < selectedDate && (
                      <span className="ml-2 font-medium text-tone-red">
                        Overdue
                      </span>
                    )}
                </span>
              ),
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
                        {formatDate(action.dueDate)} ·{" "}
                        {action.status === "done" ? "Done" : "Open"}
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
