import { USERS } from '@/core/auth/users'
import type { ContractSignatory } from '@/modules/legal/data'

export interface InternalSignatoryDraft {
  employeeId: string
  name: string
  email: string
  order: number
}

export function employeeSignatories(
  employeeIds: string[],
): InternalSignatoryDraft[] {
  const unique = [...new Set(employeeIds)]
  return unique.flatMap((employeeId, index) => {
    const employee = USERS.find((user) => user.id === employeeId)
    if (!employee) return []
    return [{
      employeeId: employee.id,
      name: employee.name,
      email: employee.email,
      order: index + 1,
    }]
  })
}

export function validateInternalSignatories(
  signatories: InternalSignatoryDraft[],
) {
  if (signatories.length === 0) {
    return 'Select at least one registered employee.'
  }
  if (new Set(signatories.map((signatory) => signatory.employeeId)).size !== signatories.length) {
    return 'A registered employee can only be selected once.'
  }
  if (signatories.some((signatory) => signatory.order < 1)) {
    return 'Signing order must start at 1.'
  }
  if (new Set(signatories.map((signatory) => signatory.order)).size !== signatories.length) {
    return 'Each signatory must have a unique signing order.'
  }
  if (signatories.some((signatory) => !signatory.email.includes('@') || !USERS.some((user) => user.id === signatory.employeeId && user.email === signatory.email))) {
    return 'Every signatory must be a registered employee with a verified directory email.'
  }
  return null
}

export function allInternalSignatoriesSigned(
  signatories: Pick<ContractSignatory, 'status' | 'internal'>[],
) {
  return (
    signatories.length > 0 &&
    signatories.every((signatory) => signatory.internal && signatory.status === 'signed')
  )
}
