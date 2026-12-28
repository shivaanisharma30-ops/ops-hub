import type { Contract, ContractRequest } from '@/modules/legal/data'

export function canViewLegalContract(
  contract: Pick<Contract, 'id' | 'ownerId' | 'confidential'>,
  userId: string,
  requests: readonly Pick<ContractRequest, 'contractId' | 'requesterId'>[],
  canManageAll: boolean,
) {
  const isOwner = contract.ownerId === userId
  const hasRequested = requests.some(
    (request) => request.contractId === contract.id && request.requesterId === userId,
  )

  return (
    (!contract.confidential || isOwner || canManageAll) &&
    (canManageAll || isOwner || hasRequested)
  )
}

export function visibleLegalContracts<T extends Pick<Contract, 'id' | 'ownerId' | 'confidential'>>(
  contracts: readonly T[],
  requests: readonly Pick<ContractRequest, 'contractId' | 'requesterId'>[],
  userId: string,
  canManageAll: boolean,
) {
  return contracts.filter((contract) =>
    canViewLegalContract(contract, userId, requests, canManageAll),
  )
}
