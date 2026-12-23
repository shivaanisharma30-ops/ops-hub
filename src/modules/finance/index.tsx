import { PoundSterling } from "lucide-react";
import { defineModule } from "@/core/registry";
import { formatMoney } from "@/core/utils";
import { invoiceTotalAmount, useInvoices } from "@/modules/finance/data";
import { CashFlow } from "@/modules/finance/pages/CashFlow";
import { DailyUpdate } from "@/modules/finance/pages/DailyUpdate";
import { FinanceOverview } from "@/modules/finance/pages/FinanceOverview";
import { Invoices } from "@/modules/finance/pages/Invoices";
import { MonthlyCashFlow } from "@/modules/finance/pages/MonthlyCashFlow";
import { Payments } from "@/modules/finance/pages/Payments";
import { PaymentFollowUps } from "@/modules/finance/pages/PaymentFollowUps";

export default defineModule({
  id: "finance",
  name: "Finance",
  description:
    "Cash flow, planned payments, daily updates, invoices and payment follow-ups",
  icon: PoundSterling,
  tone: "green",
  owner: "Kritika",
  section: "Departments",
  pages: [
    { path: "", label: "Overview", element: FinanceOverview },
    { path: "invoices", label: "Invoices", element: Invoices },
    {
      path: "cashflow",
      label: "Cash flow",
      element: CashFlow,
    },
    {
      path: "monthly-cashflow",
      label: "12-month trend",
      element: MonthlyCashFlow,
    },
    {
      path: "payments",
      label: "Payments",
      element: Payments,
    },
    {
      path: "daily",
      label: "Daily update",
      element: DailyUpdate,
    },
    {
      path: "collections",
      label: "Payment follow-ups",
      element: PaymentFollowUps,
    },
  ],
  permissions: {
    finance: ["finance.*"],
    management: ["finance.view"],
  },
  HomeWidget: () => {
    const unpaid = useInvoices((s) => s.items).filter(
      (i) => i.status !== "paid" && i.status !== "void",
    );
    return (
      <p className="text-sm text-ink-500">
        <span className="text-2xl font-semibold text-ink-900">
          {formatMoney(
            unpaid.reduce(
              (sum, invoice) => sum + invoiceTotalAmount(invoice),
              0,
            ),
          )}
        </span>{" "}
        outstanding
      </p>
    );
  },
});
