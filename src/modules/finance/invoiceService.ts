import { useReminders } from "@/core/reminders/reminderStore";
import { todayStr } from "@/core/utils";
import { syncInvoicePaymentReminder } from "@/modules/finance/reminders";
import { useInvoices, type Invoice } from "@/modules/finance/data";

export type DraftInvoicePatch = Partial<
  Pick<
    Invoice,
    | "clientId"
    | "client"
    | "clientAddress"
    | "description"
    | "amount"
    | "currency"
    | "taxType"
    | "taxRate"
    | "issueDate"
    | "dueDate"
    | "status"
  >
>;

const getInvoice = (invoiceId: string) => {
  const invoice = useInvoices
    .getState()
    .items.find((item) => item.id === invoiceId);
  if (!invoice) {
    throw new Error(`Invoice ${invoiceId} does not exist.`);
  }
  return invoice;
};

const reminderLink = (invoiceId: string) => `/finance/invoices#${invoiceId}`;

const removeInvoiceReminders = (invoiceId: string) => {
  for (const reminder of useReminders
    .getState()
    .items.filter((item) => item.link === reminderLink(invoiceId))) {
    useReminders.getState().remove(reminder.id);
  }
};

export const updateDraftInvoice = (
  invoiceId: string,
  patch: DraftInvoicePatch,
) => {
  const invoice = getInvoice(invoiceId);
  if (invoice.status !== "draft") {
    throw new Error("Only draft invoices can be edited.");
  }
  if (patch.status === "void") {
    throw new Error("Only sent or overdue invoices can be voided.");
  }

  const invoicePatch: Partial<Invoice> = { ...patch };
  if (patch.status === "paid") invoicePatch.paidDate = todayStr();

  useInvoices.getState().update(invoiceId, invoicePatch);
  syncInvoicePaymentReminder({ ...invoice, ...invoicePatch });
};

export const setInvoiceStatus = (
  invoiceId: string,
  status: Invoice["status"],
) => {
  const invoice = getInvoice(invoiceId);
  if (invoice.status === status) return;
  if (
    status === "void" ||
    invoice.status === "paid" ||
    invoice.status === "void" ||
    (status === "draft" && invoice.status !== "draft")
  ) {
    throw new Error("This invoice status change is not allowed.");
  }

  const patch: Partial<Invoice> = {
    status,
    ...(status === "paid" ? { paidDate: todayStr() } : {}),
  };
  useInvoices.getState().update(invoiceId, patch);
  syncInvoicePaymentReminder({ ...invoice, ...patch });
};

export const deleteDraftInvoice = (invoiceId: string) => {
  const invoice = getInvoice(invoiceId);
  if (invoice.status !== "draft") {
    throw new Error("Only draft invoices can be deleted.");
  }

  useInvoices.getState().remove(invoiceId);
  removeInvoiceReminders(invoiceId);
};

export const voidInvoiceRecord = (invoiceId: string) => {
  const invoice = getInvoice(invoiceId);
  if (invoice.status !== "sent" && invoice.status !== "overdue") {
    throw new Error("Only sent or overdue invoices can be voided.");
  }

  useInvoices.getState().update(invoiceId, { status: "void" });
  removeInvoiceReminders(invoiceId);
};
