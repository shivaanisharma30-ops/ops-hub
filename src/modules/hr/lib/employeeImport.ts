import type { Employee } from '@/modules/hr/types'

export type EmployeeImportField =
  | 'employeeNumber'
  | 'firstName'
  | 'lastName'
  | 'preferredName'
  | 'workEmail'
  | 'personalEmail'
  | 'phone'
  | 'jobTitle'
  | 'department'
  | 'manager'
  | 'employmentType'
  | 'employmentStatus'
  | 'workMode'
  | 'workLocation'
  | 'country'
  | 'joiningDate'
  | 'probationEndDate'
  | 'noticeStartDate'
  | 'lastWorkingDate'
  | 'dateOfBirth'

export interface ImportRow {
  rowNumber: number
  values: Record<string, string>
}

export interface ImportError {
  rowNumber: number
  field: string
  message: string
}

export interface ImportPreviewRow {
  id: string
  rowNumber: number
  employee: Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>
  errors: ImportError[]
  duplicateNumber: boolean
  duplicateEmail: boolean
}

export interface ImportSummary {
  totalRows: number
  imported: number
  failed: number
  skippedDuplicates: number
  errors: ImportError[]
}

export const EMPLOYEE_IMPORT_FIELDS: { value: EmployeeImportField | ''; label: string }[] = [
  { value: '', label: 'Do not import' },
  { value: 'employeeNumber', label: 'Employee number' },
  { value: 'firstName', label: 'First name' },
  { value: 'lastName', label: 'Last name' },
  { value: 'preferredName', label: 'Preferred name' },
  { value: 'workEmail', label: 'Work email' },
  { value: 'personalEmail', label: 'Personal email' },
  { value: 'phone', label: 'Phone' },
  { value: 'jobTitle', label: 'Job title' },
  { value: 'department', label: 'Department' },
  { value: 'manager', label: 'Manager' },
  { value: 'employmentType', label: 'Employment type' },
  { value: 'employmentStatus', label: 'Employment status' },
  { value: 'workMode', label: 'Work mode' },
  { value: 'workLocation', label: 'Work location' },
  { value: 'country', label: 'Country' },
  { value: 'joiningDate', label: 'Joining date' },
  { value: 'probationEndDate', label: 'Probation end date' },
  { value: 'noticeStartDate', label: 'Notice start date' },
  { value: 'lastWorkingDate', label: 'Last working date' },
  { value: 'dateOfBirth', label: 'Date of birth' },
]

export function parseCsv(text: string): { headers: string[]; rows: ImportRow[] } {
  const records: string[][] = []
  let record: string[] = []
  let field = ''
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else {
        quoted = !quoted
      }
    } else if (char === ',' && !quoted) {
      record.push(field)
      field = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index += 1
      record.push(field)
      field = ''
      if (record.some((value) => value.trim() !== '')) records.push(record)
      record = []
    } else {
      field += char
    }
  }
  if (field !== '' || record.length > 0) {
    record.push(field)
    if (record.some((value) => value.trim() !== '')) records.push(record)
  }

  const headers = (records.shift() ?? []).map((header) => header.trim())
  const rows = records.map((values, index) => ({
    rowNumber: index + 2,
    values: Object.fromEntries(headers.map((header, columnIndex) => [header, (values[columnIndex] ?? '').trim()])),
  }))
  return { headers, rows }
}

export function downloadEmployeeCsvTemplate() {
  const header = EMPLOYEE_IMPORT_FIELDS
    .map((field) => field.value)
    .filter(Boolean)
    .join(',')
  const blob = new Blob([`${header}\n`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'employee-import-template.csv'
  link.click()
  URL.revokeObjectURL(url)
}

export function downloadCsvReport(summary: ImportSummary) {
  const lines = ['row_number,field,message']
  for (const error of summary.errors) {
    lines.push([error.rowNumber, error.field, error.message].map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'employee-import-errors.csv'
  link.click()
  URL.revokeObjectURL(url)
}
