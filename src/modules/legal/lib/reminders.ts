import { addDays, format, parseISO } from 'date-fns'
import { useReminders, type Reminder } from '@/core/reminders/reminderStore'
import { categoryById } from '@/core/reminders/categories'
import { uid } from '@/core/utils'
import {
  useContracts,
  useContractObligations,
  useContractRequests,
  useLegalApprovals,
  type Contract,
  type ContractObligation,
  type ContractRequest,
  type LegalApproval,
} from '@/modules/legal/data'
import { useContractApprovals, type ContractApproval } from '@/modules/legal/approvals'
import { noticeDeadline } from '@/modules/legal/lib/dates'

// Email alerts, overdue escalation, and the Legal digest belong in docs/ROADMAP.md step 5.
type ReminderInput = Omit<Reminder, 'id' | 'createdAt' | 'updatedAt'>

const TERMINAL_CONTRACT_STATUSES = new Set(['terminated', 'archived', 'expired', 'renewed'])

function contractReminderBase(contractId: string) {
  return `/legal/contracts/${contractId}`
}

function escalateToForOwner(ownerId: string) {
  return ownerId === 'u-muskan' ? 'u-coo' : 'u-muskan'
}

export function contractReminderSpecs(contract: Contract): ReminderInput[] {
  const base = contractReminderBase(contract.id)
  const terminal = TERMINAL_CONTRACT_STATUSES.has(contract.status)
  const status: Reminder['status'] = terminal ? 'done' : 'open'
  const reminders: ReminderInput[] = []

  if (contract.endDate) {
    reminders.push({
      title: `Contract expiry: ${contract.title}`,
      category: 'contracts',
      dueDate: contract.endDate,
      intervals: [90, 60, 30, 7, 1],
      ownerId: contract.ownerId,
      escalateToId: escalateToForOwner(contract.ownerId),
      module: 'legal',
      status,
      priority: 'high',
      link: `${base}#expiry`,
    })
  }

  const noticeDate = noticeDeadline(contract)
  if (noticeDate) {
    reminders.push({
      title: contract.autoRenew
        ? `Notice deadline: ${contract.title}: auto-renews unless notice is given`
        : `Notice deadline: ${contract.title}`,
      category: 'legal',
      dueDate: noticeDate,
      intervals: [30, 14, 7, 2],
      ownerId: contract.ownerId,
      escalateToId: escalateToForOwner(contract.ownerId),
      module: 'legal',
      status,
      priority: contract.autoRenew ? 'critical' : 'high',
      link: `${base}#notice`,
    })
  }

  if (contract.renewalDate && contract.renewalDate !== noticeDate) {
    reminders.push({
      title: `Renewal decision: ${contract.title}`,
      category: 'contracts',
      dueDate: contract.renewalDate,
      intervals: [...categoryById('contracts').intervals],
      ownerId: contract.ownerId,
      escalateToId: escalateToForOwner(contract.ownerId),
      module: 'legal',
      status,
      priority: 'high',
      link: `${base}#renewal`,
    })
  }

  return reminders
}

function sameArray(first: number[], second: number[]) {
  return first.length === second.length && first.every((value, index) => value === second[index])
}

function upsertReminder(
  input: ReminderInput,
  aliases: string[] = [],
  forceOpen = false,
) {
  const store = useReminders.getState()
  const matches = store.items.filter(
    (reminder) => reminder.link === input.link || (!!reminder.link && aliases.includes(reminder.link)),
  )
  const existing = matches[0]

  if (!existing) {
    store.add(input)
    return
  }

  matches.slice(1).forEach((duplicate) => store.remove(duplicate.id))
  const patch: Partial<Omit<Reminder, 'id' | 'createdAt' | 'updatedAt'>> = {}
  if (existing.title !== input.title) patch.title = input.title
  if (existing.category !== input.category) patch.category = input.category
  if (existing.dueDate !== input.dueDate) patch.dueDate = input.dueDate
  if (!sameArray(existing.intervals, input.intervals)) patch.intervals = input.intervals
  if (existing.ownerId !== input.ownerId) patch.ownerId = input.ownerId
  if (existing.escalateToId !== input.escalateToId) patch.escalateToId = input.escalateToId
  if (existing.module !== input.module) patch.module = input.module
  if (existing.priority !== input.priority) patch.priority = input.priority
  if (existing.link !== input.link) patch.link = input.link
  if (input.status === 'done' && existing.status !== 'done') patch.status = 'done'
  if (
    input.status === 'open' &&
    existing.status === 'done' &&
    (existing.dueDate !== input.dueDate || forceOpen)
  ) {
    patch.status = 'open'
  }

  if (Object.keys(patch).length > 0) store.update(existing.id, patch)
}

function contractReminderLinks(contractId: string) {
  const base = contractReminderBase(contractId)
  return [
    `${base}#expiry`,
    `${base}#notice`,
    `${base}#renewal`,
    `/legal#${contractId}`,
  ]
}

export function getContractReminders(contractId: string) {
  const links = new Set(contractReminderLinks(contractId))
  const prefix = `${contractReminderBase(contractId)}#`
  return useReminders
    .getState()
    .items.filter((reminder) => !!reminder.link && (links.has(reminder.link) || reminder.link.startsWith(prefix)))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

export function syncContractReminders(contract: Contract) {
  const desired = contractReminderSpecs(contract)
  const desiredLinks = new Set(desired.map((reminder) => reminder.link))
  const terminal = TERMINAL_CONTRACT_STATUSES.has(contract.status)
  const legacyRenewalLink = `/legal#${contract.id}`

  desired.forEach((reminder) =>
    upsertReminder(
      reminder,
      reminder.link?.endsWith('#renewal') ? [legacyRenewalLink] : [],
    ),
  )

  const managedLinks = new Set(contractReminderLinks(contract.id))
  const store = useReminders.getState()
  store.items
    .filter((reminder) => reminder.link && managedLinks.has(reminder.link))
    .forEach((reminder) => {
      if (terminal) {
        if (reminder.status === 'open') store.update(reminder.id, { status: 'done' })
      } else if (!desiredLinks.has(reminder.link!)) {
        store.remove(reminder.id)
      }
    })

  if (terminal) {
    const prefix = `${contractReminderBase(contract.id)}#`
    store.items
      .filter(
        (reminder) =>
          reminder.status === 'open' &&
          reminder.link?.startsWith(prefix),
      )
      .forEach((reminder) => store.update(reminder.id, { status: 'done' }))
  }
}

export function syncObligationReminder(obligation: ContractObligation, forceOpen = false) {
  const contract = useContracts
    .getState()
    .items.find((item) => item.id === obligation.contractId)
  const terminal = !!contract && TERMINAL_CONTRACT_STATUSES.has(contract.status)
  upsertReminder({
    title: `Obligation due: ${obligation.description}`,
    category: 'legal',
    dueDate: obligation.dueDate,
    intervals: [7, 1],
    ownerId: obligation.ownerId,
    escalateToId: escalateToForOwner(obligation.ownerId),
    module: 'legal',
    status: obligation.status === 'done' || terminal ? 'done' : 'open',
    priority: 'high',
    link: `${contractReminderBase(obligation.contractId)}#obligation-${obligation.id}`,
  }, [], forceOpen)
}

export function removeObligationReminder(obligation: Pick<ContractObligation, 'contractId' | 'id'>) {
  const link = `${contractReminderBase(obligation.contractId)}#obligation-${obligation.id}`
  const store = useReminders.getState()
  store.items.filter((reminder) => reminder.link === link).forEach((reminder) => store.remove(reminder.id))
}

export function syncApprovalReminder(
  approval:
    | Pick<LegalApproval, 'id' | 'createdAt' | 'contractId' | 'approverId' | 'status'>
    | Pick<ContractApproval, 'id' | 'createdAt' | 'contractId' | 'approverId' | 'status'>,
) {
  const contract = useContracts.getState().items.find((item) => item.id === approval.contractId)
  const dueDate = format(addDays(parseISO(approval.createdAt), 2), 'yyyy-MM-dd')
  const terminal = !!contract && TERMINAL_CONTRACT_STATUSES.has(contract.status)
  upsertReminder({
    title: `Approval due: ${contract?.title ?? 'Contract review'}`,
    category: 'legal',
    dueDate,
    intervals: [1],
    ownerId: approval.approverId,
    escalateToId: 'u-muskan',
    module: 'legal',
    status: approval.status === 'pending' && !terminal ? 'open' : 'done',
    priority: 'high',
    link: `${contractReminderBase(approval.contractId)}#approval-${approval.id}`,
  })
}

export function syncRequestReminder(request: ContractRequest) {
  upsertReminder({
    title: `Contract request due: ${request.title}`,
    category: 'legal',
    dueDate: request.neededBy,
    intervals: [...categoryById('legal').intervals],
    ownerId: 'u-muskan',
    escalateToId: 'u-coo',
    module: 'legal',
    status: request.status === 'new' || request.status === 'in_progress' ? 'open' : 'done',
    priority: 'high',
    link: `/legal/requests#${request.id}`,
  })
}

export function addCustomContractReminder(
  contract: Contract,
  input: { dueDate: string; intervals: number[]; ownerId: string; notes?: string },
) {
  const intervals = [...new Set(input.intervals)]
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate) ||
    !Number.isInteger(parseISO(input.dueDate).getTime()) ||
    intervals.length === 0 ||
    intervals.some((interval) => !Number.isInteger(interval) || interval < 0) ||
    !input.ownerId
  ) {
    throw new Error('Enter a valid due date, owner, and one or more non-negative alert intervals.')
  }
  const reminderId = uid()
  const link = `${contractReminderBase(contract.id)}#custom-${reminderId}`
  useReminders.getState().add({
    title: `Custom reminder: ${contract.title}`,
    category: 'legal',
    dueDate: input.dueDate,
    intervals: intervals.sort((a, b) => b - a),
    ownerId: input.ownerId,
    escalateToId: escalateToForOwner(input.ownerId),
    module: 'legal',
    status: 'open',
    priority: 'medium',
    notes: input.notes?.trim() || undefined,
    link,
  })
  return link
}

export function removeContractReminders(contractId: string) {
  const store = useReminders.getState()
  getContractReminders(contractId).forEach((reminder) => store.remove(reminder.id))
}

export function removeContractObligations(contractId: string) {
  const store = useContractObligations.getState()
  store.items
    .filter((obligation) => obligation.contractId === contractId)
    .forEach((obligation) => {
      removeObligationReminder(obligation)
      store.remove(obligation.id)
    })
}

export function syncAllLegalReminders() {
  const contracts = useContracts.getState().items
  const obligations = useContractObligations.getState().items
  const approvals = useLegalApprovals.getState().items
  const contractApprovals = useContractApprovals.getState().items
  const requests = useContractRequests.getState().items
  const migratedLegacyIds = new Set(
    approvals.flatMap((approval) => approval.legacyApprovalId ? [approval.legacyApprovalId] : []),
  )

  contracts.forEach(syncContractReminders)
  obligations.forEach((obligation) => syncObligationReminder(obligation))
  approvals.forEach(syncApprovalReminder)
  contractApprovals
    .filter((approval) => !migratedLegacyIds.has(approval.id))
    .forEach(syncApprovalReminder)
  requests.forEach(syncRequestReminder)
}
