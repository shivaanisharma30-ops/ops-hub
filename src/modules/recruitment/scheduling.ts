export type SchedulingPlatform = 'Teams' | 'Outlook'

export type InvitationDetails = {
  subject: string
  body: string
  start: string
  end: string
  attendees: string[]
}

const isoForLink = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toISOString()
}

const isoWithOffset = (value: string) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad = (number: number) => String(number).padStart(2, '0')
  const offsetMinutes = -date.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const absoluteOffset = Math.abs(offsetMinutes)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${pad(Math.floor(absoluteOffset / 60))}:${pad(absoluteOffset % 60)}`
}

export function scheduleInterview(platform: SchedulingPlatform, details: InvitationDetails) {
  const url = platform === 'Outlook'
    ? buildOutlookUrl(details)
    : buildTeamsUrl(details)
  window.open(url, '_blank', 'noopener,noreferrer')
}

export function buildOutlookUrl(details: InvitationDetails) {
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: details.subject,
    startdt: isoForLink(details.start),
    enddt: isoForLink(details.end),
    to: details.attendees.join(';'),
    body: details.body,
  })
  return `https://outlook.office.com/calendar/0/deeplink/compose?${params.toString()}`
}

export function buildTeamsUrl(details: InvitationDetails) {
  const params = new URLSearchParams({
    subject: details.subject,
    startTime: isoWithOffset(details.start),
    endTime: isoWithOffset(details.end),
    content: details.body,
    attendees: details.attendees.join(','),
  })
  return `https://teams.microsoft.com/l/meeting/new?${params.toString()}`
}

const icsDate = (value: string) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value.replace(/[-:.]/g, '').slice(0, 15)
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

const escapeIcs = (value: string) => value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')

export function downloadInvitationIcs(details: InvitationDetails) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ops Hub//Recruitment//EN',
    'BEGIN:VEVENT',
    `DTSTART:${icsDate(details.start)}`,
    `DTEND:${icsDate(details.end)}`,
    `SUMMARY:${escapeIcs(details.subject)}`,
    `DESCRIPTION:${escapeIcs(details.body)}`,
    ...details.attendees.map((email) => `ATTENDEE;CN=${email}:mailto:${email}`),
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'interview.ics'
  link.click()
  URL.revokeObjectURL(url)
}
