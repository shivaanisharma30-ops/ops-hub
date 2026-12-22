import { addDays, format, isValid, parseISO } from 'date-fns'
import { useContractVersions, useContracts, type Contract } from '@/modules/legal/data'
import { nextContractNumber } from '@/modules/legal/lib/numbering'
import { rollForward } from '@/modules/legal/lib/dates'
import { syncContractReminders } from '@/modules/legal/lib/reminders'

export function createRenewalContract(contract: Contract) {
  if (!contract.endDate || !isValid(parseISO(contract.endDate))) {
    throw new Error('A valid contract end date is required to create a renewal.')
  }
  if (['terminated', 'archived', 'renewed'].includes(contract.status)) {
    throw new Error('This contract is already closed and cannot be renewed again.')
  }
  const existingRenewal = useContracts
    .getState()
    .items.find(
      (item) =>
        item.parentContractId === contract.id &&
        !['terminated', 'archived', 'rejected'].includes(item.status),
    )
  if (existingRenewal) {
    throw new Error('A linked renewal already exists for this contract.')
  }

  const termMonths =
    contract.renewalTermMonths && contract.renewalTermMonths > 0
      ? contract.renewalTermMonths
      : 12
  const latestVersion = useContractVersions
    .getState()
    .items.filter((version) => version.contractId === contract.id)
    .sort((a, b) => b.versionNo - a.versionNo)[0]
  const startDate = format(addDays(parseISO(contract.endDate), 1), 'yyyy-MM-dd')
  const endDate = rollForward(contract.endDate, termMonths)
  const renewalDate = contract.renewalDate
    ? rollForward(contract.renewalDate, termMonths)
    : undefined
  const store = useContracts.getState()
  const renewal = store.add({
    title: `${contract.title} (Renewal)`,
    party: contract.party,
    contractType: contract.contractType,
    ownerId: contract.ownerId,
    status: 'draft',
    startDate,
    endDate,
    renewalDate,
    notes: contract.notes,
    contractNumber: nextContractNumber(store.items),
    counterpartyId: contract.counterpartyId,
    entity: contract.entity,
    departmentId: contract.departmentId,
    value: contract.value,
    currency: contract.currency,
    noticePeriodDays: contract.noticePeriodDays,
    autoRenew: contract.autoRenew,
    renewalTermMonths: contract.renewalTermMonths,
    governingLaw: contract.governingLaw,
    confidential: contract.confidential,
    parentContractId: contract.id,
    templateId: contract.templateId,
    documentUrl: contract.documentUrl,
    body: latestVersion?.body ?? contract.body,
    tags: contract.tags,
  })

  if (latestVersion?.body || contract.body) {
    useContractVersions.getState().add({
      contractId: renewal.id,
      versionNo: 1,
      body: latestVersion?.body ?? contract.body,
      changeSummary: `Renewed from ${contract.contractNumber ?? contract.title}`,
      authorId: contract.ownerId,
    })
  }

  store.update(contract.id, { status: 'renewed' })
  const updatedContract = store.items.find((item) => item.id === contract.id)
  if (updatedContract) syncContractReminders(updatedContract)
  syncContractReminders(renewal)
  return renewal
}
