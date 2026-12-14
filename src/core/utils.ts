import { clsx, type ClassValue } from 'clsx'
import { differenceInCalendarDays, format, parseISO } from 'date-fns'

/** Merge class names conditionally: cn('a', isActive && 'b') */
export const cn = (...inputs: ClassValue[]) => clsx(inputs)

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)

export const nowIso = () => new Date().toISOString()

/** Today as yyyy-MM-dd (local time). */
export const todayStr = () => format(new Date(), 'yyyy-MM-dd')

/** Date string (yyyy-MM-dd) n days from today. Handy for seed data. */
export const daysFromToday = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return format(d, 'yyyy-MM-dd')
}

/** Days from today until a date. Negative = in the past. */
export const daysUntil = (date: string) => differenceInCalendarDays(parseISO(date), new Date())

export const formatDate = (date?: string, pattern = 'd MMM yyyy') =>
  date ? format(parseISO(date), pattern) : '—'

export const formatMoney = (amount: number, currency = 'GBP') =>
  new Intl.NumberFormat('en-GB', { style: 'currency', currency, maximumFractionDigits: 0 }).format(
    amount,
  )

export const initials = (name: string) =>
  name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
