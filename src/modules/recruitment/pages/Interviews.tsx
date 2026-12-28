import { useEffect, useMemo, useState } from 'react'
import { BellPlus, CalendarDays, CheckCircle, Clock, MessageSquareWarning } from 'lucide-react'
import {
  Board,
  BoardToolbar,
  Button,
  Field,
  Input,
  Modal,
  Select,
  StatCard,
  Textarea,
  searchRows,
} from '@/components/ui'
import { useCurrentUser } from '@/core/auth/authStore'
import { userById } from '@/core/auth/users'
import { categoryById } from '@/core/reminders/categories'
import { useReminders } from '@/core/reminders/reminderStore'
import { todayStr } from '@/core/utils'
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
  deletedRecordLabel,
  type Interview,
  type Submission,
} from '@/modules/recruitment/data'
import { canManageRecruitmentRecord, ConfirmDeleteModal } from '@/modules/recruitment/RecruitmentCrud'

type InterviewDraft = {
  submissionId: string
  round: number
  roundType: Interview['roundType']
  mode: Interview['mode']
  scheduledAt: string
  interviewers: string
  status: Interview['status']
  outcome: Interview['outcome']
  feedback: string
}

const toLocalInput = (value: string) => {
  if (!value) return ''
  return value.length === 16 ? value : value.slice(0, 16)
}

const ROUND_OPTIONS = INTERVIEW_ROUND_TYPES
const MODE_OPTIONS = [
  { value: 'video', label: 'Video', tone: 'blue' as const },
  { value: 'phone', label: 'Phone', tone: 'gray' as const },
  { value: 'in_person', label: 'In person', tone: 'purple' as const },
]
const OUTCOME_OPTIONS = [
  { value: 'pending', label: 'Pending', tone: 'gray' as const },
  { value: 'passed', label: 'Passed', tone: 'green' as const },
  { value: 'failed', label: 'Failed', tone: 'red' as const },
]

function interviewDraft(interview?: Interview): InterviewDraft {
  return {
    submissionId: interview?.submissionId ?? '',
    round: interview?.round ?? 1,
    roundType: interview?.roundType ?? 'hr',
    mode: interview?.mode ?? 'video',
    scheduledAt: toLocalInput(interview?.scheduledAt ?? ''),
    interviewers: interview?.interviewers.join(', ') ?? '',
    status: interview?.status ?? 'scheduled',
    outcome: interview?.outcome ?? 'pending',
    feedback: interview?.feedback ?? '',
  }
}

export function Interviews() {
  const me = useCurrentUser()
  const interviews = useInterviews((state) => state.items)
  const addInterview = useInterviews((state) => state.add)
  const updateInterview = useInterviews((state) => state.update)
  const removeInterview = useInterviews((state) => state.remove)
  const submissions = useSubmissions((state) => state.items)
  const updateSubmission = useSubmissions((state) => state.update)
  const candidates = useCandidates((state) => state.items)
  const requirements = useRequirements((state) => state.items)
  const reminders = useReminders((state) => state.items)
  const [q, setQ] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Interview>()
  const [draft, setDraft] = useState<InterviewDraft>(interviewDraft())
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Interview>()
  const [notice, setNotice] = useState('')

  const visibleSubmissionIds = useMemo(
    () =>
      new Set(
        submissions
          .filter((submission) => {
            if (me.role === 'recruiter') return submission.recruiterId === me.id
            if (me.role === 'senior_recruiter') return submission.recruiterId === 'u-jagdish' || submission.recruiterId === 'u-soundarya'
            return true
          })
          .map((submission) => submission.id),
      ),
    [submissions, me.role, me.id],
  )

  const visibleInterviews = interviews.filter((interview) => visibleSubmissionIds.has(interview.submissionId))
  const submissionById = (id: string) => submissions.find((submission) => submission.id === id)
  const candidateForSubmission = (submission?: Submission) =>
    candidates.find((candidate) => candidate.id === submission?.candidateId)
  const requirementForSubmission = (submission?: Submission) =>
    requirements.find((requirement) => requirement.id === submission?.requirementId)

  const openModal = (interview?: Interview) => {
    setEditing(interview)
    setDraft(interviewDraft(interview))
    setError('')
    setModalOpen(true)
  }

  useEffect(() => {
    if (!modalOpen) setError('')
  }, [modalOpen])

  const selectedSubmission = submissionById(draft.submissionId)
  const selectedCandidate = selectedSubmission ? getCandidateById(selectedSubmission.candidateId) : undefined
  const selectedRequirement = selectedSubmission ? getRequirementById(selectedSubmission.requirementId) : undefined
  const selectedClient = selectedSubmission ? getClientById(selectedSubmission.clientId) : undefined

  const conflict = useMemo(() => {
    if (!draft.submissionId || !draft.scheduledAt || !selectedCandidate) return false
    return interviews.some((interview) => {
      if (editing && interview.id === editing.id) return false
      const otherSubmission = submissionById(interview.submissionId)
      return otherSubmission?.candidateId === selectedCandidate.id
        && toLocalInput(interview.scheduledAt) === draft.scheduledAt
    })
  }, [draft.submissionId, draft.scheduledAt, selectedCandidate, interviews, editing])

  const save = () => {
    if (!draft.submissionId || !draft.scheduledAt) {
      setError('Choose a submission and schedule date/time.')
      return
    }
    const submission = submissionById(draft.submissionId)
    if (!submission) return
    const interviewFields = {
      submissionId: draft.submissionId,
      round: Number(draft.round),
      roundType: draft.roundType,
      mode: draft.mode,
      scheduledAt: draft.scheduledAt,
      interviewers: draft.interviewers.split(',').map((name) => name.trim()).filter(Boolean),
      status: draft.status,
      outcome: draft.outcome,
      feedback: draft.feedback,
      recruiterId: submission.recruiterId,
    }
    if (editing) {
      updateInterview(editing.id, interviewFields)
      setNotice('Interview updated successfully.')
    } else {
      addInterview(interviewFields)
      setNotice('Interview scheduled successfully.')
    }

    if (draft.status === 'scheduled' && draft.round === 1) {
      updateSubmission(submission.id, { status: 'interview_scheduled' })
    }
    setModalOpen(false)
    setEditing(undefined)
  }

  const scheduleNextRound = (interview: Interview) => {
    setEditing(undefined)
    setDraft({
      ...interviewDraft(),
      submissionId: interview.submissionId,
      round: interview.round + 1,
      roundType: interview.roundType,
      status: 'scheduled',
      outcome: 'pending',
    })
    setError('')
    setModalOpen(true)
  }

  const now = new Date()
  const today = todayStr()
  const sevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
  const interviewsToday = visibleInterviews.filter((interview) => interview.scheduledAt.slice(0, 10) === today).length
  const interviewsNext7 = visibleInterviews.filter((interview) => {
    const date = new Date(interview.scheduledAt)
    return date >= now && date <= sevenDays
  }).length
  const pendingFeedback = visibleInterviews.filter((interview) => interview.status === 'completed' && !interview.feedback.trim()).length
  const decided = visibleInterviews.filter((interview) => interview.outcome === 'passed' || interview.outcome === 'failed')
  const passed = decided.filter((interview) => interview.outcome === 'passed').length
  const passRate = decided.length ? Math.round((passed / decided.length) * 100) : 0

  const rows = visibleInterviews.map((interview) => {
    const submission = submissionById(interview.submissionId)
    const candidate = submission ? getCandidateById(submission.candidateId) : undefined
    const requirement = submission ? getRequirementById(submission.requirementId) : undefined
    const client = submission ? getClientById(submission.clientId) : undefined
    return {
      ...interview,
      candidateName: candidate?.candidateName ?? candidate?.name ?? deletedRecordLabel(submission?.candidateId),
      clientName: client?.companyName ?? requirement?.clientName ?? requirement?.client ?? '—',
      requirementTitle: requirement?.title ?? deletedRecordLabel(submission?.requirementId),
      interviewerText: interview.interviewers.map((interviewer) => userById(interviewer)?.name ?? interviewer).join(', '),
    }
  })

  const hasReminder = (interview: Interview) =>
    reminders.some((reminder) => reminder.link === `/recruitment/interviews#${interview.id}`)

  const addReminder = (interview: Interview) => {
    const submission = submissionById(interview.submissionId)
    const candidate = candidateForSubmission(submission)
    useReminders.getState().add({
      title: `Interview in 24 hours: ${candidate?.candidateName ?? candidate?.name ?? 'Candidate'}`,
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

  return (
    <>
      {notice && <p className="mb-3 text-sm text-tone-green" role="status">{notice}</p>}
      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <StatCard label="Interviews today" value={interviewsToday} icon={CalendarDays} tone="blue" />
        <StatCard label="Next 7 days" value={interviewsNext7} icon={Clock} tone="teal" />
        <StatCard label="Pending feedback" value={pendingFeedback} icon={MessageSquareWarning} tone="orange" />
        <StatCard label="Pass rate" value={`${passRate}%`} icon={CheckCircle} tone="green" />
      </div>
      <BoardToolbar search={q} onSearch={setQ} newLabel="Schedule interview" onNew={() => openModal()} />
      <Board
        rows={searchRows(rows, q, (row) => `${row.candidateName} ${row.clientName} ${row.interviewerText}`)}
        groups={INTERVIEW_STATUSES.map(({ value, label, tone }) => ({ id: value, label, tone }))}
        groupOf={(row) => row.status}
        titleHeader="Candidate"
        title={(row) => (
          <div className="flex items-center justify-between gap-2">
            <span className={row.status === 'completed' && !row.feedback.trim() ? 'text-tone-red' : undefined}>{row.candidateName}</span>
            {canManageRecruitmentRecord(me, row.recruiterId) && (
              <span className="flex gap-1">
                <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); openModal(row) }}>Edit</Button>
                <Button size="sm" variant="danger" onClick={(event) => { event.stopPropagation(); setDeleting(row) }}>Delete</Button>
              </span>
            )}
          </div>
        )}
        emptyText="No interviews"
        columns={[
          { key: 'round', header: 'Round', value: (row) => `R${row.round} · ${ROUND_OPTIONS.find((option) => option.value === row.roundType)?.label}` },
          { key: 'requirement', header: 'Requirement', value: (row) => row.requirementTitle },
          { key: 'client', header: 'Client', value: (row) => row.clientName },
          { key: 'scheduled', header: 'Scheduled', type: 'date', noOverdue: true, value: (row) => row.scheduledAt.slice(0, 10) },
          { key: 'interviewers', header: 'Interviewers', value: (row) => row.interviewerText },
          {
            key: 'actions',
            header: 'Actions',
            type: 'custom',
            width: 240,
            render: (row) => {
              const scheduled = new Date(row.scheduledAt).getTime()
              const within24h = scheduled >= now.getTime() && scheduled - now.getTime() <= 24 * 60 * 60 * 1000
              return (
                <div className="flex justify-center gap-1">
                  {row.outcome === 'passed' && (
                    <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); scheduleNextRound(row) }}>Next round</Button>
                  )}
                  {within24h && row.status === 'scheduled' && (
                    hasReminder(row) ? (
                      <span className="text-xs text-tone-green">Reminder set</span>
                    ) : (
                      <Button size="sm" variant="secondary" icon={<BellPlus size={14} />} onClick={(event) => { event.stopPropagation(); addReminder(row) }}>Remind</Button>
                    )
                  )}
                </div>
              )
            },
          },
        ]}
      />
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit interview' : 'Schedule interview'}
        width="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save}>{editing ? 'Save interview' : 'Schedule interview'}</Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Submission" className="col-span-2">
            <Select
              value={draft.submissionId}
              placeholder="Select submission"
              options={submissions
                .filter((submission) => visibleSubmissionIds.has(submission.id))
                .map((submission) => {
                  const candidate = candidateForSubmission(submission)
                  const requirement = requirementForSubmission(submission)
                  return { value: submission.id, label: `${candidate?.candidateName ?? candidate?.name ?? 'Candidate'} · ${requirement?.title ?? 'Requirement'}` }
                })}
              onChange={(event) => setDraft((previous) => ({ ...previous, submissionId: event.target.value }))}
            />
          </Field>
          {selectedSubmission && (
            <>
              <Field label="Candidate"><Input readOnly value={selectedCandidate?.candidateName ?? selectedCandidate?.name ?? deletedRecordLabel(selectedSubmission.candidateId)} /></Field>
              <Field label="Client"><Input readOnly value={selectedClient?.companyName ?? selectedRequirement?.clientName ?? selectedRequirement?.client ?? '—'} /></Field>
              <Field label="Requirement" className="col-span-2"><Input readOnly value={selectedRequirement?.title ?? deletedRecordLabel(selectedSubmission.requirementId)} /></Field>
            </>
          )}
          <Field label="Round"><Input type="number" min={1} value={draft.round} onChange={(event) => setDraft((previous) => ({ ...previous, round: Number(event.target.value) }))} /></Field>
          <Field label="Round type"><Select value={draft.roundType} options={ROUND_OPTIONS} onChange={(event) => setDraft((previous) => ({ ...previous, roundType: event.target.value as Interview['roundType'] }))} /></Field>
          <Field label="Mode"><Select value={draft.mode} options={MODE_OPTIONS} onChange={(event) => setDraft((previous) => ({ ...previous, mode: event.target.value as Interview['mode'] }))} /></Field>
          <Field label="Date & time"><Input type="datetime-local" value={draft.scheduledAt} onChange={(event) => setDraft((previous) => ({ ...previous, scheduledAt: event.target.value }))} /></Field>
          <Field label="Interviewers (comma separated)" className="col-span-2"><Input value={draft.interviewers} onChange={(event) => setDraft((previous) => ({ ...previous, interviewers: event.target.value }))} /></Field>
          <Field label="Status"><Select value={draft.status} options={INTERVIEW_STATUSES} onChange={(event) => setDraft((previous) => ({ ...previous, status: event.target.value as Interview['status'] }))} /></Field>
          <Field label="Outcome"><Select value={draft.outcome} options={OUTCOME_OPTIONS} onChange={(event) => setDraft((previous) => ({ ...previous, outcome: event.target.value as Interview['outcome'] }))} /></Field>
          <Field label="Feedback" className="col-span-2"><Textarea value={draft.feedback} onChange={(event) => setDraft((previous) => ({ ...previous, feedback: event.target.value }))} /></Field>
          {conflict && <p className="col-span-2 text-sm text-tone-red">Warning: this candidate already has another interview at the same date and time.</p>}
          {error && <p className="col-span-2 text-sm text-tone-red">{error}</p>}
        </div>
      </Modal>
      {deleting && (
        <ConfirmDeleteModal open entity="interview" name={`round ${deleting.round}`} onCancel={() => setDeleting(undefined)} onConfirm={() => { removeInterview(deleting.id); setDeleting(undefined); setNotice('Interview deleted successfully.') }} />
      )}
    </>
  )
}
