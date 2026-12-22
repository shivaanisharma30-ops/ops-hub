import type { Contract } from '@/modules/legal/data'

export function nextContractNumber(contracts: Pick<Contract, 'contractNumber'>[], year = new Date().getFullYear()) {
  const prefix = `LEG-${year}-`
  const highest = contracts.reduce((max, contract) => {
    if (!contract.contractNumber?.startsWith(prefix)) return max
    const sequence = Number(contract.contractNumber.slice(prefix.length))
    return Number.isInteger(sequence) ? Math.max(max, sequence) : max
  }, 0)
  return `${prefix}${String(highest + 1).padStart(4, '0')}`
}
