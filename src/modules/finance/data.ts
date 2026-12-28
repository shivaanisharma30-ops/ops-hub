import type { Entity, StatusOption } from "@/core/types";
import { createCollection, seedItem } from "@/core/store/createCollection";
import { daysFromToday } from "@/core/utils";

/*
 * Finance data. Owner: Kritika
 * Add cash-flow entries, daily updates, bank balances etc. here.
 */

export interface Invoice extends Entity {
  number: string;
  client: string;
  paidDate?: string;
  taxType?: InvoiceTaxType;
  taxRate?: number;
  clientId?: string;
  clientAddress?: string;
  companyName?: string;
  companyAddress?: string;
  bankName?: string;
  accountHolder?: string;
  accountNumber?: string;
  sortCode?: string;
  iban?: string;
  swiftCode?: string;
  description?: string;
  amount: number;
  currency: FinanceCurrency;
  issueDate: string;
  dueDate: string;
  status: "draft" | "sent" | "part_paid" | "paid" | "overdue" | "void";
  ownerId: string;
}

export type InvoiceTaxType = "none" | "vat" | "gst";
export const FINANCE_CURRENCIES = ["GBP", "INR"] as const;
export type FinanceCurrency = (typeof FINANCE_CURRENCIES)[number];

export const isFinanceCurrency = (currency: string): currency is FinanceCurrency =>
  FINANCE_CURRENCIES.some((supportedCurrency) => supportedCurrency === currency);

export interface FinanceClient extends Entity {
  name: string;
  address: string;
}

export interface FinanceCompanyProfile extends Entity {
  name: string;
  address: string;
  bankName?: string;
  accountHolder?: string;
  accountNumber?: string;
  sortCode?: string;
  iban?: string;
  swiftCode?: string;
}

export interface FinanceDailyEntry extends Entity {
  date: string;
  type: "receipt" | "payment";
  description: string;
  amount: number;
  currency: Invoice["currency"];
  bankProfileId: string;
  ownerId: string;
  plannedPaymentOccurrenceId?: string;
}

export type FinancePaymentRepeat = "once" | "monthly";

export interface FinancePaymentPlan extends Entity {
  payee: string;
  category: string;
  amount: number;
  currency: Invoice["currency"];
  dueDate: string;
  repeat: FinancePaymentRepeat;
  endDate?: string;
  ownerId: string;
}

export interface FinancePaymentOccurrence extends Entity {
  planId: string;
  dueDate: string;
  paymentDate: string;
  cashFlowEntryId?: string;
}

export type FinanceDailyActionStatus = "open" | "done";

export interface FinanceDailyAction {
  id: string;
  description: string;
  ownerId: string;
  dueDate: string;
  status?: FinanceDailyActionStatus;
}

export interface FinanceDailyUpdate extends Entity {
  date: string;
  headline: string;
  paymentFollowUps: string;
  upcomingPayments: string;
  issuesAndRisks: string;
  actions: FinanceDailyAction[];
  ownerId: string;
}

export interface FinanceInvoiceFollowUp extends Entity {
  invoiceId: string;
  lastContactedDate?: string;
  note?: string;
  promisedPaymentDate?: string;
  nextFollowUpDate?: string;
  ownerId: string;
}

export const INVOICE_STATUS: StatusOption[] = [
  { value: "draft", label: "Draft", tone: "gray" },
  { value: "sent", label: "Sent", tone: "blue" },
  { value: "part_paid", label: "Part paid", tone: "orange" },
  { value: "paid", label: "Paid", tone: "green" },
  { value: "overdue", label: "Overdue", tone: "red" },
  { value: "void", label: "Void", tone: "gray" },
];

export const INVOICE_TAX_BY_CURRENCY: Record<
  Invoice["currency"],
  { type: InvoiceTaxType; rate: number }
> = {
  GBP: { type: "vat", rate: 20 },
  INR: { type: "gst", rate: 18 },
};

export const invoiceTaxOptions = (
  currency: Invoice["currency"],
): { value: InvoiceTaxType; label: string }[] => {
  const tax = INVOICE_TAX_BY_CURRENCY[currency];
  return [
    { value: "none", label: "No tax" },
    ...(tax.type === "none"
      ? []
      : [
          {
            value: tax.type,
            label: `${tax.type.toUpperCase()} (${tax.rate}%)`,
          },
        ]),
  ];
};

export const invoiceTaxAmount = (
  invoice: Pick<Invoice, "amount" | "taxType" | "taxRate">,
) => {
  if (!invoice.taxType || invoice.taxType === "none") return 0;
  const rate = invoice.taxRate ?? 0;
  return (
    Math.round(((invoice.amount * rate) / 100 + Number.EPSILON) * 100) / 100
  );
};

export const invoiceTotalAmount = (
  invoice: Pick<Invoice, "amount" | "taxType" | "taxRate">,
) => invoice.amount + invoiceTaxAmount(invoice);

export const invoiceTaxLabel = (
  invoice: Pick<Invoice, "taxType" | "taxRate">,
) => {
  if (!invoice.taxType || invoice.taxType === "none") return "No tax";
  return `${invoice.taxType.toUpperCase()} (${invoice.taxRate ?? 0}%)`;
};

export const PAYMENT_FOLLOW_UP_INTERVALS = [6];
export const FINANCE_PAYMENT_CATEGORIES = [
  "Payroll",
  "Rent",
  "Utilities",
  "Suppliers",
  "Taxes",
  "Software",
  "Other",
];
export const SAMPLE_BANK_OPENING_BALANCE_GBP = 61000;

export const useInvoices = createCollection<Invoice>("finance.invoices", [
  seedItem<Invoice>({
    number: "INV-1041",
    client: "Acme Bank",
    amount: 42000,
    currency: "GBP",
    issueDate: daysFromToday(-40),
    dueDate: daysFromToday(-10),
    status: "overdue",
    ownerId: "u-kritika",
  }),
  seedItem<Invoice>({
    number: "INV-1042",
    client: "Beta Insurance",
    amount: 18500,
    currency: "GBP",
    issueDate: daysFromToday(-20),
    dueDate: daysFromToday(10),
    status: "sent",
    ownerId: "u-jinal",
  }),
  seedItem<Invoice>({
    number: "INV-1043",
    client: "Gamma Capital",
    amount: 26000,
    currency: "GBP",
    issueDate: daysFromToday(-5),
    dueDate: daysFromToday(25),
    status: "sent",
    ownerId: "u-kritika",
  }),
  seedItem<Invoice>({
    number: "INV-1038",
    client: "Delta Re",
    amount: 9800,
    currency: "GBP",
    issueDate: daysFromToday(-60),
    dueDate: daysFromToday(-30),
    status: "paid",
    ownerId: "u-jinal",
  }),
]);

export const useFinanceClients = createCollection<FinanceClient>(
  "finance.clients",
  [
    seedItem<FinanceClient>({
      name: "abc ltd",
      address: "edinburgh, uk",
    }),
  ],
);

export const useFinanceCompanyProfile = createCollection<FinanceCompanyProfile>(
  "finance.company-profile",
  [
    seedItem<FinanceCompanyProfile>({
      name: "xyz ltd",
      address: "london, uk\nZIP code-6709",
    }),
  ],
);

export const useFinanceDailyEntries = createCollection<FinanceDailyEntry>(
  "finance.daily-entries",
);

export const useFinancePaymentPlans = createCollection<FinancePaymentPlan>(
  "finance.payment-plans",
);

export const useFinancePaymentOccurrences =
  createCollection<FinancePaymentOccurrence>("finance.payment-occurrences");

export const useFinanceDailyUpdates = createCollection<FinanceDailyUpdate>(
  "finance.daily-updates",
);

export const useFinanceInvoiceFollowUps =
  createCollection<FinanceInvoiceFollowUp>("finance.invoice-follow-ups");
