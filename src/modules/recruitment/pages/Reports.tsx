import { useMemo, useState } from 'react'
import { Button, Card, Field, Input, Modal, Select, StatCard, Textarea } from '@/components/ui'
import { useCurrentUser } from '@/core/auth/authStore'
import { formatDate, todayStr } from '@/core/utils'
import {
  deletedRecordLabel,
  snapshotCandidate,
  useCandidates,
  useCandidateVersions,
  useClients,
  useRecruiters,
  useRecruitmentSettings,
  useRequirements,
  type Candidate,
} from '@/modules/recruitment/data'

type Tab = 'overview' | 'sourcing' | 'submission' | 'feedback'
type FeedbackStatus = 'awaiting' | 'received' | 'shortlisted' | 'rejected' | 'delayed'

const feedbackOptions = [
  { value: 'awaiting', label: 'Awaiting Feedback' },
  { value: 'received', label: 'Feedback Received' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'delayed', label: 'Delayed' },
]

const parseDate = (value?: string) => value ? new Date(`${value.slice(0, 10)}T12:00:00`) : undefined
const dateDiff = (from: string, to: string) => {
  const a = parseDate(from)?.getTime()
  const b = parseDate(to)?.getTime()
  return a && b ? Math.max(0, Math.round((b - a) / 86400000)) : 0
}
const displayDate = (value?: string) => value ? formatDate(value.slice(0, 10)) : '-'
const recruiterName = (candidate: Candidate, recruiters: { id: string; name: string; userId?: string }[]) =>
  recruiters.find((item) => item.userId === candidate.recruiterId || item.id === candidate.recruiterId)?.name || candidate.recruiter || '-'
const requirementClient = (requirement: ReturnType<typeof useRequirements.getState>['items'][number], clients: ReturnType<typeof useClients.getState>['items']) =>
  requirement.clientId ? clients.find((item) => item.id === requirement.clientId)?.companyName || requirement.clientName || requirement.client : requirement.clientName || requirement.client

const mondayStart = (date: Date) => {
  const result = new Date(date)
  const day = result.getDay()
  result.setDate(result.getDate() - (day === 0 ? 6 : day - 1))
  result.setHours(0, 0, 0, 0)
  return result
}
const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const monthLabel = (date: string) => parseDate(date)?.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) || '-'

const reportTable = (headers: string[], rows: (string | number)[][]) => (
  <div className="overflow-x-auto rounded-lg border border-line" style={{ scrollbarWidth: 'thin', overflowY: 'hidden' }}>
    <table className="w-max min-w-full border-collapse text-sm">
      <thead className="sticky top-0 z-20">
        <tr>
          {headers.map((header, index) => (
            <th key={header} className={`min-w-40 border-b border-line bg-surface px-4 py-3 text-left text-xs font-semibold whitespace-nowrap ${index === 0 ? 'sticky left-0 z-30' : ''}`}>{header}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={rowIndex} className={`h-14 ${String(row[0]).startsWith('Total') || String(row[3]).startsWith('Grand') ? 'font-bold' : ''}`}>
            {row.map((cell, cellIndex) => (
              <td key={cellIndex} className={`border-b border-line px-4 py-3 align-middle ${cellIndex === 0 ? 'sticky left-0 z-10 bg-surface' : ''}`}>
                <div className="max-w-64" style={{ maxHeight: '2.8em', overflow: 'hidden' }}>{cell || '-'}</div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

export function Reports() {
  const me = useCurrentUser()
  const candidates = useCandidates((state) => state.items)
  const requirements = useRequirements((state) => state.items)
  const clients = useClients((state) => state.items)
  const recruiters = useRecruiters((state) => state.items)
  const settings = useRecruitmentSettings((state) => state.items)
  const updateSettings = useRecruitmentSettings((state) => state.update)
  const updateCandidate = useCandidates((state) => state.update)
  const addVersion = useCandidateVersions((state) => state.add)
  const [tab, setTab] = useState<Tab>('overview')
  const [recruiterFilter, setRecruiterFilter] = useState('')
  const [clientFilter, setClientFilter] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [period, setPeriod] = useState<'Weekly' | 'Monthly'>('Weekly')
  const [feedbackFilter, setFeedbackFilter] = useState('')
  const [downloadOpen, setDownloadOpen] = useState(false)
  const [downloadFormat, setDownloadFormat] = useState<'xlsx' | 'docx' | 'pdf'>('xlsx')
  const [downloadScope, setDownloadScope] = useState<'this' | 'complete'>('this')
  const [preparing, setPreparing] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const [updateCandidateRecord, setUpdateCandidateRecord] = useState<Candidate>()
  const [updateStatus, setUpdateStatus] = useState<FeedbackStatus>('awaiting')
  const [updateFeedback, setUpdateFeedback] = useState('')

  const allowedIds = useMemo(() => {
    if (me.role === 'recruiter') return [me.id]
    if (me.role === 'senior_recruiter') return ['u-jagdish', 'u-soundarya']
    return undefined
  }, [me.role, me.id])
  const accessibleCandidates = useMemo(() => allowedIds ? candidates.filter((item) => allowedIds.includes(item.recruiterId)) : candidates, [candidates, allowedIds])
  const recruiterOptions = useMemo(() => {
    const names = Array.from(new Set(accessibleCandidates.map((item) => recruiterName(item, recruiters)).filter((name) => name !== '-')))
    return names.map((name) => ({ value: name, label: name }))
  }, [accessibleCandidates, recruiters])
  const clientOptions = Array.from(new Set(accessibleCandidates.map((candidate) => {
    const requirement = requirements.find((item) => item.id === candidate.requirementId)
    return requirement ? requirementClient(requirement, clients) : candidate.client || ''
  }).filter(Boolean))).map((name) => ({ value: name, label: name }))
  const roleOptions = requirements.map((requirement) => ({ value: requirement.id, label: `${requirement.roleId} · ${requirement.title}` }))

  const requirementFor = (candidate: Candidate) => requirements.find((item) => item.id === candidate.requirementId)
  const roleLabel = (candidate: Candidate) => requirementFor(candidate)?.title || '-'
  const roleIdLabel = (candidate: Candidate) => requirementFor(candidate)?.roleId || (candidate.requirementId ? deletedRecordLabel(candidate.requirementId) : '-')
  const clientLabel = (candidate: Candidate) => {
    const requirement = requirementFor(candidate)
    return requirement ? requirementClient(requirement, clients) : candidate.requirementId ? deletedRecordLabel(candidate.requirementId) : candidate.client || '-'
  }
  const inDateRange = (value?: string) => (!from || (value || '') >= from) && (!to || (value || '') <= to)
  const filteredCandidates = useMemo(() => accessibleCandidates.filter((candidate) => {
    if (recruiterFilter && recruiterName(candidate, recruiters) !== recruiterFilter) return false
    if (clientFilter && clientLabel(candidate) !== clientFilter) return false
    if (roleFilter && candidate.requirementId !== roleFilter) return false
    return true
  }), [accessibleCandidates, recruiterFilter, clientFilter, roleFilter, recruiters, requirements, clients])

  const delayDays = settings[0]?.feedbackDelayDays ?? 5
  const effectiveStatus = (candidate: Candidate): FeedbackStatus => {
    const stored = candidate.feedbackStatus || 'awaiting'
    if (stored === 'awaiting' && candidate.cvSubmissionDate && dateDiff(candidate.cvSubmissionDate, todayStr()) > delayDays) return 'delayed'
    return stored
  }
  const sourcingCandidates = filteredCandidates.filter((candidate) => inDateRange(candidate.date))
  const submissionCandidates = filteredCandidates.filter((candidate) => candidate.sharedWithClient && inDateRange(candidate.cvSubmissionDate))
    .filter((candidate) => !feedbackFilter || effectiveStatus(candidate) === feedbackFilter)
  const hasData = tab === 'overview' ? sourcingCandidates.length > 0 : tab === 'sourcing' ? sourcingCandidates.length > 0 : submissionCandidates.length > 0

  const sourcingRows: (string | number)[][] = []
  const sourcingGroups = new Map<string, Candidate[]>()
  sourcingCandidates.forEach((candidate) => {
    const date = parseDate(candidate.date)
    if (!date) return
    const periodKey = period === 'Monthly'
      ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      : `${iso(mondayStart(date))}`
    const key = `${recruiterName(candidate, recruiters)}|${periodKey}`
    sourcingGroups.set(key, [...(sourcingGroups.get(key) || []), candidate])
  })
  Array.from(sourcingGroups.entries()).sort(([a], [b]) => a.localeCompare(b)).forEach(([key, items]) => {
    const [name, periodKey] = key.split('|')
    const periodLabel = period === 'Monthly'
      ? monthLabel(`${periodKey}-01`)
      : (() => { const start = parseDate(periodKey)!; const end = new Date(start); end.setDate(end.getDate() + 6); return `${start.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} - ${end.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}` })()
    const roleGroups = new Map<string, Candidate[]>()
    items.forEach((item) => roleGroups.set(`${item.requirementId}|${roleIdLabel(item)}|${roleLabel(item)}|${clientLabel(item)}`, [...(roleGroups.get(`${item.requirementId}|${roleIdLabel(item)}|${roleLabel(item)}|${clientLabel(item)}`) || []), item]))
    roleGroups.forEach((roles, roleKey) => {
      const [, roleId, roleName, client] = roleKey.split('|')
      sourcingRows.push([name, periodLabel, roleId, roleName, client, roles.length])
    })
    sourcingRows.push([`Total CVs sourced`, periodLabel, '', '', '', items.length])
  })

  const submissionRows: (string | number)[][] = []
  const submissionGroups = new Map<string, Candidate[]>()
  submissionCandidates.forEach((candidate) => {
    const key = `${candidate.requirementId}|${recruiterName(candidate, recruiters)}|${candidate.cvSubmissionDate}`
    submissionGroups.set(key, [...(submissionGroups.get(key) || []), candidate])
  })
  Array.from(submissionGroups.entries()).sort().forEach(([, items]) => {
    const candidate = items[0]
    submissionRows.push([roleIdLabel(candidate), roleLabel(candidate), clientLabel(candidate), recruiterName(candidate, recruiters), items.length, displayDate(candidate.cvSubmissionDate)])
  })
  submissionRows.push(['', '', '', 'Grand Total', submissionCandidates.length, ''])

  const trackerRows = submissionCandidates.map((candidate) => {
    const status = effectiveStatus(candidate)
    const end = ['received', 'shortlisted', 'rejected'].includes(status) ? candidate.feedbackReceivedDate || todayStr() : todayStr()
    return { candidate, status, days: dateDiff(candidate.cvSubmissionDate || todayStr(), end) }
  }).sort((a, b) => {
    const rank = (status: FeedbackStatus) => status === 'delayed' ? 0 : status === 'awaiting' ? 1 : 2
    return rank(a.status) - rank(b.status) || (a.candidate.cvSubmissionDate || '').localeCompare(b.candidate.cvSubmissionDate || '')
  })

  const sourcedByRecruiter = new Map<string, number>()
  sourcingCandidates.forEach((candidate) => sourcedByRecruiter.set(recruiterName(candidate, recruiters), (sourcedByRecruiter.get(recruiterName(candidate, recruiters)) || 0) + 1))
  const sharedByClient = new Map<string, number>()
  submissionCandidates.filter((item) => item.sharedWithClient).forEach((candidate) => sharedByClient.set(clientLabel(candidate), (sharedByClient.get(clientLabel(candidate)) || 0) + 1))
  const awaiting = submissionCandidates.filter((item) => effectiveStatus(item) === 'awaiting').length
  const delayed = submissionCandidates.filter((item) => effectiveStatus(item) === 'delayed').length
  const followUp = submissionCandidates.filter((item) => ['awaiting', 'delayed'].includes(effectiveStatus(item))).sort((a, b) => (a.cvSubmissionDate || '').localeCompare(b.cvSubmissionDate || '')).slice(0, 5)

  const activeFilterText = `Recruiter: ${recruiterFilter || 'All'}; Client: ${clientFilter || 'All'}; Role: ${roleFilter ? roleOptions.find((item) => item.value === roleFilter)?.label || roleFilter : 'All'}; From: ${from || 'Any'}; To: ${to || 'Any'}; Period: ${period}; Feedback: ${feedbackFilter ? feedbackOptions.find((item) => item.value === feedbackFilter)?.label : 'All'}`

  const download = async () => {
    setPreparing(true)
    setDownloadError('')
    try {
      const reports = downloadScope === 'complete'
        ? [
          { title: 'Weekly CV Sourcing', headers: ['Recruiter Name', 'Week', 'Role ID', 'Role Name', 'Client Name', 'CVs Sourced'], rows: sourcingRows },
          { title: 'Role-wise CV Submission', headers: ['Role ID', 'Role Name', 'Client Name', 'Recruiter Name', 'Total CVs Shared with Client', 'Date of CV Submission'], rows: submissionRows },
          { title: 'Client Feedback', headers: ['Candidate Name', 'Role Name', 'Client Name', 'CV Submission Date', 'Client Feedback', 'Feedback Status', 'Number of Days Since Submission'], rows: trackerRows.map(({ candidate, status, days }) => [candidate.candidateName || '-', roleLabel(candidate), clientLabel(candidate), displayDate(candidate.cvSubmissionDate), candidate.clientFeedback || '-', feedbackOptions.find((item) => item.value === status)?.label || '-', days]) },
        ]
        : tab === 'sourcing'
          ? [{ title: 'Weekly CV Sourcing', headers: ['Recruiter Name', 'Week', 'Role ID', 'Role Name', 'Client Name', 'CVs Sourced'], rows: sourcingRows }]
          : tab === 'submission'
            ? [{ title: 'Role-wise CV Submission', headers: ['Role ID', 'Role Name', 'Client Name', 'Recruiter Name', 'Total CVs Shared with Client', 'Date of CV Submission'], rows: submissionRows }]
            : tab === 'feedback'
              ? [{ title: 'Client Feedback', headers: ['Candidate Name', 'Role Name', 'Client Name', 'CV Submission Date', 'Client Feedback', 'Feedback Status', 'Number of Days Since Submission'], rows: trackerRows.map(({ candidate, status, days }) => [candidate.candidateName || '-', roleLabel(candidate), clientLabel(candidate), displayDate(candidate.cvSubmissionDate), candidate.clientFeedback || '-', feedbackOptions.find((item) => item.value === status)?.label || '-', days]) }]
              : [{ title: 'Recruitment Overview', headers: ['Metric', 'Value'], rows: [['CVs sourced', sourcingCandidates.length], ['CVs shared with client', submissionCandidates.length], ['Awaiting feedback', awaiting], ['Delayed', delayed]] }]
      const dateStamp = todayStr()
      if (downloadFormat === 'xlsx') {
        const ExcelJS = await import('exceljs')
        const workbook = new ExcelJS.Workbook()
        reports.forEach((report) => {
          const sheet = workbook.addWorksheet(report.title.slice(0, 31))
          sheet.addRow([report.title])
          sheet.addRow(report.headers)
          report.rows.forEach((row) => sheet.addRow(row.map((cell, index) => {
            if (/Date/i.test(report.headers[index] || '') && typeof cell === 'string' && /^\d{2} [A-Za-z]{3} \d{4}$/.test(cell)) {
              const parsed = new Date(cell)
              return Number.isNaN(parsed.getTime()) ? cell : parsed
            }
            return cell
          })))
          const header = sheet.getRow(2)
          header.font = { bold: true, color: { argb: 'FFFFFFFF' } }
          header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } }
          sheet.views = [{ state: 'frozen', ySplit: 2 }]
          sheet.columns.forEach((column, index) => {
            column.width = 22
            if (/Date/i.test(report.headers[index] || '')) column.numFmt = 'dd mmm yyyy'
          })
        })
        const buffer = await workbook.xlsx.writeBuffer()
        const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = `${downloadScope === 'complete' ? 'Recruitment-Reports' : tab === 'sourcing' ? 'Weekly-CV-Sourcing' : tab === 'submission' ? 'Role-wise-CV-Submission' : tab === 'feedback' ? 'Client-Feedback-Tracker' : 'Recruitment-Overview'}_${dateStamp}.xlsx`
        anchor.click()
        URL.revokeObjectURL(url)
      } else if (downloadFormat === 'docx') {
        const docx = await import('docx')
        const children: (InstanceType<typeof docx.Paragraph> | InstanceType<typeof docx.Table>)[] = [
          new docx.Paragraph({ text: 'Recruitment Reports', heading: docx.HeadingLevel.TITLE }),
          new docx.Paragraph(`Generated: ${displayDate(dateStamp)}\n${activeFilterText}`),
        ]
        reports.forEach((report) => {
          children.push(new docx.Paragraph({ text: report.title, heading: docx.HeadingLevel.HEADING_1 }))
          children.push(new docx.Table({ rows: [new docx.TableRow({ children: report.headers.map((header) => new docx.TableCell({ children: [new docx.Paragraph({ children: [new docx.TextRun({ text: header, bold: true })] })] })) }), ...report.rows.map((row) => new docx.TableRow({ children: row.map((cell) => new docx.TableCell({ children: [new docx.Paragraph(String(cell || '-'))] })) }))] }))
        })
        const wordDocument = new docx.Document({ sections: [{ properties: { page: { size: { orientation: docx.PageOrientation.LANDSCAPE } } }, children }] })
        const blob = await docx.Packer.toBlob(wordDocument)
        const url = URL.createObjectURL(blob)
        const anchor = window.document.createElement('a')
        anchor.href = url
        anchor.download = `${downloadScope === 'complete' ? 'Recruitment-Reports' : tab === 'sourcing' ? 'Weekly-CV-Sourcing' : tab === 'submission' ? 'Role-wise-CV-Submission' : tab === 'feedback' ? 'Client-Feedback-Tracker' : 'Recruitment-Overview'}_${dateStamp}.docx`
        anchor.click()
        URL.revokeObjectURL(url)
      } else {
        const [{ jsPDF }, autoTableModule] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
        const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
        pdf.setFontSize(16)
        pdf.text('Recruitment Reports', 40, 35)
        pdf.setFontSize(9)
        pdf.text(`Generated: ${displayDate(dateStamp)} | ${activeFilterText}`, 40, 52)
        reports.forEach((report, index) => {
          if (index) pdf.addPage()
          pdf.setFontSize(12)
          pdf.text(report.title, 40, 75)
          autoTableModule.default(pdf, { startY: 85, head: [report.headers], body: report.rows.map((row) => row.map((cell) => String(cell || '-'))), styles: { fontSize: 7 }, headStyles: { fillColor: [79, 70, 229] }, showHead: 'everyPage', margin: { left: 40, right: 40 }, didDrawPage: () => { pdf.setFontSize(8); pdf.text(`Page ${pdf.getNumberOfPages()}`, 40, pdf.internal.pageSize.getHeight() - 20) } })
        })
        pdf.save(`${downloadScope === 'complete' ? 'Recruitment-Reports' : tab === 'sourcing' ? 'Weekly-CV-Sourcing' : tab === 'submission' ? 'Role-wise-CV-Submission' : tab === 'feedback' ? 'Client-Feedback-Tracker' : 'Recruitment-Overview'}_${dateStamp}.pdf`)
      }
      setDownloadOpen(false)
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : 'The file could not be created.')
    } finally {
      setPreparing(false)
    }
  }

  const saveUpdate = () => {
    if (!updateCandidateRecord) return
    const before = snapshotCandidate(updateCandidateRecord)
    const feedbackReceivedDate = (updateStatus !== 'awaiting' && updateStatus !== 'delayed') ? (updateCandidateRecord.feedbackReceivedDate || todayStr()) : undefined
    updateCandidate(updateCandidateRecord.id, { feedbackStatus: updateStatus, clientFeedback: updateFeedback, feedbackReceivedDate })
    const snapshot = snapshotCandidate({ ...updateCandidateRecord, feedbackStatus: updateStatus, clientFeedback: updateFeedback, feedbackReceivedDate })
    const fields = (Object.keys(snapshot) as (keyof typeof snapshot)[]).filter((key) => before[key] !== snapshot[key])
    const existing = useCandidateVersions.getState().items.filter((item) => item.candidateId === updateCandidateRecord.id)
    addVersion({
      candidateId: updateCandidateRecord.id,
      versionNumber: existing.reduce((max, item) => Math.max(max, item.versionNumber), 0) + 1,
      changedAt: todayStr(),
      changedById: me.id,
      changeType: 'edited',
      changedFields: fields as string[],
      cvFileName: updateCandidateRecord.cv?.fileName || updateCandidateRecord.cvFileName || '',
      snapshot,
    })
    setUpdateCandidateRecord(undefined)
  }

  return (
    <div className="space-y-5">
      <Card title="Filters">
        <div className="grid gap-3 md:grid-cols-4 xl:grid-cols-7">
          <Field label="Recruiter"><Select value={recruiterFilter} options={recruiterOptions} placeholder="All" onChange={(event) => setRecruiterFilter(event.target.value)} /></Field>
          <Field label="Client"><Select value={clientFilter} options={clientOptions.map((item) => ({ value: item.value, label: item.label }))} placeholder="All" onChange={(event) => setClientFilter(event.target.value)} /></Field>
          <Field label="Role (ID or name)"><Input list="report-roles" value={roleFilter ? roleOptions.find((item) => item.value === roleFilter)?.label || roleFilter : ''} onChange={(event) => { const match = roleOptions.find((item) => item.label.toLowerCase().includes(event.target.value.toLowerCase()) && event.target.value); setRoleFilter(match?.value || '') }} placeholder="All" /><datalist id="report-roles">{roleOptions.map((item) => <option key={item.value} value={item.label} />)}</datalist></Field>
          <Field label="From"><Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
          <Field label="To"><Input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></Field>
          <Field label="Period"><div className="flex rounded-md border border-line p-1"><button className={`flex-1 rounded px-2 py-1 text-xs ${period === 'Weekly' ? 'bg-brand-100' : ''}`} onClick={() => setPeriod('Weekly')}>Weekly</button><button className={`flex-1 rounded px-2 py-1 text-xs ${period === 'Monthly' ? 'bg-brand-100' : ''}`} onClick={() => setPeriod('Monthly')}>Monthly</button></div></Field>
          <Field label="Feedback Status"><Select value={feedbackFilter} options={feedbackOptions} placeholder="All" onChange={(event) => setFeedbackFilter(event.target.value)} /></Field>
        </div>
        <div className="mt-3 flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => { setRecruiterFilter(''); setClientFilter(''); setRoleFilter(''); setFrom(''); setTo(''); setPeriod('Weekly'); setFeedbackFilter('') }}>Clear filters</Button>
          <Button size="sm" variant="secondary" onClick={() => setDownloadOpen(true)}>Download</Button>
        </div>
      </Card>

      <div className="flex gap-2 border-b border-line">
        {([['overview', 'Overview'], ['sourcing', 'Weekly CV Sourcing'], ['submission', 'Role-wise CV Submission'], ['feedback', 'Client Feedback Tracker']] as [Tab, string][]).map(([value, label]) => (
          <button key={value} className={`border-b-2 px-3 py-2 text-sm ${tab === value ? 'border-brand-500 font-semibold' : 'border-transparent text-ink-500'}`} onClick={() => setTab(value)}>{label}</button>
        ))}
      </div>

      {!hasData ? <Card><p className="text-sm text-ink-500">No data for the selected filters</p></Card> : tab === 'overview' ? (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-4">
            <StatCard label="CVs sourced" value={sourcingCandidates.length} tone="blue" />
            <StatCard label="CVs shared with client" value={submissionCandidates.length} tone="purple" />
            <StatCard label="Awaiting feedback" value={awaiting} tone="orange" />
            <StatCard label="Delayed" value={delayed} tone="red" />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Card title="CVs sourced per recruiter">{Array.from(sourcedByRecruiter.entries()).map(([name, count]) => <div key={name} className="mb-3 text-xs"><div className="mb-1 flex justify-between"><span>{name}</span><span>{count}</span></div><div className="h-3 rounded bg-canvas"><div className="h-3 rounded bg-brand-500" style={{ width: `${Math.max(4, count / Math.max(...Array.from(sourcedByRecruiter.values())) * 100)}%` }} /></div></div>)}</Card>
            <Card title="CVs shared per client">{Array.from(sharedByClient.entries()).map(([name, count]) => <div key={name} className="mb-3 text-xs"><div className="mb-1 flex justify-between"><span>{name}</span><span>{count}</span></div><div className="h-3 rounded bg-canvas"><div className="h-3 rounded bg-tone-purple" style={{ width: `${Math.max(4, count / Math.max(...Array.from(sharedByClient.values())) * 100)}%` }} /></div></div>)}</Card>
          </div>
          <Card title="Needs follow-up">
            {followUp.map((candidate) => <div key={candidate.id} className="flex justify-between border-b border-line py-2 text-sm"><span>{candidate.candidateName || '-'}</span><span>{clientLabel(candidate)}</span><span>{dateDiff(candidate.cvSubmissionDate || todayStr(), todayStr())} days waiting</span></div>)}
          </Card>
        </div>
      ) : tab === 'sourcing' ? (
        reportTable(['Recruiter Name', 'Week', 'Role ID', 'Role Name', 'Client Name', 'CVs Sourced'], sourcingRows)
      ) : tab === 'submission' ? (
        reportTable(['Role ID', 'Role Name', 'Client Name', 'Recruiter Name', 'Total CVs Shared with Client', 'Date of CV Submission'], submissionRows)
      ) : (
        <div className="space-y-3">
          <Field label="Delay after (days)" className="w-40"><Input type="number" min={0} value={delayDays} onChange={(event) => { const value = Math.max(0, Number(event.target.value) || 0); if (settings[0]) updateSettings(settings[0].id, { feedbackDelayDays: value }) }} /></Field>
          <div className="overflow-x-auto rounded-lg border border-line" style={{ scrollbarWidth: 'thin' }}>
            <table className="w-max min-w-full border-collapse text-sm">
              <thead className="sticky top-0 z-20 bg-surface">
                <tr>{['Candidate Name', 'Role Name', 'Client Name', 'CV Submission Date', 'Client Feedback', 'Feedback Status', 'Number of Days Since Submission', 'Actions'].map((header, index) => <th key={header} className={`min-w-40 border-b border-line bg-surface px-4 py-3 text-left text-xs font-semibold whitespace-nowrap ${index === 0 ? 'sticky left-0 z-30' : ''}`}>{header}</th>)}</tr>
              </thead>
              <tbody>{trackerRows.map(({ candidate, status, days }) => (
                <tr key={candidate.id} className={status === 'delayed' ? 'h-14 bg-red-50' : 'h-14'}>
                  <td className="sticky left-0 z-10 border-b border-line bg-surface px-4 py-3">{candidate.candidateName || '-'}</td>
                  {[roleLabel(candidate), clientLabel(candidate), displayDate(candidate.cvSubmissionDate), candidate.clientFeedback || '-', feedbackOptions.find((item) => item.value === status)?.label || '-', days].map((cell, index) => <td key={index} className="border-b border-line px-4 py-3 align-middle"><div className="max-w-64" style={{ maxHeight: '2.8em', overflow: 'hidden' }}>{cell}</div></td>)}
                  <td className="border-b border-line px-4 py-3"><Button size="sm" variant="secondary" onClick={() => { setUpdateCandidateRecord(candidate); setUpdateStatus(status); setUpdateFeedback(candidate.clientFeedback || '') }}>Update</Button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={downloadOpen} onClose={() => setDownloadOpen(false)} title="Download report" footer={<><Button variant="secondary" onClick={() => setDownloadOpen(false)}>Cancel</Button><Button disabled={preparing || !hasData} onClick={() => void download()}>{preparing ? 'Preparing download...' : 'Download'}</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Format"><Select value={downloadFormat} options={[{ value: 'xlsx', label: 'Excel (.xlsx)' }, { value: 'docx', label: 'Word (.docx)' }, { value: 'pdf', label: 'PDF' }]} onChange={(event) => setDownloadFormat(event.target.value as 'xlsx' | 'docx' | 'pdf')} /></Field>
          <Field label="Scope"><Select value={downloadScope} options={[{ value: 'this', label: 'This report' }, { value: 'complete', label: 'Complete report' }]} onChange={(event) => setDownloadScope(event.target.value as 'this' | 'complete')} /></Field>
        </div>
        {!hasData && <p className="mt-3 text-sm text-tone-red">No data for the selected filters</p>}
        {downloadError && <p className="mt-3 text-sm text-tone-red">{downloadError}</p>}
      </Modal>

      <Modal open={!!updateCandidateRecord} onClose={() => setUpdateCandidateRecord(undefined)} title="Update client feedback" footer={<><Button variant="secondary" onClick={() => setUpdateCandidateRecord(undefined)}>Cancel</Button><Button onClick={saveUpdate}>Save</Button></>}>
        {updateCandidateRecord && <div className="space-y-3">
          <Field label="Feedback Status"><Select value={updateStatus} options={feedbackOptions} onChange={(event) => setUpdateStatus(event.target.value as FeedbackStatus)} /></Field>
          <Field label="Client Feedback"><Textarea value={updateFeedback} onChange={(event) => setUpdateFeedback(event.target.value)} /></Field>
        </div>}
      </Modal>
    </div>
  )
}
