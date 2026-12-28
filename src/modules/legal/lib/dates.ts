import { addMonths, differenceInCalendarDays, format, parseISO, subDays } from 'date-fns'
import { todayStr } from '@/core/utils'
import type { Contract } from '@/modules/legal/data'

export function noticeDeadline(contract: Pick<Contract, 'endDate' | 'noticePeriodDays'>) {
  if (!contract.endDate || contract.noticePeriodDays === undefined || contract.noticePeriodDays < 0) {
    return undefined
  }
  return format(subDays(parseISO(contract.endDate), contract.noticePeriodDays), 'yyyy-MM-dd')
}

export function daysToExpiry(
  contract: Pick<Contract, 'endDate'>,
  today = todayStr(),
) {
  return contract.endDate
    ? differenceInCalendarDays(parseISO(contract.endDate), parseISO(today))
    : undefined
}

export function daysToNotice(
  contract: Pick<Contract, 'endDate' | 'noticePeriodDays'>,
  today = todayStr(),
) {
  const deadline = noticeDeadline(contract)
  return deadline ? differenceInCalendarDays(parseISO(deadline), parseISO(today)) : undefined
}

export function rollForward(endDate: string, months: number) {
  if (!Number.isInteger(months) || months <= 0) return endDate
  return format(addMonths(parseISO(endDate), months), 'yyyy-MM-dd')
}
