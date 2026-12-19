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
import { todayStr } from '@/core/utils'
import {
  SUBMISSION_STATUSES,
  useCandidates,
  useClients,
  useRequirements,
  useSubmissions,
  type Submission,
} from '@/modules/recruitment/data'

type SubmissionDraft = {
  candidateId: string
  requirementId: string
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
            status: submission.status,
            clientFeedback: submission.clientFeedback,
            rejectionReason: submission.rejectionReason,
          }
        : { candidateId: '', requirementId: '', status: 'submitted', clientFeedback: '', rejectionReason: '' },
    )
  }, [open, submission])

  const requirement = requirements.find((item) => item.id === draft.requirementId)
  const candidateOptions = candidates
    .filter((candidate) => me.role === 'recruiter' ? candidate.recruiterId === me.id : true)
    .map((candidate) => ({ value: candidate.id, label: candidate.name }))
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
            disabled={!!submission}
            onChange={(event) => setDraft((previous) => ({ ...previous, candidateId: event.target.value }))}
          />
        </Field>
        <Field label="Requirement" className="col-span-2">
          <Select
            value={draft.requirementId}
            options={requirementOptions}
            placeholder="Select requirement"
            disabled={!!submission}
            onChange={(event) => setDraft((previous) => ({ ...previous, requirementId: event.target.value }))}
          />
        </Field>
        {requirement && (
          <Field label="Client" className="col-span-2">
            <input
              className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink-700"
              value={requirement.client}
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
  const candidates = useCandidates((state) => state.items)
  const requirements = useRequirements((state) => state.items)
  const clients = useClients((state) => state.items)
  const addSubmission = useSubmissions((state) => state.add)
  const updateSubmission = useSubmissions((state) => state.update)
  const updateCandidate = useCandidates((state) => state.update)
  const me = useCurrentUser()
  const [q, setQ] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Submission>()

  const visible = submissions.filter((submission) => {
    if (me.role === 'recruiter') return submission.recruiterId === me.id
    if (me.role === 'senior_recruiter') {
      return submission.recruiterId === 'u-jagdish' || submission.recruiterId === 'u-soundarya'
    }
    return true
  })

  const rows = visible.map((submission) => ({
    ...submission,
    candidateName: candidates.find((candidate) => candidate.id === submission.candidateId)?.name ?? 'Unknown candidate',
    requirementTitle: requirements.find((requirement) => requirement.id === submission.requirementId)?.title ?? 'Unknown requirement',
    clientName: clients.find((client) => client.id === submission.clientId)?.companyName
      ?? requirements.find((requirement) => requirement.id === submission.requirementId)?.client
      ?? 'Unknown client',
  }))

  const save = (draft: SubmissionDraft) => {
    if (editing) {
      updateSubmission(editing.id, draft)
      setModalOpen(false)
      setEditing(undefined)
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
      clientId: requirement.clientId,
      recruiterId: me.id,
      submittedOn: todayStr(),
      status: draft.status,
      clientFeedback: draft.clientFeedback,
      rejectionReason: draft.rejectionReason,
    })
    updateCandidate(draft.candidateId, { stage: 'submitted' })
    setModalOpen(false)
  }

  return (
    <>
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
        title={(row) => row.candidateName}
        onRowClick={(row) => { setEditing(row); setModalOpen(true) }}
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
    </>
  )
}
