import { useEffect, useState, type FormEvent } from "react";
import { CalendarClock, TriangleAlert } from "lucide-react";
import {
  Board,
  BoardToolbar,
  Button,
  Card,
  Field,
  Input,
  Modal,
  StatCard,
  StatusPill,
  Textarea,
  searchRows,
} from "@/components/ui";
import { useCurrentUser } from "@/core/auth/authStore";
import { useReminders } from "@/core/reminders/reminderStore";
import { daysUntil, formatDate, formatMoney, todayStr } from "@/core/utils";
import {
  isFinanceCurrency,
  INVOICE_STATUS,
  useFinanceInvoiceFollowUps,
  invoiceTotalAmount,
  useInvoices,
  type FinanceInvoiceFollowUp,
  type Invoice,
} from "@/modules/finance/data";
import { syncInvoicePaymentReminder } from "@/modules/finance/reminders";

const invoiceLink = (invoice: Invoice) => `/finance/invoices#${invoice.id}`;

type FollowUpDraft = Pick<
  FinanceInvoiceFollowUp,
  | "lastContactedDate"
  | "note"
  | "promisedPaymentDate"
  | "nextFollowUpDate"
>;

const emptyFollowUpDraft = (): FollowUpDraft => ({
  lastContactedDate: "",
  note: "",
  promisedPaymentDate: "",
  nextFollowUpDate: "",
});

const dueLabel = (days: number) => {
  if (days < 0)
    return {
      label: `${Math.abs(days)} day${days === -1 ? "" : "s"} overdue`,
      tone: "red" as const,
    };
  if (days === 0) return { label: "Due today", tone: "orange" as const };
  if (days <= 6)
    return {
      label: `Due in ${days} day${days === 1 ? "" : "s"}`,
      tone: "orange" as const,
    };
  return { label: `Due in ${days} days`, tone: "blue" as const };
};

export function PaymentFollowUps() {
  const invoices = useInvoices((state) => state.items);
  const followUps = useFinanceInvoiceFollowUps((state) => state.items);
  const reminders = useReminders((state) => state.items);
  const user = useCurrentUser();
  const [query, setQuery] = useState("");
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [draft, setDraft] = useState<FollowUpDraft>(emptyFollowUpDraft);
  const [formError, setFormError] = useState("");
  const asOfDate = todayStr();

  const unpaidInvoices = [...invoices]
    .filter(
      (invoice) =>
        invoice.status !== "draft" &&
        invoice.status !== "paid" &&
        invoice.status !== "void" &&
        isFinanceCurrency(invoice.currency),
    )
    .sort((a, b) => {
      const aOverdue = a.dueDate < asOfDate;
      const bOverdue = b.dueDate < asOfDate;
      if (aOverdue !== bOverdue) return aOverdue ? -1 : 1;
      return a.dueDate.localeCompare(b.dueDate);
    });
  const overdueInvoices = unpaidInvoices.filter(
    (invoice) => invoice.dueDate < asOfDate,
  );
  const overdueCount = overdueInvoices.length;
  const dueSoonCount = unpaidInvoices.filter((invoice) => {
    const days = daysUntil(invoice.dueDate);
    return days >= 0 && days <= 6;
  }).length;

  useEffect(() => {
    for (const invoice of invoices.filter((item) =>
      isFinanceCurrency(item.currency),
    )) {
      syncInvoicePaymentReminder(invoice);
    }
  }, [invoices, reminders]);

  const hasOpenReminder = (invoice: Invoice) =>
    reminders.some(
      (reminder) =>
        reminder.link === invoiceLink(invoice) && reminder.status === "open",
    );

  const openFollowUp = (invoice: Invoice) => {
    const existing = followUps.find((item) => item.invoiceId === invoice.id);
    setDraft({
      lastContactedDate: existing?.lastContactedDate ?? "",
      note: existing?.note ?? "",
      promisedPaymentDate: existing?.promisedPaymentDate ?? "",
      nextFollowUpDate: existing?.nextFollowUpDate ?? "",
    });
    setFormError("");
    setEditingInvoice(invoice);
  };

  const saveFollowUp = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingInvoice) {
      setFormError("Select an invoice before saving follow-up details.");
      return;
    }

    const values: FollowUpDraft = {
      lastContactedDate: draft.lastContactedDate || undefined,
      note: draft.note?.trim() || undefined,
      promisedPaymentDate: draft.promisedPaymentDate || undefined,
      nextFollowUpDate: draft.nextFollowUpDate || undefined,
    };
    if (
      !values.lastContactedDate &&
      !values.note &&
      !values.promisedPaymentDate &&
      !values.nextFollowUpDate
    ) {
      setFormError("Enter at least one follow-up detail.");
      return;
    }

    try {
      const existing = useFinanceInvoiceFollowUps
        .getState()
        .items.find((item) => item.invoiceId === editingInvoice.id);
      if (existing) {
        useFinanceInvoiceFollowUps.getState().update(existing.id, values);
      } else {
        useFinanceInvoiceFollowUps.getState().add({
          ...values,
          invoiceId: editingInvoice.id,
          ownerId: user.id,
        });
      }
      setEditingInvoice(null);
      setFormError("");
    } catch (error) {
      console.error("Failed to save invoice follow-up details.", error);
      setFormError(
        "Could not save follow-up details to this browser. Check browser storage and try again.",
      );
    }
  };

  return (
    <div className="space-y-5">
      <Card title="Invoice-linked follow-ups">
        <p className="text-sm text-ink-500">
          All unpaid issued invoices appear here. Due dates stay linked to the
          Invoices tab. Automatic payment reminders are scheduled 6 days before
          the due date for sent invoices.
        </p>
      </Card>

      <div className="grid grid-cols-2 gap-4">
        <StatCard
          label="Overdue invoices"
          value={overdueCount}
          icon={TriangleAlert}
          tone="red"
        />
        <StatCard
          label="Due in the next 6 days"
          value={dueSoonCount}
          icon={CalendarClock}
          tone="orange"
        />
      </div>

      <BoardToolbar search={query} onSearch={setQuery} />
      <Board
        rows={searchRows(
          unpaidInvoices,
          query,
          (invoice) => invoice.number + invoice.client,
        )}
        titleHeader="Invoice"
        title={(invoice) => `${invoice.number} · ${invoice.client}`}
        emptyText="No unpaid issued invoices need follow-up."
        columns={[
          {
            key: "amount",
            header: "Amount",
            type: "custom",
            width: 120,
            render: (invoice) => (
              <span className="tabular-nums">
                {formatMoney(invoiceTotalAmount(invoice), invoice.currency)}
              </span>
            ),
          },
          {
            key: "due",
            header: "Invoice due date",
            type: "date",
            value: (invoice) => invoice.dueDate,
          },
          {
            key: "timing",
            header: "Follow-up timing",
            type: "custom",
            width: 150,
            render: (invoice) => {
              const timing = dueLabel(daysUntil(invoice.dueDate));
              return <StatusPill tone={timing.tone} label={timing.label} />;
            },
          },
          {
            key: "status",
            header: "Invoice status",
            type: "status",
            options: INVOICE_STATUS,
            value: (invoice) => invoice.status,
          },
          {
            key: "reminder",
            header: "Reminder",
            type: "custom",
            width: 145,
            render: (invoice) =>
              hasOpenReminder(invoice) ? (
                <span className="text-xs text-tone-green">
                  Reminder set · 6 days before due
                </span>
              ) : (
                <span className="text-xs text-ink-400">
                  Scheduling reminder
                </span>
              ),
          },
          {
            key: "followUpDetails",
            header: "Follow-up details",
            type: "custom",
            width: 160,
            render: (invoice) => {
              const followUp = followUps.find(
                (item) => item.invoiceId === invoice.id,
              );
              return (
                <div className="space-y-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openFollowUp(invoice)}
                  >
                    {followUp ? "Edit details" : "Record details"}
                  </Button>
                  {followUp?.nextFollowUpDate && (
                    <p className="text-xs text-ink-500">
                      Next: {formatDate(followUp.nextFollowUpDate)}
                    </p>
                  )}
                </div>
              );
            },
          },
        ]}
      />
      <Modal
        open={editingInvoice !== null}
        onClose={() => setEditingInvoice(null)}
        title={
          editingInvoice
            ? `Follow-up · ${editingInvoice.number}`
            : "Invoice follow-up"
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setEditingInvoice(null)}
            >
              Cancel
            </Button>
            <Button type="submit" form="invoice-follow-up-form">
              Save details
            </Button>
          </>
        }
      >
        <form
          id="invoice-follow-up-form"
          onSubmit={saveFollowUp}
          className="space-y-4"
        >
          <Field label="Last contacted">
            <Input
              type="date"
              value={draft.lastContactedDate ?? ""}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  lastContactedDate: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Note">
            <Textarea
              rows={3}
              value={draft.note ?? ""}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  note: event.target.value,
                }))
              }
              placeholder="Record who you contacted and what they said."
            />
          </Field>
          <Field label="Promised payment date">
            <Input
              type="date"
              value={draft.promisedPaymentDate ?? ""}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  promisedPaymentDate: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Next follow-up date">
            <Input
              type="date"
              value={draft.nextFollowUpDate ?? ""}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  nextFollowUpDate: event.target.value,
                }))
              }
            />
          </Field>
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
