import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Card, Field, Select, StatCard } from "@/components/ui";
import { formatMoney } from "@/core/utils";
import {
  FINANCE_CURRENCIES,
  isFinanceCurrency,
  invoiceTotalAmount,
  useFinanceDailyEntries,
  useFinancePaymentOccurrences,
  useFinancePaymentPlans,
  useInvoices,
  type Invoice,
} from "@/modules/finance/data";

type CashFlowType = "receipt" | "payment";

type MonthlyTransaction = {
  date: string;
  type: CashFlowType;
  amount: number;
  currency: Invoice["currency"];
};

const currencyOptions = FINANCE_CURRENCIES.map((currency) => ({
  value: currency,
  label: currency,
}));

const monthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const monthLabel = (date: Date) =>
  new Intl.DateTimeFormat("en", { month: "short", year: "2-digit" }).format(
    date,
  );

export function MonthlyCashFlow() {
  const entries = useFinanceDailyEntries((state) => state.items);
  const paymentPlans = useFinancePaymentPlans((state) => state.items);
  const paidPaymentOccurrences = useFinancePaymentOccurrences(
    (state) => state.items,
  );
  const invoices = useInvoices((state) => state.items);
  const [currency, setCurrency] = useState<Invoice["currency"]>("GBP");
  const unsupportedPaymentPlanIds = new Set(
    paymentPlans
      .filter((plan) => !isFinanceCurrency(plan.currency))
      .map((plan) => plan.id),
  );
  const plansById = new Map(
    paymentPlans
      .filter((plan) => isFinanceCurrency(plan.currency))
      .map((plan) => [plan.id, plan]),
  );
  const plannedPaymentTransactions: MonthlyTransaction[] =
    paidPaymentOccurrences
      .filter(
        (occurrence) => !unsupportedPaymentPlanIds.has(occurrence.planId),
      )
      .map((occurrence) => {
        const plan = plansById.get(occurrence.planId);
        if (!plan) {
          throw new Error(
            `Payment plan ${occurrence.planId} for a paid payment is missing.`,
          );
        }
        return {
          date: occurrence.paymentDate,
          type: "payment",
          amount: plan.amount,
          currency: plan.currency,
        };
      });

  const transactions: MonthlyTransaction[] = [
    ...entries
      .filter(
        (entry) =>
          !entry.plannedPaymentOccurrenceId &&
          isFinanceCurrency(entry.currency),
      )
      .map((entry) => ({
        date: entry.date,
        type: entry.type,
        amount: entry.amount,
        currency: entry.currency,
      })),
    ...plannedPaymentTransactions,
    ...invoices
      .filter(
        (invoice) =>
          invoice.status === "paid" && isFinanceCurrency(invoice.currency),
      )
      .map((invoice) => ({
        date: invoice.paidDate ?? invoice.updatedAt.slice(0, 10),
        type: "receipt" as const,
        amount: invoiceTotalAmount(invoice),
        currency: invoice.currency,
      })),
  ].filter((transaction) => transaction.currency === currency);

  const now = new Date();
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 11 + index, 1);
    return {
      key: monthKey(date),
      label: monthLabel(date),
      receipts: 0,
      payments: 0,
    };
  });
  const totalsByMonth = new Map(months.map((month) => [month.key, month]));

  for (const transaction of transactions) {
    const month = totalsByMonth.get(transaction.date.slice(0, 7));
    if (!month) continue;
    if (transaction.type === "receipt") month.receipts += transaction.amount;
    else month.payments += transaction.amount;
  }

  const maxAmount = Math.max(
    ...months.flatMap((month) => [month.receipts, month.payments]),
  );
  const receiptTotal = months.reduce(
    (total, month) => total + month.receipts,
    0,
  );
  const paymentTotal = months.reduce(
    (total, month) => total + month.payments,
    0,
  );
  const barHeight = (amount: number) =>
    amount === 0 ? "0%" : `${Math.max(2, (amount / maxAmount) * 100)}%`;

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-ink-900">
            Monthly receipts and payments
          </h2>
          <p className="text-sm text-ink-500">
            Compare the last 12 months. Paid invoices are included as receipts,
            and planned payments marked Paid are included as payments on their
            payment dates. Currencies are shown separately.
          </p>
        </div>
        <Field label="Currency" className="w-36">
          <Select
            value={currency}
            onChange={(event) =>
              setCurrency(event.target.value as Invoice["currency"])
            }
            options={currencyOptions}
          />
        </Field>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          label="Receipts · last 12 months"
          value={formatMoney(receiptTotal, currency)}
          icon={ArrowDownLeft}
          tone="green"
        />
        <StatCard
          label="Payments · last 12 months"
          value={formatMoney(paymentTotal, currency)}
          icon={ArrowUpRight}
          tone="orange"
        />
      </div>

      <Card title={`Monthly totals · ${currency}`}>
        <div className="mb-4 flex flex-wrap gap-4 text-sm text-ink-600">
          <span className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-3 rounded-sm bg-tone-green"
            />
            Receipts
          </span>
          <span className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-3 rounded-sm bg-tone-orange"
            />
            Payments
          </span>
        </div>
        <div className="overflow-x-auto">
          <div className="grid min-w-[720px] grid-cols-12 gap-2">
            {months.map((month) => (
              <div
                key={month.key}
                role="group"
                aria-label={`${month.label}: receipts ${formatMoney(month.receipts, currency)}, payments ${formatMoney(month.payments, currency)}`}
                className="flex flex-col items-center gap-2"
              >
                <div className="flex h-36 items-end justify-center gap-1 border-b border-line pb-1">
                  <div
                    aria-hidden="true"
                    title={`Receipts: ${formatMoney(month.receipts, currency)}`}
                    className="w-3 rounded-t-sm bg-tone-green"
                    style={{ height: barHeight(month.receipts) }}
                  />
                  <div
                    aria-hidden="true"
                    title={`Payments: ${formatMoney(month.payments, currency)}`}
                    className="w-3 rounded-t-sm bg-tone-orange"
                    style={{ height: barHeight(month.payments) }}
                  />
                </div>
                <span className="whitespace-nowrap text-xs text-ink-500">
                  {month.label}
                </span>
              </div>
            ))}
          </div>
        </div>
        {maxAmount === 0 && (
          <p className="mt-4 text-sm text-ink-500">
            No receipts or payments recorded in the last 12 months for{" "}
            {currency}.
          </p>
        )}
      </Card>
    </div>
  );
}
