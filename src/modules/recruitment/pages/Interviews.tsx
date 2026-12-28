import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { BellPlus, CalendarDays, Clock } from 'lucide-react'
import {
  BoardToolbar,
  Button,
  Field,
  Input,
  Modal,
  Select,
  StatCard,
  Textarea,
} from '@/components/ui'
import { useCurrentUser } from '@/core/auth/authStore'
import { useCan } from '@/core/auth/authStore'
import { userById } from '@/core/auth/users'
import { categoryById } from '@/core/reminders/categories'
import { useReminders } from '@/core/reminders/reminderStore'
import { todayStr, uid } from '@/core/utils'
import {
  INTERVIEW_ROUND_TYPES,
  INTERVIEW_STATUSES,
  useCandidates,
  useInterviews,
  useRequirements,
  useSubmissions,
  getCandidateById,
  getClientById,
  getRequirementById,
  type Interview,
  type InterviewAttachment,
  type InterviewAttachmentLabel,
} from '@/modules/recruitment/data'
import { downloadInvitationIcs, scheduleInterview, type InvitationDetails } from '@/modules/recruitment/scheduling'
import { deleteRecruitmentFile, getRecruitmentFile, storeRecruitmentFile } from '@/modules/recruitment/cvStorage'

type PanelMember = { name: string; email: string }

type ScheduleDraft = {
  candidateId: string
  requirementId: string
  round: number
  roundType: Interview['roundType']
  date: string
  time: string
  duration: number
  interviewPanelName: string
  panelMembers: PanelMember[]
  candidateEmail: string
  platform: Interview['platform']
  meetingLink: string
  body: string
  attachments: InterviewAttachment[]
  status: Interview['status']
  commentSection: string
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const roundOptions = INTERVIEW_ROUND_TYPES
const statusOrder: Interview['status'][] = ['select', 'rescheduled', 'on_hold', 'no_show', 'reject', 'drop']
const statusLabel = (status: Interview['status']) => INTERVIEW_STATUSES.find((item) => item.value === status)?.label ?? '-'

const toLocalInput = (value: string) => (value ? value.slice(0, 16) : '')
const splitDateTime = (value: string) => ({
  date: value?.slice(0, 10) ?? '',
  time: value?.slice(11, 16) ?? '',
})
const formatDisplayDate = (date: string) => {
  if (!date) return '-'
  const parsed = new Date(`${date}T12:00:00`)
  return Number.isNaN(parsed.getTime()) ? '-' : parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}
const displayTime = (scheduledAt: string) => {
  if (!scheduledAt) return '-'
  const value = scheduledAt.slice(11, 16)
  if (!value) return '-'
  const [hour, minute] = value.split(':').map(Number)
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour % 12 || 12
  return `${displayHour}:${String(minute).padStart(2, '0')} ${suffix}`
}

const recruiterName = (recruiterId: string) => userById(recruiterId)?.name ?? (recruiterId ? recruiterId : '-')

const emptyPanel = (): PanelMember => ({ name: '', email: '' })

export function Interviews() {
  const me = useCurrentUser()
  const canViewAttachments = useCan('recruitment.candidate_document.view')
  const interviews = useInterviews((state) => state.items)
  const addInterview = useInterviews((state) => state.add)
  const updateInterview = useInterviews((state) => state.update)
  const candidates = useCandidates((state) => state.items)
  const updateCandidate = useCandidates((state) => state.update)
  const requirements = useRequirements((state) => state.items)
  const submissions = useSubmissions((state) => state.items)
  const reminders = useReminders((state) => state.items)

  const [q, setQ] = useState('')
  const [notice, setNotice] = useState('')
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [scheduleEditing, setScheduleEditing] = useState<Interview>()
  const [scheduleDraft, setScheduleDraft] = useState<ScheduleDraft>({
    candidateId: '',
    requirementId: '',
    round: 1,
    roundType: 'hr',
    date: '',
    time: '',
    duration: 60,
    interviewPanelName: '',
    panelMembers: [emptyPanel()],
    candidateEmail: '',
    platform: 'Teams',
    meetingLink: '',
    body: '',
    attachments: [],
    status: 'select',
    commentSection: '',
  })
  const [scheduleError, setScheduleError] = useState('')
  const [bodyTouched, setBodyTouched] = useState(false)
  const [newAttachmentFiles, setNewAttachmentFiles] = useState<Partial<Record<InterviewAttachmentLabel, File>>>({})
  const [removedAttachmentIds, setRemovedAttachmentIds] = useState<string[]>([])
  const [viewing, setViewing] = useState<Interview>()
  const [attachmentPreview, setAttachmentPreview] = useState<{ label: InterviewAttachmentLabel; name: string; url: string; type: string }>()

  const visibleSubmissionIds = useMemo(
    () => new Set(submissions.filter((submission) => {
      if (me.role === 'recruiter') return submission.recruiterId === me.id
      if (me.role === 'senior_recruiter') return submission.recruiterId === 'u-jagdish' || submission.recruiterId === 'u-soundarya'
      return true
    }).map((submission) => submission.id)),
    [submissions, me.role, me.id],
  )
  const submissionById = (id: string) => submissions.find((submission) => submission.id === id)
  const visibleInterviews = interviews.filter((interview) => visibleSubmissionIds.has(interview.submissionId))

  const scheduleSubmission = (candidateId: string, requirementId: string) =>
    submissions.find((submission) => submission.candidateId === candidateId && submission.requirementId === requirementId)

  const openSchedule = (interview?: Interview) => {
    const submission = interview ? submissionById(interview.submissionId) : undefined
    const candidate = submission ? getCandidateById(submission.candidateId) : undefined
    const requirement = submission ? getRequirementById(submission.requirementId) : undefined
    const dateTime = splitDateTime(interview?.scheduledAt ?? '')
    setScheduleEditing(interview)
    setScheduleDraft({
      candidateId: candidate?.id ?? '',
      requirementId: requirement?.id ?? '',
      round: interview?.round ?? 1,
      roundType: interview?.roundType ?? 'hr',
      date: dateTime.date,
      time: dateTime.time,
      duration: interview?.duration ?? 60,
      interviewPanelName: interview?.interviewPanelName ?? '',
      panelMembers: interview?.panelMembers?.length ? interview.panelMembers.map((member) => ({ ...member })) : [emptyPanel()],
      candidateEmail: candidate?.emailId ?? '',
      platform: interview?.platform ?? 'Teams',
      meetingLink: interview?.meetingLink ?? '',
      body: '',
      attachments: interview?.attachments?.map((attachment) => ({ ...attachment })) ?? [],
      status: interview?.status ?? 'select',
      commentSection: interview?.commentSection ?? '',
    })
    setBodyTouched(false)
    setNewAttachmentFiles({})
    setRemovedAttachmentIds([])
    setScheduleError('')
    setScheduleOpen(true)
  }

  const scheduleCandidate = getCandidateById(scheduleDraft.candidateId)
  const scheduleRequirement = getRequirementById(scheduleDraft.requirementId)
  const scheduleSubmissionRow = scheduleSubmission(scheduleDraft.candidateId, scheduleDraft.requirementId)
  const scheduleConflict = Boolean(
    scheduleDraft.candidateId
    && scheduleDraft.date
    && scheduleDraft.time
    && interviews.some((interview) => {
      if (scheduleEditing?.id === interview.id) return false
      const submission = submissionById(interview.submissionId)
      return submission?.candidateId === scheduleDraft.candidateId
        && toLocalInput(interview.scheduledAt) === `${scheduleDraft.date}T${scheduleDraft.time}`
    }),
  )
  const scheduleClient = scheduleRequirement
    ? getClientById(scheduleRequirement.clientId)?.companyName ?? scheduleRequirement.clientName ?? scheduleRequirement.client ?? '-'
    : '-'
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local time'
  const subject = `Interview: ${scheduleCandidate?.candidateName || scheduleCandidate?.name || '-'} - ${scheduleRequirement?.title || '-'} (${scheduleRequirement?.roleId || '-'}) - ${scheduleClient}`
  const defaultBody = [
    `Candidate: ${scheduleCandidate?.candidateName || scheduleCandidate?.name || '-'}`,
    `Role: ${scheduleRequirement?.title || '-'}`,
    `Role ID: ${scheduleRequirement?.roleId || '-'}`,
    `Client: ${scheduleClient}`,
    `Round: ${scheduleDraft.round} (${roundOptions.find((item) => item.value === scheduleDraft.roundType)?.label ?? '-'})`,
    `Date: ${formatDisplayDate(scheduleDraft.date)}`,
    `Time: ${scheduleDraft.time || '-'} (${timezone})`,
    `Interview panel: ${scheduleDraft.interviewPanelName || '-'}`,
    `Panel members: ${scheduleDraft.panelMembers.filter((member) => member.name || member.email).map((member) => `${member.name || '-'} (${member.email || '-'})`).join(', ') || '-'}`,
    `Recruiter: ${recruiterName(scheduleSubmissionRow?.recruiterId ?? scheduleEditing?.recruiterId ?? me.id)}`,
    '',
    'Please reply to confirm.',
  ].join('\n')

  useEffect(() => {
    if (scheduleOpen && !bodyTouched) {
      setScheduleDraft((previous) => ({ ...previous, body: defaultBody }))
    }
  }, [defaultBody, scheduleOpen, bodyTouched])

  const ensureScheduleInterview = async (invitationStatus: Interview['invitationStatus']) => {
    if (!scheduleSubmissionRow || !scheduleDraft.date || !scheduleDraft.time) {
      setScheduleError('Choose a candidate, requirement, date and time.')
      return undefined
    }
    if (!scheduleDraft.candidateEmail || !emailPattern.test(scheduleDraft.candidateEmail)) {
      setScheduleError('Enter a valid candidate email.')
      return undefined
    }
    if (scheduleDraft.panelMembers.some((member) => (member.email || member.name) && (!member.email || !emailPattern.test(member.email)))) {
      setScheduleError('Enter a valid email for each panel member.')
      return undefined
    }
    for (const id of removedAttachmentIds) await deleteRecruitmentFile(id)
    const storedAttachments: InterviewAttachment[] = scheduleDraft.attachments
      .filter((attachment) => !removedAttachmentIds.includes(attachment.fileId))
    for (const label of ['Screenshot', 'Recording', 'Transcript'] as InterviewAttachmentLabel[]) {
      const file = newAttachmentFiles[label]
      if (!file) continue
      const id = `interview-${uid()}`
      await storeRecruitmentFile(id, file)
      storedAttachments.push({
        label,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        fileId: id,
      })
    }
    setNewAttachmentFiles({})
    setRemovedAttachmentIds([])
    const scheduledAt = `${scheduleDraft.date}T${scheduleDraft.time}:00`
    const fields = {
      submissionId: scheduleSubmissionRow.id,
      round: Number(scheduleDraft.round),
      roundType: scheduleDraft.roundType,
      scheduledAt,
      duration: scheduleDraft.duration,
      interviewPanelName: scheduleDraft.interviewPanelName,
      panelMembers: scheduleDraft.panelMembers.filter((member) => member.name || member.email),
      status: scheduleEditing?.status === 'rescheduled' ? 'rescheduled' as const : scheduleDraft.status,
      commentSection: scheduleDraft.commentSection,
      recruiterId: scheduleSubmissionRow.recruiterId,
      platform: scheduleDraft.platform,
      invitationStatus,
      meetingLink: scheduleDraft.meetingLink,
      attachments: storedAttachments,
    }
    if (scheduleEditing) {
      updateInterview(scheduleEditing.id, fields)
      if (scheduleCandidate && (scheduleCandidate.status === 'new' || scheduleCandidate.status === 'screening')) updateCandidate(scheduleCandidate.id, { status: 'shortlisted' })
      return scheduleEditing
    }
    const created = addInterview(fields)
    if (scheduleCandidate && (scheduleCandidate.status === 'new' || scheduleCandidate.status === 'screening')) updateCandidate(scheduleCandidate.id, { status: 'shortlisted' })
    setScheduleEditing(created)
    return created
  }

  const invitationDetails = (): InvitationDetails | undefined => {
    if (!scheduleDraft.date || !scheduleDraft.time) return undefined
    const start = new Date(`${scheduleDraft.date}T${scheduleDraft.time}:00`)
    const end = new Date(start.getTime() + scheduleDraft.duration * 60 * 1000)
    const local = (date: Date) => {
      const pad = (value: number) => String(value).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`
    }
    return {
      subject,
      body: scheduleDraft.body || defaultBody,
      start: local(start),
      end: local(end),
      attendees: [scheduleDraft.candidateEmail, ...scheduleDraft.panelMembers.map((member) => member.email).filter(Boolean)],
    }
  }

  const openInvitation = async (platform: 'Teams' | 'Outlook') => {
    await ensureScheduleInterview('prepared')
    const details = invitationDetails()
    if (details) scheduleInterview(platform, details)
  }

  const downloadIcs = async () => {
    await ensureScheduleInterview('prepared')
    const details = invitationDetails()
    if (details) downloadInvitationIcs(details)
  }

  const markSent = async () => {
    const saved = await ensureScheduleInterview('sent')
    if (saved) setNotice('Invitation marked as sent.')
  }

  const copyInvitation = async () => {
    const details = invitationDetails()
    if (!details) return
    await navigator.clipboard.writeText(`Subject: ${details.subject}\n\nAttendees: ${details.attendees.join(', ')}\n\n${details.body}`)
  }

  const formatSize = (size?: number) => size ? `${(size / 1024).toFixed(1)} KB` : '-'

  const openAttachment = async (attachment: InterviewAttachment) => {
    const blob = await getRecruitmentFile(attachment.fileId)
    if (!blob) {
      setNotice('Attachment file was not found in browser storage.')
      return
    }
    const url = URL.createObjectURL(blob)
    if (attachment.label === 'Screenshot' || attachment.label === 'Recording') {
      setAttachmentPreview({ label: attachment.label, name: attachment.fileName, url, type: blob.type || attachment.fileType || '' })
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const downloadAttachment = async (attachment: InterviewAttachment) => {
    const blob = await getRecruitmentFile(attachment.fileId)
    if (!blob) {
      setNotice('Attachment file was not found in browser storage.')
      return
    }
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = attachment.fileName || 'attachment'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
  }

  const now = new Date()
  const today = todayStr()
  const sevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
  const interviewsToday = visibleInterviews.filter((interview) => interview.scheduledAt.slice(0, 10) === today).length
  const interviewsNext7 = visibleInterviews.filter((interview) => {
    const date = new Date(interview.scheduledAt)
    return date >= now && date <= sevenDays
  }).length
  const statusNotSet = visibleInterviews.filter((interview) => interview.status === 'select').length

  const rows = visibleInterviews.map((interview) => {
    const submission = submissionById(interview.submissionId)
    const candidate = submission ? getCandidateById(submission.candidateId) : undefined
    const requirement = submission ? getRequirementById(submission.requirementId) : undefined
    const client = submission ? getClientById(submission.clientId) : undefined
    return {
      interview,
      candidateName: candidate?.candidateName ?? candidate?.name ?? '-',
      roleId: requirement?.roleId ?? '-',
      roleName: requirement?.title ?? '-',
      clientName: client?.companyName ?? requirement?.clientName ?? requirement?.client ?? '-',
      recruiter: recruiterName(interview.recruiterId),
      panelMembersText: (interview.panelMembers ?? []).map((member) => `${member.name || '-'} (${member.email || '-'})`).join(', ') || '-',
    }
  })
  const searched = rows.filter((row) => {
    const haystack = `${row.candidateName} ${row.roleId} ${row.roleName} ${row.clientName} ${row.interview.interviewPanelName} ${row.panelMembersText} ${row.recruiter}`.toLowerCase()
    return haystack.includes(q.toLowerCase())
  })

  const hasReminder = (interview: Interview) => reminders.some((reminder) => reminder.link === `/recruitment/interviews#${interview.id}`)
  const addReminder = (interview: Interview) => {
    const submission = submissionById(interview.submissionId)
    const candidate = getCandidateById(submission?.candidateId)
    useReminders.getState().add({
      title: `Interview in 24 hours: ${candidate?.candidateName || candidate?.name || 'Candidate'}`,
      category: 'hr',
      dueDate: interview.scheduledAt.slice(0, 10),
      intervals: categoryById('hr').intervals,
      ownerId: interview.recruiterId,
      escalateToId: 'u-soundarya',
      module: 'recruitment',
      status: 'open',
      priority: 'high',
      link: `/recruitment/interviews#${interview.id}`,
    })
  }

  const columns: Array<[string, string]> = [
    ['Candidate', '190px'], ['Role ID', '120px'], ['Role Name', '180px'], ['Client', '170px'], ['Round', '90px'], ['Round Type', '130px'], ['Interview Date', '150px'], ['Interview Time', '130px'], ['Interview Panel Name', '190px'], ['Panel Members', '260px'], ['Platform', '120px'], ['Invitation Status', '150px'], ['Meeting Link', '160px'], ['Attachments', '140px'], ['Recruiter', '140px'], ['Status', '140px'], ['Comment Section', '260px'], ['Actions', '150px'],
  ]

  return (
    <>
      {notice && <p className="mb-3 text-sm text-tone-green" role="status">{notice}</p>}
      <div className="mb-4 grid gap-3 md:grid-cols-3">
        <StatCard label="Interviews today" value={interviewsToday} icon={CalendarDays} tone="blue" />
        <StatCard label="Interviews in the next 7 days" value={interviewsNext7} icon={Clock} tone="teal" />
        <StatCard label="Status not set (Select)" value={statusNotSet} icon={CalendarDays} tone="orange" />
      </div>
      <BoardToolbar search={q} onSearch={setQ} newLabel="Schedule Interview" onNew={() => openSchedule()} />
      <div className="max-w-full overflow-x-scroll rounded-lg border border-line" style={{ scrollbarWidth: 'thin' }}>
        {statusOrder.map((status) => {
          const grouped = searched.filter((row) => row.interview.status === status)
          if (!grouped.length) return null
          return (
            <section key={status}>
              <div className="sticky left-0 border-b border-line bg-canvas px-4 py-3 font-semibold text-ink-900">
                {statusLabel(status)} ({grouped.length})
              </div>
              <table className="w-max border-collapse text-sm">
                <thead className="sticky top-0 z-20">
                  <tr>
                    {columns.map(([label, width]) => (
                      <th key={label} className={`border-b border-line bg-surface px-4 py-3 text-left text-xs font-semibold whitespace-nowrap ${label === 'Candidate' ? 'sticky left-0 z-30' : ''} ${label === 'Actions' ? 'sticky right-0 z-30' : ''}`} style={{ minWidth: width }}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {grouped.map((row) => {
                    const interview = row.interview
                    const scheduled = new Date(interview.scheduledAt).getTime()
                    const within24h = scheduled >= now.getTime() && scheduled - now.getTime() <= 24 * 60 * 60 * 1000
                    const values: Record<string, ReactNode> = {
                      Candidate: row.candidateName,
                      'Role ID': row.roleId,
                      'Role Name': row.roleName,
                      Client: row.clientName,
                      Round: `R${interview.round}`,
                      'Round Type': roundOptions.find((item) => item.value === interview.roundType)?.label ?? '-',
                      'Interview Date': formatDisplayDate(interview.scheduledAt.slice(0, 10)),
                      'Interview Time': displayTime(interview.scheduledAt),
                      'Interview Panel Name': interview.interviewPanelName || '-',
                      'Panel Members': row.panelMembersText,
                      Platform: interview.platform || '-',
                      'Invitation Status': interview.invitationStatus || '-',
                      'Meeting Link': interview.meetingLink ? <a className="text-brand-600 underline" href={interview.meetingLink} target="_blank" rel="noreferrer">Join</a> : '-',
                      Attachments: (
                        <div className="flex items-center gap-1 whitespace-nowrap">
                          <span>{(interview.attachments ?? []).length}</span>
                          <Button size="sm" variant="secondary" onClick={() => setViewing(interview)}>View</Button>
                        </div>
                      ),
                      Recruiter: row.recruiter,
                      Status: (
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex h-6 items-center rounded-full px-2 text-xs ${status === 'reject' ? 'bg-tone-red text-white' : status === 'on_hold' || status === 'no_show' ? 'bg-tone-orange text-white' : status === 'rescheduled' ? 'bg-tone-blue text-white' : 'bg-canvas text-ink-700'}`}>{statusLabel(status)}</span>
                          {status === 'rescheduled' && <Button size="sm" variant="secondary" onClick={() => openSchedule(interview)}>Schedule new time</Button>}
                          {within24h && (
                            hasReminder(interview)
                              ? <span className="text-xs text-tone-green">Reminder set</span>
                              : <Button size="sm" variant="secondary" icon={<BellPlus size={14} />} onClick={() => addReminder(interview)}>Remind</Button>
                          )}
                        </div>
                      ),
                      'Comment Section': interview.commentSection || '-',
                      Actions: (
                        <div className="flex gap-1 whitespace-nowrap">
                          <Button size="sm" variant="secondary" onClick={() => openSchedule(interview)}>Edit</Button>
                          <Button size="sm" variant="secondary" onClick={() => setViewing(interview)}>View</Button>
                        </div>
                      ),
                    }
                    return (
                      <tr key={interview.id} className="h-14 hover:bg-canvas">
                        {columns.map(([label, width]) => (
                          <td key={label} className={`border-b border-line px-4 py-3 align-middle ${label === 'Candidate' ? 'sticky left-0 z-10 bg-surface' : ''} ${label === 'Actions' ? 'sticky right-0 z-10 bg-surface' : ''}`} style={{ minWidth: width }}>
                            <span className={['Role Name', 'Client', 'Interview Panel Name', 'Panel Members', 'Comment Section'].includes(label) ? 'line-clamp-2' : 'whitespace-nowrap'}>{values[label]}</span>
                          </td>
                        ))}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </section>
          )
        })}
      </div>

      {viewing && (() => {
        const submission = submissionById(viewing.submissionId)
        const candidate = getCandidateById(submission?.candidateId)
        const requirement = getRequirementById(submission?.requirementId)
        const client = submission ? getClientById(submission.clientId) : undefined
        const details: Array<[string, ReactNode]> = [
          ['Candidate', candidate?.candidateName || candidate?.name || '-'],
          ['Role ID', requirement?.roleId || '-'],
          ['Role Name', requirement?.title || '-'],
          ['Client', client?.companyName || requirement?.clientName || requirement?.client || '-'],
          ['Round', viewing.round ? `R${viewing.round}` : '-'],
          ['Interview Date', formatDisplayDate(viewing.scheduledAt?.slice(0, 10) || '')],
          ['Interview Time', displayTime(viewing.scheduledAt)],
          ['Duration', viewing.duration ? `${viewing.duration} minutes` : '-'],
          ['Interview Panel Name', viewing.interviewPanelName || '-'],
          ['Meeting Link', viewing.meetingLink ? <a className="text-brand-600 underline" href={viewing.meetingLink} target="_blank" rel="noopener noreferrer">Join</a> : '-'],
          ['Comment Section', <span className="whitespace-pre-wrap">{viewing.commentSection || '-'}</span>],
        ]
        return (
          <Modal open onClose={() => { setViewing(undefined); setAttachmentPreview(undefined) }} title="Interview Details" width="max-w-3xl" footer={<><Button variant="secondary" onClick={() => { setViewing(undefined); setAttachmentPreview(undefined) }}>Close</Button><Button onClick={() => { const interview = viewing; setViewing(undefined); setAttachmentPreview(undefined); openSchedule(interview) }}>Edit</Button></>}>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              {details.map(([label, value]) => (
                <div key={label} className={label === 'Comment Section' ? 'col-span-2' : ''}>
                  <div className="text-xs font-semibold text-ink-500">{label}</div>
                  <div className="mt-1 text-sm text-ink-900">{value}</div>
                </div>
              ))}
              <div className="col-span-2">
                <div className="text-xs font-semibold text-ink-500">Attachments</div>
                <div className="mt-2 space-y-2">
                  {(viewing.attachments ?? []).map((attachment) => (
                    <div key={attachment.fileId} className="rounded border border-line px-3 py-2">
                      {canViewAttachments ? (
                        <>
                          <div className="text-sm">{attachment.label}: {attachment.fileName || '-'} ({formatSize(attachment.fileSize)})</div>
                        <div className="mt-2 flex gap-2">
                          <Button size="sm" variant="secondary" onClick={() => void openAttachment(attachment)}>View</Button>
                          <Button size="sm" variant="secondary" onClick={() => void downloadAttachment(attachment)}>Download</Button>
                        </div>
                        </>
                      ) : (
                        <div className="text-sm">{attachment.fileName || '-'}</div>
                      )}
                    </div>
                  ))}
                  {!(viewing.attachments?.length) && <div className="text-sm text-ink-500">-</div>}
                </div>
              </div>
            </div>
            {attachmentPreview && (
              <div className="mt-4 rounded border border-line p-3">
                <div className="mb-2 text-sm font-semibold">{attachmentPreview.name}</div>
                {attachmentPreview.label === 'Screenshot' ? (
                  <img src={attachmentPreview.url} alt={attachmentPreview.name} className="max-h-96 max-w-full" />
                ) : (
                  <video src={attachmentPreview.url} controls className="max-h-96 max-w-full" />
                )}
              </div>
            )}
          </Modal>
        )
      })()}

      <Modal open={scheduleOpen} onClose={() => setScheduleOpen(false)} title="Schedule Interview" width="max-w-4xl" footer={<><Button variant="secondary" onClick={() => setScheduleOpen(false)}>Close</Button><Button onClick={markSent}>Mark invitation as sent</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Candidate"><Select value={scheduleDraft.candidateId} placeholder="Select candidate" options={candidates.filter((candidate) => submissions.some((submission) => submission.candidateId === candidate.id)).map((candidate) => ({ value: candidate.id, label: candidate.candidateName || candidate.name || '-' }))} onChange={(event) => { const candidateId = event.target.value; const candidate = getCandidateById(candidateId); const requirementId = scheduleSubmission(candidateId, scheduleDraft.requirementId)?.requirementId ?? submissions.find((submission) => submission.candidateId === candidateId)?.requirementId ?? ''; setScheduleDraft((previous) => ({ ...previous, candidateId, requirementId, candidateEmail: candidate?.emailId ?? '' })) }} /></Field>
          <Field label="Requirement"><Select value={scheduleDraft.requirementId} placeholder="Select requirement" options={requirements.map((requirement) => ({ value: requirement.id, label: `${requirement.roleId || '-'} · ${requirement.title || '-'}` }))} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, requirementId: event.target.value }))} /></Field>
          <Field label="Round"><Input type="number" min={1} value={scheduleDraft.round} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, round: Number(event.target.value) }))} /></Field>
          <Field label="Round type"><Select value={scheduleDraft.roundType} options={roundOptions} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, roundType: event.target.value as Interview['roundType'] }))} /></Field>
          <Field label="Interview date"><Input type="date" value={scheduleDraft.date} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, date: event.target.value }))} /></Field>
          <Field label={`Start time (${timezone})`}><Input type="time" value={scheduleDraft.time} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, time: event.target.value }))} /></Field>
          <Field label="Duration"><Select value={String(scheduleDraft.duration)} options={[30, 45, 60, 90].map((duration) => ({ value: String(duration), label: `${duration} minutes` }))} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, duration: Number(event.target.value) }))} /></Field>
          <Field label="Platform"><Select value={scheduleDraft.platform} options={[{ value: 'Teams', label: 'Microsoft Teams' }, { value: 'Outlook', label: 'Outlook' }]} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, platform: event.target.value as Interview['platform'] }))} /></Field>
          <Field label="Interview Panel Name" className="col-span-2"><Input value={scheduleDraft.interviewPanelName} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, interviewPanelName: event.target.value }))} /></Field>
          <div className="col-span-2 space-y-2">
            <div className="text-sm font-medium">Panel members</div>
            {scheduleDraft.panelMembers.map((member, index) => (
              <div key={index} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                <Input placeholder="Name" value={member.name} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, panelMembers: previous.panelMembers.map((item, i) => i === index ? { ...item, name: event.target.value } : item) }))} />
                <Input placeholder="Email" value={member.email} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, panelMembers: previous.panelMembers.map((item, i) => i === index ? { ...item, email: event.target.value } : item) }))} />
                <Button size="sm" variant="secondary" onClick={() => setScheduleDraft((previous) => ({ ...previous, panelMembers: previous.panelMembers.filter((_, i) => i !== index) }))}>Remove</Button>
              </div>
            ))}
            <Button size="sm" variant="secondary" onClick={() => setScheduleDraft((previous) => ({ ...previous, panelMembers: [...previous.panelMembers, emptyPanel()] }))}>Add panel member</Button>
          </div>
          <Field label="Candidate email" className="col-span-2"><Input value={scheduleDraft.candidateEmail} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, candidateEmail: event.target.value }))} /></Field>
          <Field label="Meeting link (optional)" className="col-span-2"><Input value={scheduleDraft.meetingLink} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, meetingLink: event.target.value }))} /></Field>
          <Field label="Status"><Select value={scheduleDraft.status} options={INTERVIEW_STATUSES} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, status: event.target.value as Interview['status'] }))} /></Field>
          <Field label="Comment Section" className="col-span-2"><Textarea value={scheduleDraft.commentSection} onChange={(event) => setScheduleDraft((previous) => ({ ...previous, commentSection: event.target.value }))} /></Field>
          <div className="col-span-2 space-y-2">
            <div className="text-sm font-medium">Attachments</div>
            {scheduleDraft.attachments.map((attachment) => (
              <div key={attachment.fileId} className="flex items-center justify-between gap-2 rounded border border-line px-3 py-2">
                <span className="text-sm">{attachment.label}: {attachment.fileName || '-'}</span>
                <Button size="sm" variant="secondary" onClick={() => {
                  setRemovedAttachmentIds((previous) => [...previous, attachment.fileId])
                  setScheduleDraft((previous) => ({ ...previous, attachments: previous.attachments.filter((item) => item.fileId !== attachment.fileId) }))
                }}>Remove</Button>
              </div>
            ))}
            {(['Screenshot', 'Recording', 'Transcript'] as InterviewAttachmentLabel[]).map((label) => (
              <div key={label} className="grid grid-cols-[140px_1fr] items-center gap-2">
                <span className="text-sm">{label}</span>
                <Input type="file" onChange={(event) => {
                  const file = event.target.files?.[0]
                  setNewAttachmentFiles((previous) => ({ ...previous, [label]: file }))
                }} />
              </div>
            ))}
          </div>
          <div className="col-span-2 rounded-lg border border-line p-3">
            <div className="mb-2 text-sm font-semibold">Invitation preview</div>
            <div className="mb-2 text-sm"><span className="font-semibold">Subject:</span> {subject}</div>
            <div className="mb-2 text-sm"><span className="font-semibold">Attendees:</span> {[scheduleDraft.candidateEmail, ...scheduleDraft.panelMembers.map((member) => member.email).filter(Boolean)].filter(Boolean).join(', ') || '-'}</div>
            <Field label="Body"><Textarea value={scheduleDraft.body || defaultBody} onChange={(event) => { setBodyTouched(true); setScheduleDraft((previous) => ({ ...previous, body: event.target.value })) }} /></Field>
          </div>
          {scheduleError && <p className="col-span-2 text-sm text-tone-red">{scheduleError}</p>}
          {scheduleConflict && <p className="col-span-2 text-sm text-tone-red">Warning: this candidate already has another interview at the same date and time.</p>}
          <p className="col-span-2 text-xs text-ink-500">Invites are sent from your own Outlook or Teams account in the window that opens; this app does not send them.</p>
          <div className="col-span-2 flex flex-wrap gap-2">
            <Button onClick={() => openInvitation('Outlook')}>Open in Outlook</Button>
            <Button onClick={() => openInvitation('Teams')}>Open in Teams</Button>
            <Button variant="secondary" onClick={downloadIcs}>Download .ics</Button>
            <Button variant="secondary" onClick={() => void copyInvitation()}>Copy invitation text</Button>
          </div>
        </div>
      </Modal>

    </>
  )
}
