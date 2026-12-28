import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Download, Eye, Plus, Settings } from "lucide-react";
import {
  Badge,
  Board,
  BoardToolbar,
  Button,
  Field,
  Input,
  Modal,
  Select,
  searchRows,
} from "@/components/ui";
import { useReminders } from "@/core/reminders/reminderStore";
import { formatDate, formatMoney } from "@/core/utils";
import { GenerateInvoice } from "@/modules/finance/pages/GenerateInvoice";
import {
  deleteDraftInvoice,
  setInvoiceStatus,
  updateDraftInvoice,
  voidInvoiceRecord,
} from "@/modules/finance/invoiceService";
import {
  isFinanceCurrency,
  INVOICE_TAX_BY_CURRENCY,
  INVOICE_STATUS,
  invoiceTaxAmount,
  invoiceTaxLabel,
  invoiceTaxOptions,
  invoiceTotalAmount,
  useFinanceClients,
  useFinanceCompanyProfile,
  useInvoices,
  type Invoice,
  type InvoiceTaxType,
} from "@/modules/finance/data";
import { syncInvoicePaymentReminder } from "@/modules/finance/reminders";

interface InvoiceEditDraft {
  clientId: string;
  description: string;
  amount: number;
  currency: Invoice["currency"];
  taxType: InvoiceTaxType;
  taxRate: number;
  issueDate: string;
  dueDate: string;
  status: Invoice["status"];
}

/**
 * EXAMPLE PAGE: Invoice due-date monitor.
 * Kritika: shows the pattern for a board AND how to push a deadline into the
 * central Reminders system (so it appears on the bell + Home + Reminders page).
 */
export function Invoices() {
  const items = useInvoices((s) => s.items);
  const reminders = useReminders((s) => s.items);
  const clients = useFinanceClients((s) => s.items);
  const companyProfile = useFinanceCompanyProfile((s) => s.items[0]);
  const [q, setQ] = useState("");
  const [invoiceScreen, setInvoiceScreen] = useState<
    "list" | "create" | "settings"
  >("list");
  const [viewingInvoice, setViewingInvoice] = useState<Invoice | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [deletingInvoice, setDeletingInvoice] = useState<Invoice | null>(null);
  const [voidingInvoice, setVoidingInvoice] = useState<Invoice | null>(null);
  const [editDraft, setEditDraft] = useState<InvoiceEditDraft | null>(null);
  const [downloadError, setDownloadError] = useState("");
  const selectedEditClient = clients.find(
    (client) => client.id === editDraft?.clientId,
  );
  const invoiceBankDetails = (invoice: Invoice) =>
    [
      {
        label: "Bank name",
        value: invoice.bankName ?? companyProfile?.bankName,
      },
      {
        label: "Account name",
        value: invoice.accountHolder ?? companyProfile?.accountHolder,
      },
      {
        label: "Account number",
        value: invoice.accountNumber ?? companyProfile?.accountNumber,
      },
      {
        label: "Sort code",
        value: invoice.sortCode ?? companyProfile?.sortCode,
      },
      { label: "IBAN", value: invoice.iban ?? companyProfile?.iban },
      {
        label: "SWIFT/BIC",
        value: invoice.swiftCode ?? companyProfile?.swiftCode,
      },
    ].filter((detail) => detail.value?.trim());

  const hasReminder = (inv: Invoice) =>
    reminders.some(
      (r) => r.link === `/finance/invoices#${inv.id}` && r.status === "open",
    );
  useEffect(() => {
    for (const invoice of items.filter((item) =>
      isFinanceCurrency(item.currency),
    )) {
      syncInvoicePaymentReminder(invoice);
    }
  }, [items, reminders]);

  const downloadInvoice = (invoice: Invoice) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setDownloadError(
        "The invoice could not open for download. Allow pop-ups and try again.",
      );
      return;
    }

    const escapeHtml = (value: string) =>
      value.replace(
        /[&<>"']/g,
        (character) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[character] ?? character,
      );
    const status =
      INVOICE_STATUS.find((option) => option.value === invoice.status)?.label ??
      invoice.status;
    const text = (value: string) => escapeHtml(value).replace(/\n/g, "<br>");
    const bankDetails = invoiceBankDetails(invoice);
    const taxAmount = invoiceTaxAmount(invoice);
    const totalAmount = invoiceTotalAmount(invoice);
    const taxLabel = invoiceTaxLabel(invoice);
    const bankDetailsHtml = bankDetails.length
      ? bankDetails
          .map(
            ({ label, value }) =>
              `<div><span>${label}</span><strong>${text(value ?? "")}</strong></div>`,
          )
          .join("")
      : "<p>Bank transfer details have not been added.</p>";

    printWindow.onafterprint = () => printWindow.close();
    printWindow.document.open();
    printWindow.document.write(`<!doctype html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <title>Invoice ${escapeHtml(invoice.number)}</title>
          <style>
            @page { size: A4; margin: 18mm; }
            * { box-sizing: border-box; }
            body { color: black; font: 14px Arial, sans-serif; line-height: 1.5; }
            .header, .row, .total { display: flex; justify-content: space-between; gap: 24px; }
            .header { border-bottom: 1px solid gray; padding-bottom: 24px; }
            .right { text-align: right; }
            .label { color: dimgray; font-size: 11px; font-weight: bold; text-transform: uppercase; }
            .name { font-size: 20px; font-weight: bold; }
            .number { font-size: 26px; font-weight: bold; }
            .details { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 12px; margin: 24px 0; }
            .detail { background: whitesmoke; padding: 14px; }
            .description { border: 1px solid gray; margin-top: 24px; }
            .row { padding: 12px; }
            .row.head { background: whitesmoke; font-weight: bold; }
            .total { margin: 20px 0 0 auto; max-width: 260px; padding: 12px 0; }
            .amount { border-top: 1px solid gray; font-size: 18px; font-weight: bold; }
            .bank { border-top: 1px solid gray; margin-top: 24px; padding-top: 16px; }
            .bank-grid { display: grid; gap: 8px 24px; grid-template-columns: 1fr 1fr; margin-top: 10px; }
            .bank-grid div { display: flex; justify-content: space-between; gap: 12px; }
            .footer { border-top: 1px solid gray; color: dimgray; font-size: 12px; margin-top: 24px; padding-top: 12px; }
            @media print { body { print-color-adjust: exact; } }
          </style>
        </head>
        <body>
          <header class="header">
            <div>
              <div class="label">From</div>
              <div class="name">${text(invoice.companyName || companyProfile?.name || "Company")}</div>
              <div>${text(invoice.companyAddress || "Company address not recorded on this invoice.")}</div>
            </div>
            <div class="right">
              <div class="label">Invoice</div>
              <div class="number">${escapeHtml(invoice.number)}</div>
              <div>${escapeHtml(status)}</div>
            </div>
          </header>
          <section class="details">
            <div class="detail">
              <div class="label">Bill to</div>
              <strong>${text(invoice.client)}</strong><br>
              ${text(invoice.clientAddress || "Client address not recorded on this invoice.")}
            </div>
            <div class="detail">
              <div class="label">Issue date</div>
              ${escapeHtml(formatDate(invoice.issueDate))}
            </div>
            <div class="detail">
              <div class="label">Payment due</div>
              ${escapeHtml(formatDate(invoice.dueDate))}
            </div>
          </section>
          <section class="description">
            <div class="row head"><span>Description</span><span>Subtotal</span></div>
            <div class="row">
              <span>${text(invoice.description || "—")}</span>
              <span>${escapeHtml(formatMoney(invoice.amount, invoice.currency))}</span>
            </div>
          </section>
          <div class="total"><span>Subtotal</span><strong>${escapeHtml(formatMoney(invoice.amount, invoice.currency))}</strong></div>
          <div class="total"><span>${escapeHtml(taxLabel)}</span><strong>${escapeHtml(formatMoney(taxAmount, invoice.currency))}</strong></div>
          <div class="total"><span>Total including tax</span><strong>${escapeHtml(formatMoney(totalAmount, invoice.currency))}</strong></div>
          <div class="total amount"><span>Amount due</span><strong>${escapeHtml(formatMoney(totalAmount, invoice.currency))}</strong></div>
          <section class="bank">
            <div class="label">Bank transfer details</div>
            <div class="bank-grid">${bankDetailsHtml}</div>
          </section>
          <footer class="footer">Please arrange payment by the due date shown above.</footer>
        </body>
      </html>`);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 250);
    setDownloadError("");
  };

  const openEdit = (invoice: Invoice) => {
    if (invoice.status !== "draft") {
      throw new Error("Only draft invoices can be edited.");
    }

    setEditingInvoice(invoice);
    setEditDraft({
      clientId: invoice.clientId ?? "",
      description: invoice.description ?? "",
      amount: invoice.amount,
      currency: invoice.currency,
      taxType: invoice.taxType ?? "none",
      taxRate: invoice.taxRate ?? 0,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      status: invoice.status,
    });
  };

  const closeEdit = () => {
    setEditingInvoice(null);
    setEditDraft(null);
  };

  const deleteInvoice = () => {
    if (!deletingInvoice) {
      throw new Error("Cannot delete invoice: no invoice is selected.");
    }

    deleteDraftInvoice(deletingInvoice.id);
    setDeletingInvoice(null);
  };

  const voidSelectedInvoice = () => {
    if (!voidingInvoice) {
      throw new Error("Cannot void invoice: no invoice is selected.");
    }

    voidInvoiceRecord(voidingInvoice.id);
    setVoidingInvoice(null);
  };

  const saveEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingInvoice || !editDraft) {
      throw new Error(
        "Cannot save invoice: edit form is missing its invoice data.",
      );
    }

    const client = clients.find((item) => item.id === editDraft.clientId);
    updateDraftInvoice(editingInvoice.id, {
      description: editDraft.description.trim(),
      amount: editDraft.amount,
      currency: editDraft.currency,
      taxType: editDraft.taxType,
      taxRate: editDraft.taxRate,
      issueDate: editDraft.issueDate,
      dueDate: editDraft.dueDate,
      status: editDraft.status,
      ...(client &&
      (client.id !== editingInvoice.clientId || !editingInvoice.clientAddress)
        ? {
            clientId: client.id,
            client: client.name,
            clientAddress: client.address,
          }
        : {}),
    });
    closeEdit();
  };

  return invoiceScreen !== "list" ? (
    <div className="space-y-4">
      <button
        type="button"
        className="inline-flex items-center gap-2 text-sm font-medium text-brand-600 hover:underline"
        onClick={() => setInvoiceScreen("list")}
      >
        <ArrowLeft size={16} />
        Back to invoices
      </button>
      <GenerateInvoice
        mode={invoiceScreen === "settings" ? "settings" : "invoice"}
      />
    </div>
  ) : (
    <>
      <BoardToolbar search={q} onSearch={setQ}>
        <Button
          variant="secondary"
          icon={<Settings size={16} />}
          onClick={() => setInvoiceScreen("settings")}
        >
          Invoice settings
        </Button>
        <Button
          icon={<Plus size={16} />}
          onClick={() => setInvoiceScreen("create")}
        >
          New invoice
        </Button>
      </BoardToolbar>
      {downloadError && (
        <p role="alert" className="text-sm text-tone-red">
          {downloadError}
        </p>
      )}
      <div className="[&_th:first-child]:sticky [&_th:first-child]:left-0 [&_th:first-child]:z-20 [&_th:first-child]:bg-surface [&_td:first-child]:sticky [&_td:first-child]:left-0 [&_td:first-child]:z-10 [&_td:first-child]:bg-surface [&_th:last-child]:sticky [&_th:last-child]:right-0 [&_th:last-child]:z-20 [&_th:last-child]:bg-surface [&_td:last-child]:sticky [&_td:last-child]:right-0 [&_td:last-child]:z-10 [&_td:last-child]:bg-surface">
        <Board
          rows={searchRows(
            items.filter((invoice) => isFinanceCurrency(invoice.currency)),
            q,
            (i) => i.number + i.client,
          )}
          titleHeader="Invoice"
          title={(i) => `${i.number} · ${i.client}`}
          columns={[
            {
              key: "status",
              header: "Status",
              type: "custom",
              width: 82,
              render: (invoice) => {
                const status = INVOICE_STATUS.find(
                  (option) => option.value === invoice.status,
                );
                if (invoice.status === "paid" || invoice.status === "void") {
                  return (
                    <Badge tone={status?.tone ?? "gray"}>
                      {status?.label ?? invoice.status}
                    </Badge>
                  );
                }

                return (
                  <Select
                    value={invoice.status}
                    options={INVOICE_STATUS.filter(
                      ({ value }) =>
                        value !== "void" &&
                        (invoice.status === "draft" || value !== "draft"),
                    ).map(({ value, label }) => ({ value, label }))}
                    className="px-1 py-1 text-xs"
                    onChange={(event) =>
                      setInvoiceStatus(
                        invoice.id,
                        event.target.value as Invoice["status"],
                      )
                    }
                  />
                );
              },
            },
            {
              key: "amount",
              header: "Total",
              type: "currency",
              width: 82,
              value: (i) => invoiceTotalAmount(i),
            },
            {
              key: "due",
              header: "Due",
              type: "date",
              width: 88,
              value: (i) =>
                i.status === "paid" || i.status === "void"
                  ? undefined
                  : i.dueDate,
            },
            {
              key: "issued",
              header: "Issued",
              type: "date",
              width: 88,
              noOverdue: true,
              value: (i) => i.issueDate,
            },
            {
              key: "owner",
              header: "Owner",
              type: "person",
              width: 86,
              value: (i) => i.ownerId,
            },
            {
              key: "remind",
              header: "Reminder",
              type: "custom",
              width: 104,
              render: (i) =>
                i.status !== "sent" ? null : hasReminder(i) ? (
                  <span className="text-xs text-tone-green">
                    6-day reminder scheduled
                  </span>
                ) : (
                  <span className="text-xs text-ink-400">
                    Scheduling reminder
                  </span>
                ),
            },
            {
              key: "actions",
              header: "Actions",
              type: "custom",
              width: 124,
              render: (invoice) => {
                const actions = [
                  ...(invoice.status === "draft"
                    ? [{ value: "edit", label: "Edit" }]
                    : []),
                  { value: "download", label: "Download PDF" },
                  ...(invoice.status === "draft"
                    ? [{ value: "delete", label: "Delete" }]
                    : []),
                  ...(invoice.status === "sent" || invoice.status === "overdue"
                    ? [{ value: "void", label: "Void" }]
                    : []),
                ];

                return (
                  <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Eye size={14} />}
                      aria-label={`View invoice ${invoice.number}`}
                      onClick={() => setViewingInvoice(invoice)}
                    >
                      View
                    </Button>
                    <Select
                      aria-label={`More actions for invoice ${invoice.number}`}
                      value=""
                      placeholder="⋯"
                      options={actions}
                      className="h-8 w-9 appearance-none px-1 py-0 text-center"
                      onChange={(event) => {
                        if (!event.target.value) return;
                        switch (event.target.value) {
                          case "edit":
                            openEdit(invoice);
                            break;
                          case "download":
                            downloadInvoice(invoice);
                            break;
                          case "delete":
                            setDeletingInvoice(invoice);
                            break;
                          case "void":
                            setVoidingInvoice(invoice);
                            break;
                          default:
                            throw new Error(
                              `Unsupported invoice action: ${event.target.value}`,
                            );
                        }
                      }}
                    />
                  </div>
                );
              },
            },
          ]}
        />
      </div>

      <Modal
        open={viewingInvoice !== null}
        onClose={() => setViewingInvoice(null)}
        title={
          viewingInvoice ? `Invoice ${viewingInvoice.number}` : "View invoice"
        }
        width="max-w-3xl"
        footer={
          <>
            <Button
              variant="secondary"
              icon={<Download size={14} />}
              onClick={() => viewingInvoice && downloadInvoice(viewingInvoice)}
            >
              Download PDF
            </Button>
            <Button variant="secondary" onClick={() => setViewingInvoice(null)}>
              Close
            </Button>
          </>
        }
      >
        {viewingInvoice && (
          <div className="space-y-6 rounded-lg border border-line bg-surface p-5 sm:p-8">
            <header className="flex flex-col justify-between gap-5 border-b border-line pb-6 sm:flex-row">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                  From
                </p>
                <h3 className="mt-1 text-xl font-semibold text-ink-900">
                  {viewingInvoice.companyName ||
                    companyProfile?.name ||
                    "Company"}
                </h3>
                <p className="mt-1 whitespace-pre-line text-sm text-ink-500">
                  {viewingInvoice.companyAddress ||
                    "Company address not recorded on this invoice."}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                  Invoice
                </p>
                <p className="mt-1 text-2xl font-semibold text-ink-900">
                  {viewingInvoice.number}
                </p>
                <Badge
                  tone={
                    INVOICE_STATUS.find(
                      (status) => status.value === viewingInvoice.status,
                    )?.tone ?? "gray"
                  }
                >
                  {INVOICE_STATUS.find(
                    (status) => status.value === viewingInvoice.status,
                  )?.label ?? viewingInvoice.status}
                </Badge>
              </div>
            </header>

            <section className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-canvas p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                  Bill to
                </p>
                <p className="mt-2 text-sm font-semibold text-ink-900">
                  {viewingInvoice.client}
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-ink-500">
                  {viewingInvoice.clientAddress ||
                    "Client address not recorded on this invoice."}
                </p>
              </div>
              <div className="rounded-lg bg-canvas p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                  Issue date
                </p>
                <p className="mt-2 text-sm font-medium text-ink-900">
                  {formatDate(viewingInvoice.issueDate)}
                </p>
              </div>
              <div className="rounded-lg bg-canvas p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                  Payment due
                </p>
                <p className="mt-2 text-sm font-medium text-ink-900">
                  {formatDate(viewingInvoice.dueDate)}
                </p>
              </div>
            </section>

            <div className="overflow-hidden rounded-lg border border-line">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 bg-canvas px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-500">
                <span>Description</span>
                <span className="text-right">Subtotal</span>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 px-4 py-4 text-sm">
                <span className="text-ink-700">
                  {viewingInvoice.description || "—"}
                </span>
                <span className="text-right font-medium text-ink-900">
                  {formatMoney(viewingInvoice.amount, viewingInvoice.currency)}
                </span>
              </div>
            </div>

            <div className="ml-auto max-w-xs space-y-3">
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-ink-500">Subtotal</span>
                <span className="font-medium text-ink-900">
                  {formatMoney(viewingInvoice.amount, viewingInvoice.currency)}
                </span>
              </div>
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-ink-500">
                  {invoiceTaxLabel(viewingInvoice)}
                </span>
                <span className="font-medium text-ink-900">
                  {formatMoney(
                    invoiceTaxAmount(viewingInvoice),
                    viewingInvoice.currency,
                  )}
                </span>
              </div>
              <div className="flex justify-between gap-4 border-t border-line pt-3 text-sm">
                <span className="font-semibold text-ink-900">
                  Total including tax
                </span>
                <span className="font-semibold text-ink-900">
                  {formatMoney(
                    invoiceTotalAmount(viewingInvoice),
                    viewingInvoice.currency,
                  )}
                </span>
              </div>
              <div className="flex justify-between gap-4 border-t border-line pt-3">
                <span className="font-semibold text-ink-900">Amount due</span>
                <span className="text-lg font-semibold text-ink-900">
                  {formatMoney(
                    invoiceTotalAmount(viewingInvoice),
                    viewingInvoice.currency,
                  )}
                </span>
              </div>
            </div>

            <section className="space-y-2 border-t border-line pt-4">
              <h3 className="text-sm font-semibold text-ink-900">
                Bank transfer details
              </h3>
              {invoiceBankDetails(viewingInvoice).length > 0 ? (
                <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  {invoiceBankDetails(viewingInvoice).map((detail) => (
                    <div
                      key={detail.label}
                      className="flex justify-between gap-3"
                    >
                      <dt className="text-ink-500">{detail.label}</dt>
                      <dd className="text-right font-medium text-ink-900">
                        {detail.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-ink-500">
                  Bank transfer details have not been added.
                </p>
              )}
            </section>
          </div>
        )}
      </Modal>

      <Modal
        open={deletingInvoice !== null}
        onClose={() => setDeletingInvoice(null)}
        title="Delete invoice?"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeletingInvoice(null)}
            >
              Cancel
            </Button>
            <Button variant="danger" onClick={deleteInvoice}>
              Delete invoice
            </Button>
          </>
        }
      >
        {deletingInvoice && (
          <div className="space-y-2 text-sm text-ink-600">
            <p>
              Delete <strong>{deletingInvoice.number}</strong> for{" "}
              <strong>{deletingInvoice.client}</strong>? This cannot be undone.
            </p>
            <p>
              Any payment reminders linked to this invoice will also be deleted.
            </p>
          </div>
        )}
      </Modal>

      <Modal
        open={voidingInvoice !== null}
        onClose={() => setVoidingInvoice(null)}
        title="Void invoice?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setVoidingInvoice(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={voidSelectedInvoice}>
              Void invoice
            </Button>
          </>
        }
      >
        {voidingInvoice && (
          <div className="space-y-2 text-sm text-ink-600">
            <p>
              Void <strong>{voidingInvoice.number}</strong> for{" "}
              <strong>{voidingInvoice.client}</strong>?
            </p>
            <p>
              The invoice and its number will remain in your records. It will be
              excluded from outstanding totals and active payment reminders.
            </p>
          </div>
        )}
      </Modal>

      <Modal
        open={editingInvoice !== null && editDraft !== null}
        onClose={closeEdit}
        title={
          editingInvoice
            ? `Edit invoice ${editingInvoice.number}`
            : "Edit invoice"
        }
        footer={
          <>
            <Button variant="secondary" onClick={closeEdit}>
              Cancel
            </Button>
            <Button type="submit" form="edit-invoice-form">
              Save changes
            </Button>
          </>
        }
      >
        {editingInvoice && editDraft && (
          <form id="edit-invoice-form" onSubmit={saveEdit}>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Invoice number">
                <Input value={editingInvoice.number} readOnly />
              </Field>
              <Field label="Status">
                <Select
                  value={editDraft.status}
                  options={INVOICE_STATUS.filter(
                    ({ value }) => value !== "void",
                  ).map(({ value, label }) => ({ value, label }))}
                  onChange={(event) =>
                    setEditDraft((current) =>
                      current
                        ? {
                            ...current,
                            status: event.target.value as Invoice["status"],
                          }
                        : current,
                    )
                  }
                />
              </Field>
              <Field label="Client (choose saved client to change)">
                <Select
                  value={editDraft.clientId}
                  placeholder={`Keep current: ${editingInvoice.client}`}
                  options={clients.map((client) => ({
                    value: client.id,
                    label: client.name,
                  }))}
                  onChange={(event) =>
                    setEditDraft((current) =>
                      current
                        ? { ...current, clientId: event.target.value }
                        : current,
                    )
                  }
                />
              </Field>
              <Field label="Client name">
                <Input
                  value={selectedEditClient?.name ?? editingInvoice.client}
                  readOnly
                />
              </Field>
              <Field label="Client address">
                <div className="min-h-10 rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink-700">
                  {(selectedEditClient?.id !== editingInvoice.clientId
                    ? selectedEditClient?.address
                    : (editingInvoice.clientAddress ??
                      selectedEditClient?.address)) ??
                    "Not recorded on this invoice"}
                </div>
              </Field>
              <Field label="Company address">
                <div className="min-h-10 whitespace-pre-line rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink-700">
                  {editingInvoice.companyAddress ??
                    "Not recorded on this invoice"}
                </div>
              </Field>
              <Field label="Description">
                <Input
                  value={editDraft.description}
                  onChange={(event) =>
                    setEditDraft((current) =>
                      current
                        ? { ...current, description: event.target.value }
                        : current,
                    )
                  }
                />
              </Field>
              <Field label="Subtotal before tax">
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={editDraft.amount}
                  onChange={(event) =>
                    setEditDraft((current) =>
                      current
                        ? { ...current, amount: Number(event.target.value) }
                        : current,
                    )
                  }
                />
              </Field>
              <Field
                label="Tax"
                hint="Rates are set by currency. Existing invoices stay tax-free unless you choose a tax option."
              >
                <Select
                  value={editDraft.taxType}
                  options={invoiceTaxOptions(editDraft.currency)}
                  onChange={(event) =>
                    setEditDraft((current) => {
                      if (!current) return current;
                      const taxType = event.target.value as InvoiceTaxType;
                      return {
                        ...current,
                        taxType,
                        taxRate:
                          taxType === "none"
                            ? 0
                            : INVOICE_TAX_BY_CURRENCY[current.currency].rate,
                      };
                    })
                  }
                />
              </Field>
              <Field label="Currency">
                <Select
                  value={editDraft.currency}
                  options={[
                    { value: "GBP", label: "GBP - British pound" },
                    { value: "INR", label: "INR - Indian rupee" },
                  ]}
                  onChange={(event) =>
                    setEditDraft((current) => {
                      if (!current) return current;
                      const currency = event.target
                        .value as Invoice["currency"];
                      const tax = INVOICE_TAX_BY_CURRENCY[currency];
                      return {
                        ...current,
                        currency,
                        taxType: tax.type,
                        taxRate: tax.rate,
                      };
                    })
                  }
                />
              </Field>
              <Field label="Issue date">
                <Input
                  type="date"
                  required
                  value={editDraft.issueDate}
                  onChange={(event) =>
                    setEditDraft((current) =>
                      current
                        ? { ...current, issueDate: event.target.value }
                        : current,
                    )
                  }
                />
              </Field>
              <Field label="Due date">
                <Input
                  type="date"
                  min={editDraft.issueDate}
                  required
                  value={editDraft.dueDate}
                  onChange={(event) =>
                    setEditDraft((current) =>
                      current
                        ? { ...current, dueDate: event.target.value }
                        : current,
                    )
                  }
                />
              </Field>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
