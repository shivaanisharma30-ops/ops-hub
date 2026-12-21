import { useEffect, useState } from 'react'
import { CheckCircle, CircleDollarSign, Clock3, TrendingUp } from 'lucide-react'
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
import { Can } from '@/core/auth/Can'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { logActivity } from '@/core/activity/activityStore'
import { todayStr } from '@/core/utils'
import {
  OFFER_STATUSES,
  useCandidates,
  useClients,
  useOffers,
  useRequirements,
  useSubmissions,
  type Offer,
  type Submission,
} from '@/modules/recruitment/data'
import { canManageRecruitmentRecord, ConfirmDeleteModal } from '@/modules/recruitment/RecruitmentCrud'

type OfferDraft = {
  submissionId: string
  offerDate: string
  offeredCtc: string
  offerLetterFileName: string
  status: Offer['status']
  expectedJoiningDate: string
  actualJoiningDate: string
  notes: string
}

const draftFromOffer = (offer?: Offer): OfferDraft => ({
  submissionId: offer?.submissionId ?? '',
  offerDate: offer?.offerDate ?? todayStr(),
  offeredCtc: offer ? String(offer.offeredCtc) : '',
  offerLetterFileName: offer?.offerLetterFileName ?? '',
  status: offer?.status ?? 'offer_made',
  expectedJoiningDate: offer?.expectedJoiningDate ?? '',
  actualJoiningDate: offer?.actualJoiningDate ?? '',
  notes: offer?.notes ?? '',
})

export function Offers() {
  const me = useCurrentUser()
  const offers = useOffers((state) => state.items)
  const addOffer = useOffers((state) => state.add)
  const updateOffer = useOffers((state) => state.update)
  const removeOffer = useOffers((state) => state.remove)
  const submissions = useSubmissions((state) => state.items)
  const candidates = useCandidates((state) => state.items)
  const requirements = useRequirements((state) => state.items)
  const clients = useClients((state) => state.items)
  const updateCandidate = useCandidates((state) => state.update)
  const canSeeSalary = useCan('recruitment.salary.view')
  const canSeeLetters = useCan('recruitment.offer_letter.view')
  const [q, setQ] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Offer>()
  const [draft, setDraft] = useState<OfferDraft>(draftFromOffer())
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Offer>()
  const [notice, setNotice] = useState('')

  const submissionById = (id: string) => submissions.find((submission) => submission.id === id)
  const candidateForSubmission = (submission?: Submission) =>
    candidates.find((candidate) => candidate.id === submission?.candidateId)

  const visible = offers.filter((offer) => {
    const candidate = candidates.find((item) => item.id === offer.candidateId)
    if (me.role === 'recruiter') return candidate?.recruiterId === me.id
    if (me.role === 'senior_recruiter') return candidate?.recruiterId === 'u-jagdish' || candidate?.recruiterId === 'u-soundarya'
    return true
  })

  const openModal = (offer?: Offer) => {
    setEditing(offer)
    setDraft(draftFromOffer(offer))
    setError('')
    setModalOpen(true)
  }

  useEffect(() => {
    if (!modalOpen) return
    if (canSeeSalary) logActivity({ module: 'recruitment', action: 'viewed', entity: 'recruitment.offer.salary', entityId: editing?.id, detail: 'Viewed offer salary data' })
  }, [modalOpen, editing?.id, canSeeSalary])

  useEffect(() => {
    if (!modalOpen) return
    if (canSeeLetters) logActivity({ module: 'recruitment', action: 'viewed', entity: 'recruitment.offer.offerLetter', entityId: editing?.id, detail: 'Viewed offer letter data' })
  }, [modalOpen, editing?.id, canSeeLetters])

  const selectedSubmission = submissionById(draft.submissionId)
  const selectedCandidate = candidateForSubmission(selectedSubmission)
  const selectedRequirement = requirements.find((requirement) => requirement.id === selectedSubmission?.requirementId)
  const selectedClient = clients.find((client) => client.id === selectedSubmission?.clientId)
    ?? selectedRequirement?.client

  const save = () => {
    if (!draft.submissionId || !draft.offerDate) {
      setError('Choose a submission and offer date.')
      return
    }
    const submission = submissionById(draft.submissionId)
    if (!submission) return
    if ((draft.status === 'declined' || draft.status === 'dropped') && (!draft.notes.trim() || editing?.notes === draft.notes)) {
      const reason = window.prompt(`Reason for ${draft.status === 'declined' ? 'decline' : 'drop'}?`)
      if (!reason?.trim()) {
        setError('A reason is required.')
        return
      }
      draft.notes = `${draft.notes}${draft.notes ? '\n' : ''}${reason.trim()}`
    }

    const fields = {
      submissionId: submission.id,
      candidateId: submission.candidateId,
      requirementId: submission.requirementId,
      clientId: submission.clientId,
      recruiterId: submission.recruiterId,
      offerDate: draft.offerDate,
      offeredCtc: Number(draft.offeredCtc || 0),
      offerLetterFileName: draft.offerLetterFileName,
      status: draft.status,
      expectedJoiningDate: draft.expectedJoiningDate,
      actualJoiningDate: draft.actualJoiningDate,
      notes: draft.notes,
    }
    if (editing) {
      updateOffer(editing.id, fields)
      setNotice('Offer updated successfully.')
    } else {
      addOffer(fields)
      setNotice('Offer added successfully.')
    }

    if (draft.status === 'joined') updateCandidate(submission.candidateId, { stage: 'placed' })
    setModalOpen(false)
    setEditing(undefined)
  }

  const exportRestricted = () => {
    if (canSeeSalary) logActivity({ module: 'recruitment', action: 'exported', entity: 'recruitment.offer.salary', detail: 'Exported offer salary data' })
    if (canSeeLetters) logActivity({ module: 'recruitment', action: 'exported', entity: 'recruitment.offer.offerLetter', detail: 'Exported offer letter data' })
    const lines = visible.map((offer) => {
      const candidate = candidates.find((item) => item.id === offer.candidateId)
      const requirement = requirements.find((item) => item.id === offer.requirementId)
      const client = clients.find((item) => item.id === offer.clientId)?.companyName
      return [candidate?.name, requirement?.title, client, canSeeSalary ? offer.offeredCtc : '', canSeeLetters ? offer.offerLetterFileName : ''].join(',')
    })
    const blob = new Blob([[ 'Candidate,Requirement,Client,CTC,Offer letter', ...lines ].join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'recruitment-offers.csv'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const now = new Date()
  const month = now.getMonth()
  const year = now.getFullYear()
  const pendingResponse = visible.filter((offer) => offer.status === 'offer_made' || offer.status === 'negotiating').length
  const expectedThisMonth = visible.filter((offer) => {
    if (!offer.expectedJoiningDate) return false
    const date = new Date(offer.expectedJoiningDate)
    return date.getMonth() === month && date.getFullYear() === year
  }).length
  const accepted = visible.filter((offer) => offer.status === 'accepted' || offer.status === 'joined').length
  const joined = visible.filter((offer) => offer.status === 'joined').length
  const ratio = accepted ? Math.round((joined / accepted) * 100) : 0

  const rows = visible.map((offer) => {
    const candidate = candidates.find((item) => item.id === offer.candidateId)
    const requirement = requirements.find((item) => item.id === offer.requirementId)
    const client = clients.find((item) => item.id === offer.clientId)?.companyName ?? requirement?.client
    return {
      ...offer,
      candidateName: candidate?.name ?? 'Unknown candidate',
      requirementTitle: requirement?.title ?? 'Unknown requirement',
      clientName: client ?? 'Unknown client',
    }
  })

  const overdue = (offer: Offer) =>
    !!offer.expectedJoiningDate
    && new Date(offer.expectedJoiningDate) < new Date(todayStr())
    && offer.status !== 'joined'

  return (
    <>
      {notice && <p className="mb-3 text-sm text-tone-green" role="status">{notice}</p>}
      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <StatCard label="Pending response" value={pendingResponse} icon={Clock3} tone="orange" />
        <StatCard label="Expected joins this month" value={expectedThisMonth} icon={CircleDollarSign} tone="blue" />
        <StatCard label="Offers accepted" value={accepted} icon={CheckCircle} tone="green" />
        <StatCard label="Offer-to-join ratio" value={`${ratio}%`} icon={TrendingUp} tone="teal" />
      </div>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <BoardToolbar search={q} onSearch={setQ} newLabel="Add offer" onNew={() => openModal()} />
        </div>
        <Button size="sm" variant="secondary" onClick={exportRestricted}>Export</Button>
      </div>
      <Board
        rows={searchRows(rows, q, (row) => `${row.candidateName} ${row.clientName} ${row.requirementTitle}`)}
        groups={OFFER_STATUSES.map(({ value, label, tone }) => ({ id: value, label, tone }))}
        groupOf={(row) => row.status}
        titleHeader="Candidate"
        title={(row) => (
          <div className="flex items-center justify-between gap-2">
            <span className={overdue(row) ? 'text-tone-red' : undefined}>{row.candidateName}</span>
            {canManageRecruitmentRecord(me, row.recruiterId) && (
              <span className="flex gap-1">
                <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); openModal(row) }}>Edit</Button>
                <Button size="sm" variant="danger" onClick={(event) => { event.stopPropagation(); setDeleting(row) }}>Delete</Button>
              </span>
            )}
          </div>
        )}
        emptyText="No offers"
        columns={[
          { key: 'requirement', header: 'Requirement', value: (row) => row.requirementTitle },
          { key: 'client', header: 'Client', value: (row) => row.clientName },
          { key: 'offer-date', header: 'Offer date', type: 'date', noOverdue: true, value: (row) => row.offerDate },
          {
            key: 'ctc',
            header: 'Offered CTC',
            type: 'custom',
            render: (row) => <Can permission="recruitment.salary.view" fallback="Restricted">{row.offeredCtc} LPA</Can>,
          },
          {
            key: 'joining',
            header: 'Expected joining',
            type: 'date',
            noOverdue: true,
            value: (row) => row.expectedJoiningDate,
          },
          {
            key: 'letter',
            header: 'Offer letter',
            type: 'custom',
            render: (row) => <Can permission="recruitment.offer_letter.view" fallback="Restricted">{row.offerLetterFileName || '—'}</Can>,
          },
        ]}
      />
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit offer' : 'Add offer'}
        width="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save}>{editing ? 'Save offer' : 'Add offer'}</Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Submission" className="col-span-2">
            <Select
              value={draft.submissionId}
              placeholder="Select submission"
              options={submissions
                .filter((submission) => {
                  const candidate = candidateForSubmission(submission)
                  if (me.role === 'recruiter') return candidate?.recruiterId === me.id
                  if (me.role === 'senior_recruiter') return candidate?.recruiterId === 'u-jagdish' || candidate?.recruiterId === 'u-soundarya'
                  return true
                })
                .map((submission) => {
                  const candidate = candidateForSubmission(submission)
                  const requirement = requirements.find((item) => item.id === submission.requirementId)
                  return { value: submission.id, label: `${candidate?.name ?? 'Candidate'} · ${requirement?.title ?? 'Requirement'}` }
                })}
              onChange={(event) => setDraft((previous) => ({ ...previous, submissionId: event.target.value }))}
            />
          </Field>
          {selectedSubmission && (
            <>
              <Field label="Candidate"><Input readOnly value={selectedCandidate?.name ?? ''} /></Field>
              <Field label="Client"><Input readOnly value={typeof selectedClient === 'string' ? selectedClient : selectedClient?.companyName ?? ''} /></Field>
              <Field label="Requirement" className="col-span-2"><Input readOnly value={selectedRequirement?.title ?? ''} /></Field>
            </>
          )}
          <Field label="Offer date"><Input type="date" value={draft.offerDate} onChange={(event) => setDraft((previous) => ({ ...previous, offerDate: event.target.value }))} /></Field>
          <Field label="Status"><Select value={draft.status} options={OFFER_STATUSES} onChange={(event) => setDraft((previous) => ({ ...previous, status: event.target.value as Offer['status'] }))} /></Field>
          <Can permission="recruitment.salary.view">
            <Field label="Offered CTC (LPA)" className="col-span-2"><Input type="number" value={draft.offeredCtc} onChange={(event) => setDraft((previous) => ({ ...previous, offeredCtc: event.target.value }))} /></Field>
          </Can>
          <Can permission="recruitment.offer_letter.view">
            <Field label="Offer letter file" className="col-span-2"><Input value={draft.offerLetterFileName} onChange={(event) => setDraft((previous) => ({ ...previous, offerLetterFileName: event.target.value }))} /></Field>
          </Can>
          <Field label="Expected joining date"><Input type="date" value={draft.expectedJoiningDate} onChange={(event) => setDraft((previous) => ({ ...previous, expectedJoiningDate: event.target.value }))} /></Field>
          <Field label="Actual joining date"><Input type="date" value={draft.actualJoiningDate} onChange={(event) => setDraft((previous) => ({ ...previous, actualJoiningDate: event.target.value }))} /></Field>
          <Field label="Notes" className="col-span-2"><Textarea value={draft.notes} onChange={(event) => setDraft((previous) => ({ ...previous, notes: event.target.value }))} /></Field>
          {error && <p className="col-span-2 text-sm text-tone-red">{error}</p>}
        </div>
      </Modal>
      {deleting && (
        <ConfirmDeleteModal open entity="offer" name={`for ${candidates.find((item) => item.id === deleting.candidateId)?.name ?? 'Unknown candidate'}`} onCancel={() => setDeleting(undefined)} onConfirm={() => { removeOffer(deleting.id); setDeleting(undefined); setNotice('Offer deleted successfully.') }} />
      )}
    </>
  )
}
