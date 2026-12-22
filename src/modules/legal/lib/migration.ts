import { useContracts, type Contract } from '@/modules/legal/data'
import { autoStatus, mapLegacyStatus } from '@/modules/legal/lib/lifecycle'
import { nextContractNumber } from '@/modules/legal/lib/numbering'
import { syncAllLegalReminders } from '@/modules/legal/lib/reminders'
import { migrateLegacyApprovals } from '@/modules/legal/lib/approvalPolicies'

let migrationRan = false

export function migrateContracts() {
  if (migrationRan) return
  migrationRan = true

  const collection = useContracts.getState()
  let remainingItems = [...collection.items]
  collection.items.forEach((contract) => {
    const migratedStatus = mapLegacyStatus(contract.status as string)
    const lifecycle = autoStatus({ ...contract, status: migratedStatus })
    const patch: Partial<Contract> = {}

    if (lifecycle.status !== contract.status) patch.status = lifecycle.status
    if (lifecycle.endDate && lifecycle.endDate !== contract.endDate) {
      patch.endDate = lifecycle.endDate
    }
    if (!contract.contractNumber) {
      patch.contractNumber = nextContractNumber(remainingItems)
    }

    if (Object.keys(patch).length > 0) {
      collection.update(contract.id, patch)
      remainingItems = remainingItems.map((item) =>
        item.id === contract.id ? { ...item, ...patch } : item,
      )
    }
  })

  migrateLegacyApprovals()
  syncAllLegalReminders()
}
