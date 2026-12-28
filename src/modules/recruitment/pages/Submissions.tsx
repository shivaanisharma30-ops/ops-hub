import { useEffect, useState } from 'react'
import {
  Board,
  BoardToolbar,
  Button,
  Field,
  Modal,
  Select,
  Textarea,
  searchRows,
} from '@/components/ui'
import { useCurrentUser } from '@/core/auth/authStore'
import { USERS } from '@/core/auth/users'
import { todayStr } from '@/core/utils'
import {
  SUBMISSION_STATUSES,
  useCandidates,
  useRequirements,
  useSubmissions,
  useInterviews,
  useOffers,
  getCandidateById,
  getClientById,
  getRequirementById,
  deletedRecordLabel,
  type Submission,
} from '@/modules/recruitment/data'
import { canManageRecruitmentRecord, ConfirmDeleteModal } from '@/modules/recruitment/RecruitmentCrud'

type SubmissionDraft = {
  candidateId: string
  requirementId: string
  submittedOn: string
  recruiterId: string
  status: Submission['status']
  clientFeedback: string
  rejectionReason: string
}

function SubmissionModal({
  open,
  submission,
  onClose,
  onSave,
}: {
  open: boolean
  submission?: Submission
  onClose: () => void
  onSave: (draft: SubmissionDraft) => void
}) {
  const candidates = useCandidates((state) => state.items)
  const requirements = useRequirements((state) => state.items)
  const me = useCurrentUser()
  const [draft, setDraft] = useState<SubmissionDraft>({
    candidateId: '',
    requirementId: '',
    submittedOn: todayStr(),
    recruiterId: me.id,
    status: 'submitted',
    clientFeedback: '',
    rejectionReason: '',
  })
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    setDraft(
      submission
        ? {
            candidateId: submission.candidateId,
            requirementId: submission.requirementId,
            submittedOn: submission.submittedOn,
            recruiterId: submission.recruiterId,
            status: submission.status,
            clientFeedback: submission.clientFeedback,
            rejectionReason: submission.rejectionReason,
          }
        : { candidateId: '', requirementId: '', submittedOn: todayStr(), recruiterId: me.id, status: 'submitted', clientFeedback: '', rejectionReason: '' },
    )
  }, [open, submission])

  const requirement = requirements.find((item) => item.id === draft.requirementId)
  const candidateOptions = candidates
    .filter((candidate) => me.role === 'recruiter' ? candidate.recruiterId === me.id : true)
    .map((candidate) => ({ value: candidate.id, label: candidate.candidateName || candidate.name || 'Candidate' }))
  const requirementOptions = requirements
    .filter((item) => me.role === 'recruiter' ? item.recruiterId === me.id : true)
    .map((item) => ({ value: item.id, label: `${item.title} · ${item.client}` }))

  const save = () => {
    if (!draft.candidateId || !draft.requirementId) {
      setError('Choose a candidate and requirement.')
      return
    }
    if (draft.status === 'rejected' && !draft.rejectionReason.trim()) {
      const reason = window.prompt('Reason for rejection?')
      if (!reason?.trim()) {
        setError('A rejection reason is required.')
        return
      }
      onSave({ ...draft, rejectionReason: reason.trim() })
      return
    }
    onSave(draft)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={submission ? 'Edit submission' : 'Add submission'}
      width="max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>{submission ? 'Save submission' : 'Add submission'}</Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Candidate" className="col-span-2">
          <Select
            value={draft.candidateId}
            options={candidateOptions}
            placeholder="Select candidate"
            onChange={(event) => setDraft((previous) => ({ ...previous, candidateId: event.target.value }))}
          />
        </Field>
        <Field label="Recruiter" className="col-span-2">
          <Select
            value={draft.recruiterId}
            options={USERS.filter((user) => user.department === 'Recruitment').map((user) => ({ value: user.id, label: user.name }))}
            onChange={(event) => setDraft((previous) => ({ ...previous, recruiterId: event.target.value }))}
          />
        </Field>
        <Field label="Requirement" className="col-span-2">
          <Select
            value={draft.requirementId}
            options={requirementOptions}
            placeholder="Select requirement"
            onChange={(event) => setDraft((previous) => ({ ...previous, requirementId: event.target.value }))}
          />
        </Field>
        <Field label="Submitted on" className="col-span-2">
          <input
            type="date"
            className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm"
            value={draft.submittedOn}
            onChange={(event) => setDraft((previous) => ({ ...previous, submittedOn: event.target.value }))}
          />
        </Field>
        {requirement && (
          <Field label="Client" className="col-span-2">
            <input
              className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink-700"
              value={getClientById(requirement.clientId)?.companyName ?? requirement.clientName ?? requirement.client ?? '—'}
              readOnly
            />
          </Field>
        )}
        <Field label="Status" className="col-span-2">
          <Select
            value={draft.status}
            options={SUBMISSION_STATUSES}
            onChange={(event) => setDraft((previous) => ({
              ...previous,
              status: event.target.value as Submission['status'],
            }))}
          />
        </Field>
        <Field label="Client feedback" className="col-span-2">
          <Textarea
            value={draft.clientFeedback}
            onChange={(event) => setDraft((previous) => ({ ...previous, clientFeedback: event.target.value }))}
          />
        </Field>
        {draft.status === 'rejected' && (
          <Field label="Rejection reason" className="col-span-2">
            <Textarea
              value={draft.rejectionReason}
              onChange={(event) => setDraft((previous) => ({ ...previous, rejectionReason: event.target.value }))}
            />
          </Field>
        )}
        {error && <p className="col-span-2 text-sm text-tone-red">{error}</p>}
      </div>
    </Modal>
  )
}

export function Submissions() {
  const submissions = useSubmissions((state) => state.items)
  const requirements = useRequirements((state) => state.items)
  const addSubmission = useSubmissions((state) => state.add)
  const updateSubmission = useSubmissions((state) => state.update)
  const removeSubmission = useSubmissions((state) => state.remove)
  const interviews = useInterviews((state) => state.items)
  const offers = useOffers((state) => state.items)
  const updateCandidate = useCandidates((state) => state.update)
  const me = useCurrentUser()
  const [q, setQ] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Submission>()
  const [deleting, setDeleting] = useState<Submission>()
  const [notice, setNotice] = useState('')

  const visible = submissions.filter((submission) => {
    if (me.role === 'recruiter') return submission.recruiterId === me.id
    if (me.role === 'senior_recruiter') {
      return submission.recruiterId === 'u-jagdish' || submission.recruiterId === 'u-soundarya'
    }
    return true
  })

  const rows = visible.map((submission) => ({
    ...submission,
    candidateName: getCandidateById(submission.candidateId)?.candidateName ?? getCandidateById(submission.candidateId)?.name ?? deletedRecordLabel(submission.candidateId),
    requirementTitle: getRequirementById(submission.requirementId)?.title ?? deletedRecordLabel(submission.requirementId),
    clientName: getClientById(submission.clientId)?.companyName
      ?? getRequirementById(submission.requirementId)?.clientName
      ?? getRequirementById(submission.requirementId)?.client
      ?? '—',
  }))

  const save = (draft: SubmissionDraft) => {
    if (editing) {
      const requirement = requirements.find((item) => item.id === draft.requirementId)
      updateSubmission(editing.id, {
        ...draft,
        requirementId: draft.requirementId,
        candidateId: draft.candidateId,
        clientId: requirement?.clientId ?? editing.clientId,
        submittedOn: draft.submittedOn,
        recruiterId: draft.recruiterId,
      })
      setModalOpen(false)
      setEditing(undefined)
      setNotice('Submission updated successfully.')
      return
    }

    const duplicate = submissions.some(
      (submission) => submission.candidateId === draft.candidateId && submission.requirementId === draft.requirementId,
    )
    if (duplicate) {
      window.alert('This candidate has already been submitted to this requirement.')
      return
    }

    const requirement = requirements.find((item) => item.id === draft.requirementId)
    if (!requirement) return
    addSubmission({
      candidateId: draft.candidateId,
      requirementId: draft.requirementId,
      clientId: requirement.clientId ?? '',
      recruiterId: draft.recruiterId,
      submittedOn: draft.submittedOn,
      status: draft.status,
      clientFeedback: draft.clientFeedback,
      rejectionReason: draft.rejectionReason,
    })
    updateCandidate(draft.candidateId, { status: 'screening' })
    setModalOpen(false)
    setNotice('Submission added successfully.')
  }

  return (
    <>
      {notice && <p className="mb-3 text-sm text-tone-green" role="status">{notice}</p>}
      <BoardToolbar
        search={q}
        onSearch={setQ}
        newLabel="Add submission"
        onNew={() => { setEditing(undefined); setModalOpen(true) }}
      />
      <Board
        rows={searchRows(rows, q, (row) => `${row.candidateName} ${row.clientName} ${row.requirementTitle}`)}
        groups={SUBMISSION_STATUSES.map(({ value, label, tone }) => ({ id: value, label, tone }))}
        groupOf={(row) => row.status}
        titleHeader="Candidate"
        title={(row) => (
          <div className="flex items-center justify-between gap-2">
            <span>{row.candidateName}</span>
            {canManageRecruitmentRecord(me, row.recruiterId) && (
              <span className="flex gap-1">
                <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); setEditing(row); setModalOpen(true) }}>Edit</Button>
                <Button size="sm" variant="danger" onClick={(event) => { event.stopPropagation(); setDeleting(row) }}>Delete</Button>
              </span>
            )}
          </div>
        )}
        emptyText="No submissions"
        columns={[
          { key: 'requirement', header: 'Requirement', value: (row) => row.requirementTitle },
          { key: 'client', header: 'Client', value: (row) => row.clientName },
          { key: 'recruiter', header: 'Recruiter', type: 'person', value: (row) => row.recruiterId },
          { key: 'submitted', header: 'Submitted', type: 'date', value: (row) => row.submittedOn },
          {
            key: 'feedback',
            header: 'Feedback',
            type: 'custom',
            render: (row) => (
              <span title={row.clientFeedback || row.rejectionReason} className="block truncate">
                {row.status === 'rejected' ? row.rejectionReason || '—' : row.clientFeedback || '—'}
              </span>
            ),
          },
        ]}
      />
      <SubmissionModal
        open={modalOpen}
        submission={editing}
        onClose={() => { setModalOpen(false); setEditing(undefined) }}
        onSave={save}
      />
      {deleting && (
        <ConfirmDeleteModal
          open
          entity="submission"
          name={`${getCandidateById(deleting.candidateId)?.candidateName ?? getCandidateById(deleting.candidateId)?.name ?? deletedRecordLabel(deleting.candidateId)} → ${getRequirementById(deleting.requirementId)?.title ?? deletedRecordLabel(deleting.requirementId)}`}
          links={(() => {
            const links: string[] = []
            const ints = interviews.filter((item) => item.submissionId === deleting.id)
            const offs = offers.filter((item) => item.submissionId === deleting.id)
            if (ints.length) links.push(`${ints.length} interview(s)`)
            if (offs.length) links.push(`${offs.length} offer(s)`)
            return links
          })()}
          onCancel={() => setDeleting(undefined)}
          onConfirm={() => { removeSubmission(deleting.id); setDeleting(undefined); setNotice('Submission deleted successfully.') }}
        />
      )}
    </>
  )
}
