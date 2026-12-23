import { useState, type FormEvent } from "react";
import { Building2, Check, FilePlus2, Plus, ReceiptText } from "lucide-react";
import {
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
import { daysFromToday, formatDate, formatMoney, todayStr } from "@/core/utils";
import {
  INVOICE_TAX_BY_CURRENCY,
  invoiceTaxAmount,
  invoiceTaxLabel,
  invoiceTaxOptions,
  invoiceTotalAmount,
  useFinanceClients,
  useFinanceCompanyProfile,
  useInvoices,
  type FinanceClient,
  type FinanceCompanyProfile,
  type Invoice,
  type InvoiceTaxType,
} from "@/modules/finance/data";

type InvoiceDraft = {
  clientId: string;
  description: string;
  amount: number;
  currency: Invoice["currency"];
  taxType: InvoiceTaxType;
  taxRate: number;
  issueDate: string;
  dueDate: string;
};

type AddressDraft = Pick<FinanceClient, "name" | "address">;

type CompanyDetailsDraft = Pick<
  FinanceCompanyProfile,
  | "name"
  | "address"
  | "bankName"
  | "accountHolder"
  | "accountNumber"
  | "sortCode"
  | "iban"
  | "swiftCode"
>;

const companyDetailsDraft = (
  profile?: FinanceCompanyProfile,
): CompanyDetailsDraft => ({
  name: profile?.name ?? "",
  address: profile?.address ?? "",
  bankName: profile?.bankName ?? "",
  accountHolder: profile?.accountHolder ?? "",
  accountNumber: profile?.accountNumber ?? "",
  sortCode: profile?.sortCode ?? "",
  iban: profile?.iban ?? "",
  swiftCode: profile?.swiftCode ?? "",
});

const nextInvoiceNumber = (invoices: Invoice[]) => {
  const numbers = invoices
    .map((invoice) => /^INV-(\d+)$/i.exec(invoice.number))
    .filter((match): match is RegExpExecArray => match !== null);
  const highest = numbers.reduce(
    (current, match) => Math.max(current, Number(match[1])),
    1000,
  );
  const width = Math.max(4, ...numbers.map((match) => match[1].length));
  return `INV-${String(highest + 1).padStart(width, "0")}`;
};

const emptyDraft = (clientId = ""): InvoiceDraft => ({
  clientId,
  description: "",
  amount: 0,
  currency: "GBP",
  taxType: INVOICE_TAX_BY_CURRENCY.GBP.type,
  taxRate: INVOICE_TAX_BY_CURRENCY.GBP.rate,
  issueDate: todayStr(),
  dueDate: daysFromToday(30),
});

const emptyAddressDraft = (): AddressDraft => ({ name: "", address: "" });

export function GenerateInvoice({
  mode = "invoice",
}: {
  mode?: "invoice" | "settings";
}) {
  const invoices = useInvoices((state) => state.items);
  const clients = useFinanceClients((state) => state.items);
  const companyProfile = useFinanceCompanyProfile((state) => state.items[0]);
  const user = useCurrentUser();
  const [open, setOpen] = useState(false);
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [draft, setDraft] = useState<InvoiceDraft>(() =>
    emptyDraft(useFinanceClients.getState().items[0]?.id ?? ""),
  );
  const [clientDraft, setClientDraft] =
    useState<AddressDraft>(emptyAddressDraft);
  const [companyDraft, setCompanyDraft] = useState<CompanyDetailsDraft>(() =>
    companyDetailsDraft(companyProfile),
  );
  const [invoiceError, setInvoiceError] = useState("");
  const [clientError, setClientError] = useState("");
  const [createdNumber, setCreatedNumber] = useState("");
  const [savedClientName, setSavedClientName] = useState("");
  const upcomingNumber = nextInvoiceNumber(invoices);
  const selectedClient = clients.find((client) => client.id === draft.clientId);
  const draftTaxAmount = invoiceTaxAmount(draft);
  const draftTotal = invoiceTotalAmount(draft);
  const bankDetails = [
    { label: "Bank name", value: companyProfile?.bankName },
    { label: "Account name", value: companyProfile?.accountHolder },
    { label: "Account number", value: companyProfile?.accountNumber },
    { label: "Sort code", value: companyProfile?.sortCode },
    { label: "IBAN", value: companyProfile?.iban },
    { label: "SWIFT/BIC", value: companyProfile?.swiftCode },
  ].filter((detail) => detail.value?.trim());

  if (!companyProfile) {
    throw new Error("Finance company profile is missing.");
  }

  const openTemplate = () => {
    setDraft(emptyDraft(clients[0]?.id ?? ""));
    setInvoiceError("");
    setCreatedNumber("");
    setOpen(true);
  };

  const closeTemplate = () => {
    setOpen(false);
    setDraft(emptyDraft(clients[0]?.id ?? ""));
    setInvoiceError("");
  };

  const openAddClient = () => {
    setEditingClientId(null);
    setClientDraft(emptyAddressDraft());
    setClientError("");
    setClientModalOpen(true);
  };

  const editClient = (client: FinanceClient) => {
    setEditingClientId(client.id);
    setClientDraft({ name: client.name, address: client.address });
    setClientError("");
    setClientModalOpen(true);
  };

  const createInvoice = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const client = useFinanceClients
      .getState()
      .items.find((item) => item.id === draft.clientId);
    if (!client) {
      setInvoiceError("Select a saved client before creating the invoice.");
      return;
    }

    const number = nextInvoiceNumber(useInvoices.getState().items);
    useInvoices.getState().add({
      ...draft,
      number,
      client: client.name,
      clientAddress: client.address,
      companyName: companyProfile.name,
      companyAddress: companyProfile.address,
      bankName: companyProfile.bankName,
      accountHolder: companyProfile.accountHolder,
      accountNumber: companyProfile.accountNumber,
      sortCode: companyProfile.sortCode,
      iban: companyProfile.iban,
      swiftCode: companyProfile.swiftCode,
      status: "draft",
      ownerId: user.id,
    });
    setCreatedNumber(number);
    setInvoiceError("");
    setOpen(false);
  };

  const saveClient = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = clientDraft.name.trim();
    const address = clientDraft.address.trim();
    if (!name || !address) {
      setClientError("Enter both a client name and address.");
      return;
    }
    const duplicate = useFinanceClients
      .getState()
      .items.some(
        (client) =>
          client.id !== editingClientId &&
          client.name.toLowerCase() === name.toLowerCase(),
      );
    if (duplicate) {
      setClientError("A client with this name is already saved.");
      return;
    }

    let clientId: string;
    if (editingClientId) {
      useFinanceClients.getState().update(editingClientId, { name, address });
      clientId = editingClientId;
    } else {
      clientId = useFinanceClients.getState().add({ name, address }).id;
    }
    setDraft((current) => ({ ...current, clientId }));
    setClientDraft(emptyAddressDraft());
    setEditingClientId(null);
    setClientError("");
    setSavedClientName(name);
    setClientModalOpen(false);
  };

  const saveCompanyProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    useFinanceCompanyProfile.getState().update(companyProfile.id, {
      name: companyDraft.name.trim(),
      address: companyDraft.address.trim(),
      bankName: companyDraft.bankName?.trim(),
      accountHolder: companyDraft.accountHolder?.trim(),
      accountNumber: companyDraft.accountNumber?.trim(),
      sortCode: companyDraft.sortCode?.trim(),
      iban: companyDraft.iban?.trim(),
      swiftCode: companyDraft.swiftCode?.trim(),
    });
    setCompanyModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <Card
        title={mode === "settings" ? "Invoice settings" : "Invoice template"}
        action={
          mode === "settings" ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                icon={<Plus size={15} />}
                onClick={openAddClient}
              >
                Add client
              </Button>
              <Button
                variant="secondary"
                icon={<Building2 size={15} />}
                onClick={() => {
                  setCompanyDraft(companyDetailsDraft(companyProfile));
                  setCompanyModalOpen(true);
                }}
              >
                Company details
              </Button>
            </div>
          ) : (
            <Button icon={<FilePlus2 size={16} />} onClick={openTemplate}>
              Create invoice
            </Button>
          )
        }
      >
        {mode === "settings" ? (
          <div className="space-y-3">
            <p className="text-sm text-ink-500">
              Manage company details and saved client records used on invoices.
            </p>
            <div className="space-y-2 border-t border-line pt-3">
              <p className="text-xs font-medium text-ink-500">
                Saved clients ({clients.length})
              </p>
              {clients.map((client) => (
                <div
                  key={client.id}
                  className="flex items-start justify-between gap-3 rounded-md bg-canvas px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-800">
                      {client.name}
                    </p>
                    <p className="whitespace-pre-line text-xs text-ink-500">
                      {client.address}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => editClient(client)}
                  >
                    Edit
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_15rem]">
            <div className="space-y-3">
              <p className="text-sm text-ink-500">
                Create a draft from the standard invoice template. Each new
                invoice is assigned the next number automatically.
              </p>
              <p className="text-xs text-ink-400">
                Client addresses come from saved Finance client records. New
                invoices keep a snapshot of both company and client addresses.
              </p>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                onClick={openAddClient}
              >
                <Plus size={14} />
                Add new client
              </button>
            </div>
            <StatCard
              label="Next invoice number"
              value={upcomingNumber}
              icon={ReceiptText}
              tone="blue"
              hint="Assigned when the invoice is created"
            />
          </div>
        )}
      </Card>

      {mode === "invoice" && (
        <Card
          title="Invoice preview"
          action={
            <span className="rounded-full bg-tone-gray/10 px-2.5 py-1 text-xs font-medium text-ink-500">
              Draft preview
            </span>
          }
        >
          <div className="mx-auto max-w-4xl space-y-6 rounded-lg border border-line bg-surface p-5 sm:p-8">
            <header className="flex flex-col justify-between gap-5 border-b border-line pb-6 sm:flex-row">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                  From
                </p>
                <h2 className="mt-1 text-xl font-semibold text-ink-900">
                  {companyProfile.name}
                </h2>
                <p className="mt-1 whitespace-pre-line text-sm text-ink-500">
                  {companyProfile.address}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                  Invoice
                </p>
                <p className="mt-1 text-2xl font-semibold text-ink-900">
                  {upcomingNumber}
                </p>
                <p className="mt-1 text-xs text-ink-400">
                  Number is assigned when you create the invoice
                </p>
              </div>
            </header>

            <section className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-canvas p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                  Bill to
                </p>
                <p className="mt-2 text-sm font-semibold text-ink-900">
                  {selectedClient?.name || "Choose a saved client"}
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-ink-500">
                  {selectedClient?.address || "Client address will appear here"}
                </p>
              </div>
              <div className="rounded-lg bg-canvas p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                  Issue date
                </p>
                <p className="mt-2 text-sm font-medium text-ink-900">
                  {formatDate(draft.issueDate)}
                </p>
              </div>
              <div className="rounded-lg bg-canvas p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                  Payment due
                </p>
                <p className="mt-2 text-sm font-medium text-ink-900">
                  {formatDate(draft.dueDate)}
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
                  {draft.description?.trim() ||
                    "Description of goods or services"}
                </span>
                <span className="text-right font-medium text-ink-900">
                  {formatMoney(draft.amount, draft.currency)}
                </span>
              </div>
            </div>

            <div className="ml-auto max-w-xs space-y-3">
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-ink-500">Subtotal</span>
                <span className="font-medium text-ink-900">
                  {formatMoney(draft.amount, draft.currency)}
                </span>
              </div>
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-ink-500">{invoiceTaxLabel(draft)}</span>
                <span className="font-medium text-ink-900">
                  {formatMoney(draftTaxAmount, draft.currency)}
                </span>
              </div>
              <div className="flex justify-between gap-4 border-t border-line pt-3 text-sm">
                <span className="font-semibold text-ink-900">
                  Total including tax
                </span>
                <span className="font-semibold text-ink-900">
                  {formatMoney(draftTotal, draft.currency)}
                </span>
              </div>
              <div className="flex justify-between gap-4 border-t border-line pt-3">
                <span className="font-semibold text-ink-900">Amount due</span>
                <span className="text-lg font-semibold text-ink-900">
                  {formatMoney(draftTotal, draft.currency)}
                </span>
              </div>
            </div>

            <section className="space-y-2 border-t border-line pt-4">
              <h3 className="text-sm font-semibold text-ink-900">
                Bank transfer details
              </h3>
              {bankDetails.length > 0 ? (
                <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  {bankDetails.map((detail) => (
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
                  Add your bank details in Company details to include payment
                  instructions.
                </p>
              )}
            </section>

            <p className="border-t border-line pt-4 text-xs text-ink-500">
              Please arrange payment by the due date shown above.
            </p>
          </div>
        </Card>
      )}

      {createdNumber && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-tone-green/30 bg-tone-green/5 px-4 py-3 text-sm text-tone-green"
        >
          <Check size={16} />
          Draft invoice {createdNumber} created. It is now available in the
          Invoices tab.
        </div>
      )}
      {savedClientName && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-tone-green/30 bg-tone-green/5 px-4 py-3 text-sm text-tone-green"
        >
          <Check size={16} />
          {savedClientName} saved to the client database.
        </div>
      )}

      <Modal
        open={open}
        onClose={closeTemplate}
        title="Create invoice"
        footer={
          <>
            <Button variant="secondary" onClick={closeTemplate}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="invoice-template-form"
              disabled={!selectedClient}
            >
              Create {nextInvoiceNumber(useInvoices.getState().items)}
            </Button>
          </>
        }
      >
        <form id="invoice-template-form" onSubmit={createInvoice}>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Invoice number">
              <Input
                value={nextInvoiceNumber(useInvoices.getState().items)}
                readOnly
              />
            </Field>
            <Field label="Currency">
              <Select
                value={draft.currency}
                options={[
                  { value: "GBP", label: "GBP - British pound" },
                  { value: "INR", label: "INR - Indian rupee" },
                ]}
                onChange={(event) =>
                  setDraft((current) => {
                    const currency = event.target.value as Invoice["currency"];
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
            <Field label="Saved client" className="col-span-2">
              <Select
                required
                value={draft.clientId}
                placeholder="Select a saved client"
                options={clients.map((client) => ({
                  value: client.id,
                  label: client.name,
                }))}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    clientId: event.target.value,
                  }));
                  setInvoiceError("");
                }}
              />
            </Field>
            <Field
              label="Client address from saved record"
              className="col-span-2"
            >
              <div className="min-h-10 rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink-700">
                {selectedClient ? (
                  <span className="whitespace-pre-line">
                    {selectedClient.address}
                  </span>
                ) : (
                  <span className="text-ink-400">
                    Select a client to load its saved address.
                  </span>
                )}
              </div>
            </Field>
            <Field label="Description" className="col-span-2">
              <Input
                required
                value={draft.description ?? ""}
                placeholder="What are you billing the client for?"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />
            </Field>
            <Field label="Subtotal before tax">
              <Input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={draft.amount || ""}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    amount: Number(event.target.value),
                  }))
                }
              />
            </Field>
            <Field
              label="Tax"
              hint="Default selected from currency. Choose No tax if it does not apply."
            >
              <Select
                value={draft.taxType}
                options={invoiceTaxOptions(draft.currency)}
                onChange={(event) =>
                  setDraft((current) => {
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
            <Field label="Issue date">
              <Input
                type="date"
                required
                value={draft.issueDate}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    issueDate: event.target.value,
                  }))
                }
              />
            </Field>
            <Field label="Due date" className="col-span-2">
              <Input
                type="date"
                required
                min={draft.issueDate}
                value={draft.dueDate}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    dueDate: event.target.value,
                  }))
                }
              />
            </Field>
            {invoiceError && (
              <p role="alert" className="col-span-2 text-sm text-tone-red">
                {invoiceError}
              </p>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        open={clientModalOpen}
        onClose={() => {
          setClientModalOpen(false);
          setEditingClientId(null);
        }}
        title={editingClientId ? "Edit saved client" : "Add client to database"}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setClientModalOpen(false);
                setEditingClientId(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" form="finance-client-form">
              {editingClientId ? "Update client" : "Save client"}
            </Button>
          </>
        }
      >
        <form id="finance-client-form" onSubmit={saveClient}>
          <div className="grid gap-4">
            <Field label="Client company name">
              <Input
                autoFocus
                required
                value={clientDraft.name}
                onChange={(event) =>
                  setClientDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
              />
            </Field>
            <Field
              label="Client company address"
              hint="Use line breaks to separate address lines."
            >
              <Textarea
                required
                value={clientDraft.address}
                onChange={(event) =>
                  setClientDraft((current) => ({
                    ...current,
                    address: event.target.value,
                  }))
                }
              />
            </Field>
            {clientError && (
              <p role="alert" className="text-sm text-tone-red">
                {clientError}
              </p>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        open={companyModalOpen}
        onClose={() => setCompanyModalOpen(false)}
        title="Company invoice details"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setCompanyModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" form="finance-company-form">
              Save company details
            </Button>
          </>
        }
      >
        <form id="finance-company-form" onSubmit={saveCompanyProfile}>
          <div className="grid gap-4">
            <Field label="Company legal name">
              <Input
                autoFocus
                required
                value={companyDraft.name}
                onChange={(event) =>
                  setCompanyDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
              />
            </Field>
            <Field
              label="Company invoice address"
              hint="Use line breaks to separate address lines."
            >
              <Textarea
                required
                value={companyDraft.address}
                onChange={(event) =>
                  setCompanyDraft((current) => ({
                    ...current,
                    address: event.target.value,
                  }))
                }
              />
            </Field>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-ink-900">
                Bank details on invoices
              </h3>
              <p className="text-xs text-ink-500">
                These details are saved in this browser and shown to clients on
                invoices. Enter only details you want to share.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Bank name">
                <Input
                  autoComplete="off"
                  value={companyDraft.bankName ?? ""}
                  onChange={(event) =>
                    setCompanyDraft((current) => ({
                      ...current,
                      bankName: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Account name">
                <Input
                  autoComplete="off"
                  value={companyDraft.accountHolder ?? ""}
                  onChange={(event) =>
                    setCompanyDraft((current) => ({
                      ...current,
                      accountHolder: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Account number">
                <Input
                  autoComplete="off"
                  value={companyDraft.accountNumber ?? ""}
                  onChange={(event) =>
                    setCompanyDraft((current) => ({
                      ...current,
                      accountNumber: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Sort code">
                <Input
                  autoComplete="off"
                  value={companyDraft.sortCode ?? ""}
                  onChange={(event) =>
                    setCompanyDraft((current) => ({
                      ...current,
                      sortCode: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="IBAN">
                <Input
                  autoComplete="off"
                  value={companyDraft.iban ?? ""}
                  onChange={(event) =>
                    setCompanyDraft((current) => ({
                      ...current,
                      iban: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="SWIFT/BIC">
                <Input
                  autoComplete="off"
                  value={companyDraft.swiftCode ?? ""}
                  onChange={(event) =>
                    setCompanyDraft((current) => ({
                      ...current,
                      swiftCode: event.target.value,
                    }))
                  }
                />
              </Field>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
