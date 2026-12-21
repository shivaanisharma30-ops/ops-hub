import { useEffect, useState } from "react";
import { CalendarClock, TriangleAlert } from "lucide-react";
import {
  Board,
  BoardToolbar,
  Card,
  StatCard,
  StatusPill,
  searchRows,
} from "@/components/ui";
import { useReminders } from "@/core/reminders/reminderStore";
import { daysUntil, formatMoney } from "@/core/utils";
import {
  INVOICE_STATUS,
  invoiceTotalAmount,
  useInvoices,
  type Invoice,
} from "@/modules/finance/data";
import { syncInvoicePaymentReminder } from "@/modules/finance/reminders";

const invoiceLink = (invoice: Invoice) => `/finance/invoices#${invoice.id}`;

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
  const reminders = useReminders((state) => state.items);
  const [query, setQuery] = useState("");

  const sentInvoices = [...invoices]
    .filter((invoice) => invoice.status === "sent")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdueCount = sentInvoices.filter(
    (invoice) => daysUntil(invoice.dueDate) < 0,
  ).length;
  const dueSoonCount = sentInvoices.filter((invoice) => {
    const days = daysUntil(invoice.dueDate);
    return days >= 0 && days <= 6;
  }).length;

  useEffect(() => {
    for (const invoice of invoices) {
      syncInvoicePaymentReminder(invoice);
    }
  }, [invoices, reminders]);

  const hasOpenReminder = (invoice: Invoice) =>
    reminders.some(
      (reminder) =>
        reminder.link === invoiceLink(invoice) && reminder.status === "open",
    );

  return (
    <div className="space-y-5">
      <Card title="Invoice-linked follow-ups">
        <p className="text-sm text-ink-500">
          Only sent invoices appear here. Their due dates stay linked to the
          Invoices tab, and an automatic payment reminder is scheduled 6 days
          before each due date.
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
          sentInvoices,
          query,
          (invoice) => invoice.number + invoice.client,
        )}
        titleHeader="Invoice"
        title={(invoice) => `${invoice.number} · ${invoice.client}`}
        emptyText="No sent invoices need follow-up."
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
        ]}
      />
    </div>
  );
}
