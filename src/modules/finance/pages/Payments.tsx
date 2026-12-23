import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarClock, Check, Plus, TriangleAlert } from "lucide-react";
import {
  Board,
  BoardToolbar,
  Button,
  Card,
  Field,
  Input,
  Modal,
  Select,
  StatCard,
  StatusPill,
  searchRows,
} from "@/components/ui";
import { useCurrentUser } from "@/core/auth/authStore";
import { daysFromToday, formatDate, formatMoney, todayStr } from "@/core/utils";
import {
  FINANCE_CURRENCIES,
  FINANCE_PAYMENT_CATEGORIES,
  isFinanceCurrency,
  useFinancePaymentOccurrences,
  useFinancePaymentPlans,
  type FinancePaymentPlan,
  type FinancePaymentRepeat,
} from "@/modules/finance/data";
import {
  createFinancePaymentPlan,
  getScheduledFinancePayments,
  markFinancePaymentPaid,
  syncFinancePaymentReminder,
  type ScheduledFinancePayment,
} from "@/modules/finance/paymentService";

type PaymentDraft = {
  payee: string;
  category: string;
  amount: string;
  currency: FinancePaymentPlan["currency"];
  dueDate: string;
  repeat: FinancePaymentRepeat;
  endDate: string;
};

const currencyOptions: {
  value: FinancePaymentPlan["currency"];
  label: string;
}[] = [
  { value: "GBP", label: "GBP - British pound" },
  { value: "INR", label: "INR - Indian rupee" },
];

const emptyPaymentDraft = (): PaymentDraft => ({
  payee: "",
  category: "Suppliers",
  amount: "",
  currency: "GBP",
  dueDate: todayStr(),
  repeat: "once",
  endDate: "",
});

const paymentStatusLabel = (status: ScheduledFinancePayment["status"]) =>
  status === "paid" ? "Paid" : status === "overdue" ? "Overdue" : "Upcoming";

const paymentStatusTone = (status: ScheduledFinancePayment["status"]) =>
  status === "paid" ? "green" : status === "overdue" ? "red" : "blue";

const paymentTotalsByCurrency = (payments: ScheduledFinancePayment[]) =>
  FINANCE_CURRENCIES.map((currency) => ({
    currency,
    amount: payments.reduce(
      (total, payment) =>
        payment.plan.currency === currency
          ? total + payment.plan.amount
          : total,
      0,
    ),
  }));

export function Payments() {
  const plans = useFinancePaymentPlans((state) => state.items);
  const paidOccurrences = useFinancePaymentOccurrences((state) => state.items);
  const user = useCurrentUser();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [draft, setDraft] = useState<PaymentDraft>(emptyPaymentDraft);
  const [formError, setFormError] = useState("");
  const [paymentToMarkPaid, setPaymentToMarkPaid] =
    useState<ScheduledFinancePayment | null>(null);
  const [paymentDate, setPaymentDate] = useState(todayStr());

  const today = todayStr();
  const scheduledPayments = useMemo(
    () =>
      getScheduledFinancePayments(
        plans.filter((plan) => isFinanceCurrency(plan.currency)),
        paidOccurrences,
        today,
      ),
    [plans, paidOccurrences, today],
  );
  const dueInSevenDays = daysFromToday(7);
  const overduePayments = scheduledPayments.filter(
    (payment) => payment.status === "overdue",
  );
  const dueSoonPayments = scheduledPayments.filter(
    (payment) =>
      payment.status === "upcoming" && payment.dueDate <= dueInSevenDays,
  );
  const dueThisMonthPayments = scheduledPayments.filter(
    (payment) =>
      payment.status !== "paid" &&
      payment.dueDate.slice(0, 7) === today.slice(0, 7),
  );
  const months = [
    ...new Set(scheduledPayments.map((payment) => payment.dueDate.slice(0, 7))),
  ]
    .sort((a, b) => b.localeCompare(a))
    .map((month) => ({
      value: month,
      label: new Intl.DateTimeFormat("en", {
        month: "long",
        year: "numeric",
      }).format(new Date(`${month}-01T00:00:00`)),
    }));
  const filteredPayments = scheduledPayments.filter(
    (payment) =>
      (!statusFilter || payment.status === statusFilter) &&
      (!categoryFilter || payment.plan.category === categoryFilter) &&
      (!monthFilter || payment.dueDate.slice(0, 7) === monthFilter),
  );

  useEffect(() => {
    for (const payment of scheduledPayments) {
      syncFinancePaymentReminder(
        payment.plan,
        payment.dueDate,
        payment.status === "paid",
      );
    }
  }, [scheduledPayments]);

  const openCreateModal = () => {
    setDraft(emptyPaymentDraft());
    setFormError("");
    setCreateModalOpen(true);
  };

  const savePaymentPlan = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payee = draft.payee.trim();
    const amount = Number(draft.amount);
    if (!payee || !Number.isFinite(amount) || amount <= 0 || !draft.dueDate) {
      setFormError(
        "Enter a payee, a due date, and an amount greater than zero.",
      );
      return;
    }
    if (
      draft.repeat === "monthly" &&
      draft.endDate &&
      draft.endDate < draft.dueDate
    ) {
      setFormError("The repeat end date must be on or after the due date.");
      return;
    }

    createFinancePaymentPlan({
      payee,
      category: draft.category,
      amount,
      currency: draft.currency,
      dueDate: draft.dueDate,
      repeat: draft.repeat,
      endDate: draft.endDate || undefined,
      ownerId: user.id,
    });
    setCreateModalOpen(false);
    setFormError("");
  };

  const openMarkPaid = (payment: ScheduledFinancePayment) => {
    setPaymentDate(todayStr());
    setPaymentToMarkPaid(payment);
  };

  const confirmPaid = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!paymentToMarkPaid) {
      throw new Error("Cannot mark payment paid: no payment is selected.");
    }
    markFinancePaymentPaid(
      paymentToMarkPaid.plan.id,
      paymentToMarkPaid.dueDate,
      paymentDate,
    );
    setPaymentToMarkPaid(null);
  };

  return (
    <div className="space-y-5">
      <Card title="Planned expenses">
        <p className="text-sm text-ink-500">
          Monthly plans show each scheduled payment through the next 12 months.
          A central reminder is set for 6 days before each due date.
        </p>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            label: "Overdue",
            payments: overduePayments,
            icon: TriangleAlert,
            tone: "red" as const,
          },
          {
            label: "Due in next 7 days",
            payments: dueSoonPayments,
            icon: CalendarClock,
            tone: "orange" as const,
          },
          {
            label: "Due this month",
            payments: dueThisMonthPayments,
            icon: CalendarClock,
            tone: "blue" as const,
          },
        ].map(({ label, payments, icon, tone }) => (
          <StatCard
            key={label}
            label={label}
            value={
              <span className="block text-sm leading-5">
                {paymentTotalsByCurrency(payments).map(({ currency, amount }) => (
                  <span key={currency} className="block">
                    <span className="text-ink-400">{currency}</span>{" "}
                    {formatMoney(amount, currency)}
                  </span>
                ))}
              </span>
            }
            hint={`${payments.length} unpaid payment${payments.length === 1 ? "" : "s"}`}
            icon={icon}
            tone={tone}
          />
        ))}
      </div>

      <BoardToolbar
        search={search}
        onSearch={setSearch}
        onNew={openCreateModal}
        newLabel="Plan payment"
      >
        <Field label="Status" className="w-32">
          <Select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            options={[
              { value: "", label: "All statuses" },
              { value: "upcoming", label: "Upcoming" },
              { value: "overdue", label: "Overdue" },
              { value: "paid", label: "Paid" },
            ]}
          />
        </Field>
        <Field label="Category" className="w-36">
          <Select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            options={[
              { value: "", label: "All categories" },
              ...FINANCE_PAYMENT_CATEGORIES.map((category) => ({
                value: category,
                label: category,
              })),
            ]}
          />
        </Field>
        <Field label="Month" className="w-36">
          <Select
            value={monthFilter}
            onChange={(event) => setMonthFilter(event.target.value)}
            options={[
              { value: "", label: "All months" },
              ...months,
            ]}
          />
        </Field>
      </BoardToolbar>
      <Board
        rows={searchRows(
          [...filteredPayments].sort((a, b) =>
            a.dueDate.localeCompare(b.dueDate),
          ),
          search,
          (payment) =>
            `${payment.plan.payee} ${payment.plan.category} ${payment.plan.repeat} ${payment.plan.currency}`,
        )}
        titleHeader="Payee"
        title={(payment) => (
          <div className="min-w-0">
            <p className="truncate">{payment.plan.payee}</p>
            <p className="text-xs font-normal text-ink-400">
              {payment.plan.category}
            </p>
          </div>
        )}
        emptyText="No planned payments yet. Add one to start tracking expenses."
        columns={[
          {
            key: "status",
            header: "Status",
            type: "custom",
            width: 100,
            render: (payment) => (
              <StatusPill
                tone={paymentStatusTone(payment.status)}
                label={paymentStatusLabel(payment.status)}
              />
            ),
          },
          {
            key: "amount",
            header: "Amount",
            type: "custom",
            width: 130,
            render: (payment) => (
              <span className="tabular-nums">
                {formatMoney(payment.plan.amount, payment.plan.currency)}
              </span>
            ),
          },
          {
            key: "dueDate",
            header: "Due date",
            type: "date",
            width: 120,
            value: (payment) => payment.dueDate,
          },
          {
            key: "repeat",
            header: "Repeat",
            type: "custom",
            width: 140,
            render: (payment) => (
              <span>
                {payment.plan.repeat === "monthly" ? "Monthly" : "One-off"}
                {payment.plan.endDate && (
                  <span className="block text-xs text-ink-400">
                    Through {formatDate(payment.plan.endDate)}
                  </span>
                )}
              </span>
            ),
          },
          {
            key: "reminder",
            header: "Reminder",
            type: "custom",
            width: 130,
            render: (payment) =>
              payment.status === "paid" ? (
                <span className="text-xs text-ink-400">Completed</span>
              ) : (
                <span className="text-xs text-ink-500">6 days before due</span>
              ),
          },
          {
            key: "paymentDate",
            header: "Paid on",
            type: "date",
            width: 120,
            value: (payment) => payment.paymentDate,
          },
          {
            key: "actions",
            header: "Actions",
            type: "custom",
            width: 130,
            render: (payment) =>
              payment.status === "paid" ? (
                <span className="text-xs text-ink-400">—</span>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Check size={14} />}
                  onClick={() => openMarkPaid(payment)}
                >
                  Mark paid
                </Button>
              ),
          },
        ]}
      />

      <Modal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Plan a payment"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setCreateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="finance-payment-form"
              icon={<Plus size={15} />}
            >
              Save payment
            </Button>
          </>
        }
      >
        <form
          id="finance-payment-form"
          onSubmit={savePaymentPlan}
          className="space-y-4"
        >
          <Field label="Payee">
            <Input
              required
              value={draft.payee}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  payee: event.target.value,
                }))
              }
              placeholder="e.g. Office rent"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select
                value={draft.category}
                options={FINANCE_PAYMENT_CATEGORIES.map((category) => ({
                  value: category,
                  label: category,
                }))}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    category: event.target.value,
                  }))
                }
              />
            </Field>
            <Field label="Repeat">
              <Select
                value={draft.repeat}
                options={[
                  { value: "once", label: "One-off" },
                  { value: "monthly", label: "Monthly" },
                ]}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    repeat: event.target.value as FinancePaymentRepeat,
                    endDate:
                      event.target.value === "monthly" ? current.endDate : "",
                  }))
                }
              />
            </Field>
          </div>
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
                options={currencyOptions}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    currency: event.target
                      .value as FinancePaymentPlan["currency"],
                  }))
                }
              />
            </Field>
          </div>
          <Field label="Due date">
            <Input
              type="date"
              required
              value={draft.dueDate}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  dueDate: event.target.value,
                }))
              }
            />
          </Field>
          {draft.repeat === "monthly" && (
            <Field label="End date (optional)">
              <Input
                type="date"
                min={draft.dueDate}
                value={draft.endDate}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    endDate: event.target.value,
                  }))
                }
              />
            </Field>
          )}
          <p className="text-xs text-ink-500">
            A payment reminder will be created 6 days before each due date.
          </p>
          {formError && (
            <p role="alert" className="text-sm text-tone-red">
              {formError}
            </p>
          )}
        </form>
      </Modal>

      <Modal
        open={paymentToMarkPaid !== null}
        onClose={() => setPaymentToMarkPaid(null)}
        title="Mark payment as paid"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setPaymentToMarkPaid(null)}
            >
              Cancel
            </Button>
            <Button type="submit" form="finance-payment-paid-form">
              Mark paid
            </Button>
          </>
        }
      >
        {paymentToMarkPaid && (
          <form
            id="finance-payment-paid-form"
            onSubmit={confirmPaid}
            className="space-y-4"
          >
            <p className="text-sm text-ink-600">
              Record{" "}
              <strong>
                {formatMoney(
                  paymentToMarkPaid.plan.amount,
                  paymentToMarkPaid.plan.currency,
                )}
              </strong>{" "}
              paid to <strong>{paymentToMarkPaid.plan.payee}</strong>. This will
              add one payment to Cash flow activity.
            </p>
            <Field label="Payment date">
              <Input
                type="date"
                required
                value={paymentDate}
                onChange={(event) => setPaymentDate(event.target.value)}
              />
            </Field>
          </form>
        )}
      </Modal>
    </div>
  );
}
