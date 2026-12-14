/**
 * Reminder categories and their default alert intervals (days before due).
 * Taken from "Suggested Reminder Intervals" in the Ops requirements doc.
 * Modules can add their own categories here via PR.
 */
export interface ReminderCategory {
  id: string
  label: string
  intervals: number[] // days before due date, largest first
}

const M = 30 // a "month" for interval purposes

export const REMINDER_CATEGORIES: ReminderCategory[] = [
  { id: 'contracts', label: 'Agreements & contracts', intervals: [90, 30, 2] },
  { id: 'visa', label: 'Visa & immigration (CoS)', intervals: [6 * M, 3 * M, M, 15, 2] },
  { id: 'insurance', label: 'Insurance', intervals: [6 * M, 3 * M, M] },
  { id: 'subscriptions', label: 'Costs & subscriptions', intervals: [3 * M, M, 7] },
  { id: 'hr', label: 'HR & employment', intervals: [30, 15, 7] },
  { id: 'companies_house', label: 'Companies House filings', intervals: [90, 60, 30, 7] },
  { id: 'compliance', label: 'Compliance & ISO', intervals: [90, 60, 30] },
  { id: 'trademark', label: 'Trademark & IP', intervals: [12 * M, 6 * M, 3 * M, M] },
  { id: 'legal', label: 'Legal deadlines / litigation', intervals: [30, 14, 7, 2] },
  { id: 'followups', label: 'Client & vendor follow-ups', intervals: [7, 3, 1] },
  { id: 'rfp', label: 'RFP & tender deadlines', intervals: [30, 14, 7, 2] },
  { id: 'payments', label: 'Client payments / invoices', intervals: [7, 3, 1] },
  { id: 'data_protection', label: 'Data protection', intervals: [90, 30, 7] },
  { id: 'personal', label: 'Birthdays & anniversaries', intervals: [7, 1] },
  { id: 'other', label: 'Other', intervals: [30, 7, 2] },
]

export const categoryById = (id: string) =>
  REMINDER_CATEGORIES.find((c) => c.id === id) ?? REMINDER_CATEGORIES.at(-1)!

/** 180 -> "6 months", 30 -> "1 month", 7 -> "7 days" */
export const intervalLabel = (days: number) => {
  if (days >= 360 && days % 360 === 0) return `${days / 360} yr`
  if (days >= 30 && days % 30 === 0) return `${days / 30} mo`
  return `${days} d`
}
