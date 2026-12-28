import { useMemo, useState, type ReactNode } from 'react'
import { BellPlus, CalendarDays, Clock } from 'lucide-react'
import { BoardToolbar, Button, Field, Input, Modal, Select, StatCard, Textarea } from '@/components/ui'
import { Can } from '@/core/auth/Can'
import { useCurrentUser } from '@/core/auth/authStore'
import { categoryById } from '@/core/reminders/categories'
import { useReminders } from '@/core/reminders/reminderStore'
import { todayStr, uid } from '@/core/utils'
import {
  INTERVIEW_ROUND_TYPES,
  INTERVIEW_STATUSES,
  useCandidates,
  useInterviews,
  useRequirements,
  getCandidateById,
  getClientById,
  getRequirementById,
  type Interview,
  type InterviewAttachment,
  type InterviewAttachmentLabel,
} from '@/modules/recruitment/data'
import { FileUpload } from '@/modules/recruitment/components/FileUpload'
import { deleteRecruitmentFile, getRecruitmentFile, storeRecruitmentFile } from '@/modules/recruitment/cvStorage'

type Draft = {
  candidateId: string
  requirementId: string
  round: number
  roundType: Interview['roundType']
  mode: Interview['mode']
  date: string
  time: string
  duration: number
  interviewers: string
  interviewPanelName: string
  status: Interview['status']
  outcome: Interview['outcome']
  feedback: string
  commentSection: string
  meetingLink: string
  attachments: InterviewAttachment[]
}

const emptyDraft: Draft = {
  candidateId: '', requirementId: '', round: 1, roundType: 'hr', mode: 'video', date: '', time: '',
  duration: 60, interviewers: '', interviewPanelName: '', status: 'scheduled', outcome: 'pending',
  feedback: '', commentSection: '', meetingLink: '', attachments: [],
}

const formatDate = (date: string) => {
  if (!date) return '-'
  const parsed = new Date(`${date}T12:00:00`)
  return Number.isNaN(parsed.getTime()) ? '-' : parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}
const formatTime = (scheduledAt: string) => {
  const value = scheduledAt.slice(11, 16)
  if (!value) return '-'
  const [h, m] = value.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}
const formatSize = (size?: number) => size ? `${(size / 1024).toFixed(1)} KB` : '-'
const statusLabel = (status: Interview['status']) => INTERVIEW_STATUSES.find((item) => item.value === status)?.label ?? '-'

export function Interviews() {
  const me = useCurrentUser()
  const interviews = useInterviews((state) => state.items)
  const addInterview = useInterviews((state) => state.add)
  const updateInterview = useInterviews((state) => state.update)
  const candidates = useCandidates((state) => state.items)
  const updateCandidate = useCandidates((state) => state.update)
  const requirements = useRequirements((state) => state.items)
  const reminders = useReminders((state) => state.items)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Interview>()
  const [viewing, setViewing] = useState<Interview>()
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [newFiles, setNewFiles] = useState<File[]>([])

  const candidateOptions = candidates.map((candidate) => ({
    value: candidate.id,
    label: candidate.candidateName || candidate.name || 'Candidate',
  }))
  const selectedCandidate = getCandidateById(draft.candidateId)
  const roleRequirementId = selectedCandidate?.requirementId || draft.requirementId
  const resolvedRequirement = getRequirementById(roleRequirementId)
  const clientName = resolvedRequirement
    ? getClientById(resolvedRequirement.clientId)?.companyName || resolvedRequirement.clientName || resolvedRequirement.client || '-'
    : '-'

  const openForm = (interview?: Interview, nextRound?: Interview) => {
    const source = interview ?? nextRound
    const dateTime = source?.scheduledAt ? { date: source.scheduledAt.slice(0, 10), time: source.scheduledAt.slice(11, 16) } : { date: '', time: '' }
    setEditing(interview)
    setDraft(source ? {
      candidateId: source.candidateId,
      requirementId: source.requirementId,
      round: nextRound ? source.round + 1 : source.round,
      roundType: source.roundType,
      mode: source.mode,
      date: nextRound ? '' : dateTime.date,
      time: nextRound ? '' : dateTime.time,
      duration: source.duration,
      interviewers: source.interviewers.join(', '),
      interviewPanelName: nextRound ? '' : source.interviewPanelName,
      status: nextRound ? 'scheduled' : source.status,
      outcome: nextRound ? 'pending' : source.outcome,
      feedback: nextRound ? '' : source.feedback,
      commentSection: nextRound ? '' : source.commentSection,
      meetingLink: nextRound ? '' : source.meetingLink,
      attachments: nextRound ? [] : source.attachments ?? [],
    } : emptyDraft)
    setNewFiles([])
    setError('')
    setOpen(true)
  }

  const rowData = useMemo(() => interviews.map((interview) => {
    const candidate = getCandidateById(interview.candidateId)
    const requirement = getRequirementById(interview.requirementId)
    const client = requirement ? getClientById(requirement.clientId)?.companyName || requirement.clientName || requirement.client || '-' : '-'
    return {
      interview,
      candidateName: candidate?.candidateName || candidate?.name || '-',
      roleId: requirement?.roleId || '-',
      roleName: requirement?.title || '-',
      client,
      interviewers: interview.interviewers.join(', ') || '-',
    }
  }), [interviews])

  const visibleRows = rowData.filter((row) => {
    const haystack = [
      row.candidateName, row.client, row.roleId, row.roleName, row.interviewers,
      row.interview.interviewPanelName,
    ].join(' ').toLowerCase()
    return haystack.includes(query.toLowerCase())
  })

  const now = new Date()
  const today = todayStr()
  const next7 = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
  const todayCount = interviews.filter((item) => item.scheduledAt.slice(0, 10) === today).length
  const next7Count = interviews.filter((item) => { const date = new Date(item.scheduledAt); return date >= now && date <= next7 }).length
  const pendingFeedback = interviews.filter((item) => item.status === 'completed' && !item.feedback.trim()).length
  const decided = interviews.filter((item) => item.outcome !== 'pending')
  const passRate = decided.length ? Math.round(decided.filter((item) => item.outcome === 'passed').length / decided.length * 100) : 0

  const save = async () => {
    const requirementId = selectedCandidate?.requirementId || draft.requirementId
    if (!draft.candidateId) { setError('Candidate is required.'); return }
    if (!requirementId) { setError('Requirement is required.'); return }
    if (!draft.date || !draft.time) { setError('Interview date and time are required.'); return }
    if (draft.meetingLink && !/^https?:\/\//i.test(draft.meetingLink)) { setError('Meeting Link must start with http:// or https://'); return }
    const scheduledAt = `${draft.date}T${draft.time}:00`
    const attachments = [...draft.attachments]
    for (const file of newFiles) {
      const id = `interview-${uid()}`
      await storeRecruitmentFile(id, file)
      const lower = file.name.toLowerCase()
      const label: InterviewAttachmentLabel = /\.(png|jpe?g)$/.test(lower) ? 'Screenshot' : /\.(mp3|m4a|wav|mp4|webm|mov)$/.test(lower) ? 'Recording' : 'Transcript'
      attachments.push({ fileId: id, fileName: file.name, fileSize: file.size, fileType: file.type, label, uploadedAt: new Date().toISOString() } as InterviewAttachment)
    }
    const fields = {
      candidateId: draft.candidateId,
      requirementId,
      round: Number(draft.round),
      roundType: draft.roundType,
      mode: draft.mode,
      scheduledAt,
      duration: draft.duration,
      interviewers: draft.interviewers.split(',').map((item) => item.trim()).filter(Boolean),
      interviewPanelName: draft.interviewPanelName,
      status: draft.status,
      outcome: draft.outcome,
      feedback: draft.feedback,
      commentSection: draft.commentSection,
      recruiterId: editing?.recruiterId ?? me.id,
      meetingLink: draft.meetingLink,
      attachments,
    }
    if (editing) updateInterview(editing.id, fields)
    else addInterview(fields)
    const candidate = getCandidateById(draft.candidateId)
    if (candidate && (candidate.status === 'new' || candidate.status === 'screening')) updateCandidate(candidate.id, { status: 'shortlisted' })
    setOpen(false)
    setNotice(editing ? 'Interview updated.' : 'Interview scheduled.')
  }

  const removeAttachment = async (attachment: InterviewAttachment) => {
    await deleteRecruitmentFile(attachment.fileId)
    setDraft((previous) => ({ ...previous, attachments: previous.attachments.filter((item) => item.fileId !== attachment.fileId) }))
  }

  const openAttachment = async (attachment: InterviewAttachment) => {
    const blob = await getRecruitmentFile(attachment.fileId)
    if (!blob) { setNotice('Attachment file was not found in browser storage.'); return }
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank', 'noopener,noreferrer')
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
  const downloadAttachment = async (attachment: InterviewAttachment) => {
    const blob = await getRecruitmentFile(attachment.fileId)
    if (!blob) { setNotice('Attachment file was not found in browser storage.'); return }
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = attachment.fileName
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const reminderExists = (interview: Interview) => reminders.some((item) => item.link === `/recruitment/interviews#${interview.id}`)
  const addReminder = (interview: Interview) => {
    const candidate = getCandidateById(interview.candidateId)
    useReminders.getState().add({
      title: `Interview in 24 hours: ${candidate?.candidateName || candidate?.name || 'Candidate'}`,
      category: 'hr', dueDate: interview.scheduledAt.slice(0, 10), intervals: categoryById('hr').intervals,
      ownerId: interview.recruiterId, escalateToId: 'u-soundarya', module: 'recruitment',
      status: 'open', priority: 'high', link: `/recruitment/interviews#${interview.id}`,
    })
  }

  const handleFiles = (files: File[]) => {
    setError('')
    const accepted = /\.(png|jpe?g|mp3|m4a|wav|mp4|webm|mov|pdf|docx?|txt|vtt|srt)$/i
    if (draft.attachments.length + newFiles.length + files.length > 5) { setError('A maximum of 5 files is allowed per interview.'); return }
    for (const file of files) {
      if (!accepted.test(file.name)) { setError('One or more files have an unsupported type.'); return }
      if (file.size > 50 * 1024 * 1024) { setError(`${file.name} exceeds 50 MB.`); return }
    }
    setNewFiles((previous) => [...previous, ...files])
  }

  const statusOrder: Interview['status'][] = ['scheduled', 'rescheduled', 'completed', 'no_show', 'cancelled']
  const statusLabelByStatus = (status: Interview['status']) => ({ scheduled: 'Scheduled', rescheduled: 'Rescheduled', completed: 'Completed', no_show: 'No Show', cancelled: 'Cancelled' }[status])
  const conflict = draft.candidateId && draft.date && draft.time && interviews.some((item) =>
    item.id !== editing?.id && item.candidateId === draft.candidateId && `${draft.date}T${draft.time}` === item.scheduledAt.slice(0, 16))

  const columns = [
    ['Candidate', '190px'], ['Role ID', '120px'], ['Role Name', '180px'], ['Client', '170px'], ['Round', '90px'], ['Round Type', '130px'],
    ['Mode', '120px'], ['Interview Date', '150px'], ['Interview Time', '130px'], ['Interviewers', '220px'], ['Interview Panel Name', '190px'],
    ['Status', '140px'], ['Outcome', '130px'], ['Feedback', '220px'], ['Comment Section', '260px'], ['Meeting Link', '160px'], ['Attachments', '140px'], ['Actions', '180px'],
  ]

  return (
    <>
      {notice && <p className="mb-3 text-sm text-tone-green" role="status">{notice}</p>}
      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <StatCard label="Interviews today" value={todayCount} icon={CalendarDays} tone="blue" />
        <StatCard label="Interviews in next 7 days" value={next7Count} icon={Clock} tone="teal" />
        <StatCard label="Pending feedback" value={pendingFeedback} icon={Clock} tone="orange" />
        <StatCard label="Pass rate" value={`${passRate}%`} icon={CalendarDays} tone="green" />
      </div>
      <BoardToolbar search={query} onSearch={setQuery} newLabel="Schedule Interview" onNew={() => openForm()} />
      <div className="max-w-full overflow-x-scroll rounded-lg border border-line" style={{ scrollbarWidth: 'thin', scrollbarGutter: 'stable' }}>
        {statusOrder.map((status) => {
          const grouped = visibleRows.filter((row) => row.interview.status === status)
          return (
            <section key={status}>
              <div className="sticky left-0 border-b border-line bg-canvas px-4 py-3 font-semibold text-ink-900">
                {statusLabelByStatus(status)} ({grouped.length})
              </div>
              <table className="w-max border-collapse text-sm">
                <thead className="sticky top-0 z-20">
                  <tr>{columns.map(([label, width]) => <th key={label} style={{ minWidth: width }} className={`border-b border-line bg-surface px-4 py-3 text-left text-xs font-semibold whitespace-nowrap ${label === 'Candidate' ? 'sticky left-0 z-30' : ''} ${label === 'Actions' ? 'sticky right-0 z-30' : ''}`}>{label}</th>)}</tr>
                </thead>
                <tbody>
                  {grouped.map(({ interview, candidateName, roleId, roleName, client, interviewers }) => {
                    const scheduled = new Date(interview.scheduledAt).getTime()
                    const within24 = scheduled >= now.getTime() && scheduled - now.getTime() <= 24 * 60 * 60 * 1000
                    const values: Record<string, ReactNode> = {
                      Candidate: candidateName,
                      'Role ID': roleId, 'Role Name': roleName, Client: client,
                      Round: `R${interview.round}`, 'Round Type': INTERVIEW_ROUND_TYPES.find((item) => item.value === interview.roundType)?.label ?? '-',
                      Mode: interview.mode.replace('_', ' '), 'Interview Date': formatDate(interview.scheduledAt.slice(0, 10)),
                      'Interview Time': formatTime(interview.scheduledAt), Interviewers: interviewers,
                      'Interview Panel Name': interview.interviewPanelName || '-', Status: statusLabel(interview.status),
                      Outcome: interview.outcome, Feedback: interview.feedback || '-',
                      'Comment Section': interview.commentSection || '-',
                      'Meeting Link': interview.meetingLink ? <a href={interview.meetingLink} target="_blank" rel="noopener noreferrer" className="text-brand-600 underline">Join</a> : '-',
                      Attachments: interview.attachments?.length ? <span>{interview.attachments.length} files</span> : '-',
                      Actions: (
                        <div className="flex gap-1 whitespace-nowrap">
                          <Button size="sm" variant="secondary" onClick={() => openForm(interview)}>Edit</Button>
                          <Button size="sm" variant="secondary" onClick={() => setViewing(interview)}>View</Button>
                          {interview.outcome === 'passed' && <Button size="sm" variant="secondary" onClick={() => openForm(undefined, interview)}>Schedule next round</Button>}
                          {within24 && (reminderExists(interview) ? <span className="text-xs text-tone-green">Reminder set</span> : <Button size="sm" variant="secondary" icon={<BellPlus size={14} />} onClick={() => addReminder(interview)}>Remind</Button>)}
                        </div>
                      ),
                    }
                    return (
                      <tr key={interview.id} className={`h-14 ${interview.status === 'completed' && !interview.feedback.trim() ? 'bg-tone-orange/10' : ''}`}>
                        {columns.map(([label, width]) => <td key={label} style={{ minWidth: width }} className={`border-b border-line px-4 py-3 align-middle ${label === 'Candidate' ? 'sticky left-0 z-10 bg-surface' : ''} ${label === 'Actions' ? 'sticky right-0 z-10 bg-surface' : ''}`}><span className={['Role Name', 'Client', 'Interview Panel Name', 'Comment Section', 'Feedback'].includes(label) ? 'line-clamp-2' : 'whitespace-nowrap'}>{values[label]}</span></td>)}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </section>
          )
        })}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Interview' : 'Schedule Interview'} width="max-w-4xl" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Close</Button><Button onClick={() => void save()}>{editing ? 'Save' : 'Schedule Interview'}</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Candidate"><Select value={draft.candidateId} placeholder="Select candidate" options={candidateOptions} onChange={(event) => {
            const candidate = getCandidateById(event.target.value)
            setDraft((previous) => ({ ...previous, candidateId: event.target.value, requirementId: candidate?.requirementId || previous.requirementId }))
          }} /></Field>
          {!selectedCandidate?.requirementId && <Field label="Requirement"><Select value={draft.requirementId} placeholder="Select requirement" options={requirements.map((item) => ({ value: item.id, label: `${item.roleId || '-'} · ${item.title || '-'}` }))} onChange={(event) => setDraft((previous) => ({ ...previous, requirementId: event.target.value }))} /></Field>}
          <Field label="Role ID"><Input value={resolvedRequirement?.roleId || '-'} readOnly /></Field>
          <Field label="Role Name"><Input value={resolvedRequirement?.title || '-'} readOnly /></Field>
          <Field label="Client"><Input value={clientName} readOnly /></Field>
          <Field label="Round"><Input type="number" min={1} value={draft.round} onChange={(event) => setDraft((previous) => ({ ...previous, round: Number(event.target.value) }))} /></Field>
          <Field label="Round Type"><Select value={draft.roundType} options={INTERVIEW_ROUND_TYPES} onChange={(event) => setDraft((previous) => ({ ...previous, roundType: event.target.value as Interview['roundType'] }))} /></Field>
          <Field label="Mode"><Select value={draft.mode} options={[{ value: 'video', label: 'Video' }, { value: 'phone', label: 'Phone' }, { value: 'in_person', label: 'In person' }]} onChange={(event) => setDraft((previous) => ({ ...previous, mode: event.target.value as Interview['mode'] }))} /></Field>
          <Field label="Interview Date"><Input type="date" value={draft.date} onChange={(event) => setDraft((previous) => ({ ...previous, date: event.target.value }))} /></Field>
          <Field label="Time"><Input type="time" value={draft.time} onChange={(event) => setDraft((previous) => ({ ...previous, time: event.target.value }))} /></Field>
          <Field label="Duration"><Select value={String(draft.duration)} options={[30, 45, 60, 90].map((item) => ({ value: String(item), label: `${item} minutes` }))} onChange={(event) => setDraft((previous) => ({ ...previous, duration: Number(event.target.value) }))} /></Field>
          <Field label="Interviewers" className="col-span-2"><Input value={draft.interviewers} onChange={(event) => setDraft((previous) => ({ ...previous, interviewers: event.target.value }))} /></Field>
          <Field label="Interview Panel Name" className="col-span-2"><Input value={draft.interviewPanelName} onChange={(event) => setDraft((previous) => ({ ...previous, interviewPanelName: event.target.value }))} /></Field>
          <Field label="Status"><Select value={draft.status} options={INTERVIEW_STATUSES} onChange={(event) => setDraft((previous) => ({ ...previous, status: event.target.value as Interview['status'] }))} /></Field>
          <Field label="Outcome"><Select value={draft.outcome} options={[{ value: 'pending', label: 'Pending' }, { value: 'passed', label: 'Passed' }, { value: 'failed', label: 'Failed' }]} onChange={(event) => setDraft((previous) => ({ ...previous, outcome: event.target.value as Interview['outcome'] }))} /></Field>
          <Field label="Feedback" className="col-span-2"><Textarea value={draft.feedback} onChange={(event) => setDraft((previous) => ({ ...previous, feedback: event.target.value }))} /></Field>
          <Field label="Comment Section" className="col-span-2"><Textarea value={draft.commentSection} onChange={(event) => setDraft((previous) => ({ ...previous, commentSection: event.target.value }))} /></Field>
          <Field label="Meeting Link" className="col-span-2"><Input value={draft.meetingLink} onChange={(event) => setDraft((previous) => ({ ...previous, meetingLink: event.target.value }))} /></Field>
          <div className="col-span-2">
            <div className="mb-2 text-sm font-medium">Attachments</div>
            <FileUpload label="Interview attachments" multiple acceptedExtensions={['.png', '.jpg', '.jpeg', '.mp3', '.m4a', '.wav', '.mp4', '.webm', '.mov', '.pdf', '.doc', '.docx', '.txt', '.vtt', '.srt']} maxSizeBytes={50 * 1024 * 1024} onChange={() => undefined} onFilesChange={handleFiles} />
            {[...draft.attachments.map((item) => ({ attachment: item, file: undefined as File | undefined })), ...newFiles.map((file) => ({ attachment: undefined as InterviewAttachment | undefined, file }))].map((item, index) => (
              <div key={item.attachment?.fileId ?? item.file?.name ?? index} className="mt-2 flex items-center justify-between rounded border border-line px-3 py-2 text-sm">
                <span>{item.attachment?.label ?? (/\.(png|jpe?g)$/i.test(item.file?.name ?? '') ? 'Screenshot' : /\.(mp3|m4a|wav|mp4|webm|mov)$/i.test(item.file?.name ?? '') ? 'Recording' : 'Transcript')}: {item.attachment?.fileName ?? item.file?.name} ({formatSize(item.attachment?.fileSize ?? item.file?.size)})</span>
                {item.attachment ? <div className="flex gap-1"><Can permission="recruitment.candidate_document.view"><><Button size="sm" variant="secondary" onClick={() => void openAttachment(item.attachment!)}>View</Button><Button size="sm" variant="secondary" onClick={() => void downloadAttachment(item.attachment!)}>Download</Button></></Can><Button size="sm" variant="secondary" onClick={() => void removeAttachment(item.attachment!)}>Remove</Button></div> : <Button size="sm" variant="secondary" onClick={() => setNewFiles((previous) => previous.filter((_, i) => i !== index - draft.attachments.length))}>Remove</Button>}
              </div>
            ))}
            <p className="mt-2 text-xs text-ink-500">Attachments are stored only in this user's browser until a real back end exists.</p>
          </div>
          {conflict && <p className="col-span-2 text-sm text-tone-red">Warning: this candidate already has another interview at the same date and time.</p>}
          {error && <p className="col-span-2 text-sm text-tone-red">{error}</p>}
        </div>
      </Modal>

      {viewing && (() => {
        const candidate = getCandidateById(viewing.candidateId)
        const requirement = getRequirementById(viewing.requirementId)
        const client = requirement ? getClientById(requirement.clientId)?.companyName || requirement.clientName || requirement.client || '-' : '-'
        const details: Array<[string, ReactNode]> = [
          ['Candidate', candidate?.candidateName || candidate?.name || '-'], ['Role ID', requirement?.roleId || '-'], ['Role Name', requirement?.title || '-'], ['Client', client],
          ['Round', `R${viewing.round}`], ['Round Type', INTERVIEW_ROUND_TYPES.find((item) => item.value === viewing.roundType)?.label || '-'], ['Mode', viewing.mode],
          ['Interview Date', formatDate(viewing.scheduledAt.slice(0, 10))], ['Interview Time', formatTime(viewing.scheduledAt)], ['Duration', `${viewing.duration} minutes`],
          ['Interviewers', viewing.interviewers.join(', ') || '-'], ['Interview Panel Name', viewing.interviewPanelName || '-'], ['Status', statusLabel(viewing.status)], ['Outcome', viewing.outcome],
          ['Feedback', <span className="whitespace-pre-wrap">{viewing.feedback || '-'}</span>], ['Comment Section', <span className="whitespace-pre-wrap">{viewing.commentSection || '-'}</span>],
          ['Meeting Link', viewing.meetingLink ? <a href={viewing.meetingLink} target="_blank" rel="noopener noreferrer" className="text-brand-600 underline">Join</a> : '-'],
        ]
        return (
          <Modal open onClose={() => setViewing(undefined)} title="Interview Details" width="max-w-3xl" footer={<><Button variant="secondary" onClick={() => setViewing(undefined)}>Close</Button><Button onClick={() => { const item = viewing; setViewing(undefined); openForm(item) }}>Edit</Button></>}>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              {details.map(([label, value]) => <div key={label} className={label === 'Feedback' || label === 'Comment Section' ? 'col-span-2' : ''}><div className="text-xs font-semibold text-ink-500">{label}</div><div className="mt-1 text-sm text-ink-900">{value}</div></div>)}
              <div className="col-span-2">
                <div className="text-xs font-semibold text-ink-500">Attachments</div>
                <Can permission="recruitment.candidate_document.view"><div className="mt-2 space-y-2">{(viewing.attachments ?? []).map((attachment) => <div key={attachment.fileId} className="flex items-center justify-between rounded border border-line px-3 py-2"><span className="text-sm">{attachment.label}: {attachment.fileName} ({formatSize(attachment.fileSize)})</span><span className="flex gap-1"><Button size="sm" variant="secondary" onClick={() => void openAttachment(attachment)}>View</Button><Button size="sm" variant="secondary" onClick={() => void downloadAttachment(attachment)}>Download</Button></span></div>)}{!(viewing.attachments?.length) && <span className="text-sm">-</span>}</div></Can>
              </div>
            </div>
          </Modal>
        )
      })()}
    </>
  )
}
