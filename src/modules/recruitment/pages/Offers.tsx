import { useEffect, useState } from 'react'
import { CheckCircle, CircleDollarSign, Clock3, TrendingUp } from 'lucide-react'
import {
  Board,
  BoardToolbar,
  Badge,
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
import { todayStr, uid } from '@/core/utils'
import {
  OFFER_STATUSES,
  useCandidates,
  useClients,
  useOffers,
  useRequirements,
  useSubmissions,
  getCandidateById,
  getClientById,
  getRequirementById,
  deletedRecordLabel,
  type Offer,
  type Submission,
} from '@/modules/recruitment/data'
import { canManageRecruitmentRecord, ConfirmDeleteModal } from '@/modules/recruitment/RecruitmentCrud'
import { FileUpload } from '@/modules/recruitment/components/FileUpload'
import { deleteRecruitmentFile, getRecruitmentFile, storeRecruitmentFile } from '@/modules/recruitment/cvStorage'

type OfferDraft = {
  submissionId: string
  offerDate: string
  offeredCtc: string
  offerLetterFileName: string
  offerLetterFileId: string
  offerLetterFileSize?: number
  offerLetterUploadedAt: string
  ndaFileName: string
  ndaFileId: string
  ndaFileSize?: number
  ndaUploadedAt: string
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
  offerLetterFileId: offer?.offerLetterFileId ?? '',
  offerLetterFileSize: offer?.offerLetterFileSize,
  offerLetterUploadedAt: offer?.offerLetterUploadedAt ?? '',
  ndaFileName: offer?.ndaFileName ?? '',
  ndaFileId: offer?.ndaFileId ?? '',
  ndaFileSize: offer?.ndaFileSize,
  ndaUploadedAt: offer?.ndaUploadedAt ?? '',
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
  const [documentFilter, setDocumentFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Offer>()
  const [draft, setDraft] = useState<OfferDraft>(draftFromOffer())
  const [offerLetterFile, setOfferLetterFile] = useState<File>()
  const [ndaFile, setNdaFile] = useState<File>()
  const [removeOfferLetter, setRemoveOfferLetter] = useState(false)
  const [removeNda, setRemoveNda] = useState(false)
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
    setOfferLetterFile(undefined)
    setNdaFile(undefined)
    setRemoveOfferLetter(false)
    setRemoveNda(false)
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
  const selectedCandidate = selectedSubmission ? getCandidateById(selectedSubmission.candidateId) : undefined
  const selectedRequirement = selectedSubmission ? getRequirementById(selectedSubmission.requirementId) : undefined
  const selectedClient = selectedSubmission ? getClientById(selectedSubmission.clientId) : undefined

  const save = async () => {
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

    let offerLetter = {
      offerLetterFileId: draft.offerLetterFileId || undefined,
      offerLetterFileName: draft.offerLetterFileName || undefined,
      offerLetterFileSize: draft.offerLetterFileSize,
      offerLetterUploadedAt: draft.offerLetterUploadedAt || undefined,
    }
    let nda = {
      ndaFileId: draft.ndaFileId || undefined,
      ndaFileName: draft.ndaFileName || undefined,
      ndaFileSize: draft.ndaFileSize,
      ndaUploadedAt: draft.ndaUploadedAt || undefined,
    }

    if (removeOfferLetter) {
      if (draft.offerLetterFileId) await deleteRecruitmentFile(draft.offerLetterFileId)
      offerLetter = { offerLetterFileId: undefined, offerLetterFileName: undefined, offerLetterFileSize: undefined, offerLetterUploadedAt: undefined }
    } else if (offerLetterFile) {
      const id = `offer-letter-${uid()}`
      await storeRecruitmentFile(id, offerLetterFile)
      if (draft.offerLetterFileId && draft.offerLetterFileId !== id) await deleteRecruitmentFile(draft.offerLetterFileId)
      offerLetter = { offerLetterFileId: id, offerLetterFileName: offerLetterFile.name, offerLetterFileSize: offerLetterFile.size, offerLetterUploadedAt: new Date().toISOString() }
    }

    if (removeNda) {
      if (draft.ndaFileId) await deleteRecruitmentFile(draft.ndaFileId)
      nda = { ndaFileId: undefined, ndaFileName: undefined, ndaFileSize: undefined, ndaUploadedAt: undefined }
    } else if (ndaFile) {
      const id = `nda-${uid()}`
      await storeRecruitmentFile(id, ndaFile)
      if (draft.ndaFileId && draft.ndaFileId !== id) await deleteRecruitmentFile(draft.ndaFileId)
      nda = { ndaFileId: id, ndaFileName: ndaFile.name, ndaFileSize: ndaFile.size, ndaUploadedAt: new Date().toISOString() }
    }

    const fields = {
      submissionId: submission.id,
      candidateId: submission.candidateId,
      requirementId: submission.requirementId,
      clientId: submission.clientId,
      recruiterId: submission.recruiterId,
      offerDate: draft.offerDate,
      offeredCtc: Number(draft.offeredCtc || 0),
      ...offerLetter,
      ...nda,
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

    if (draft.status === 'joined') updateCandidate(submission.candidateId, { status: 'placed' })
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
      return [candidate?.candidateName ?? candidate?.name, requirement?.title, client, canSeeSalary ? offer.offeredCtc : '', canSeeLetters ? offer.offerLetterFileName : ''].join(',')
    })
    const blob = new Blob([[ 'Candidate,Requirement,Client,CTC,Offer letter', ...lines ].join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'recruitment-offers.csv'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const openDocument = async (offer: Offer, kind: 'offer' | 'nda') => {
    const id = kind === 'offer' ? offer.offerLetterFileId : offer.ndaFileId
    if (!id) return
    const blob = await getRecruitmentFile(id)
    if (!blob) {
      setNotice('Document file was not found in browser storage.')
      return
    }
    logActivity({
      module: 'recruitment',
      action: 'viewed',
      entity: kind === 'offer' ? 'recruitment.offer.offerLetter' : 'recruitment.offer.nda',
      entityId: offer.id,
      detail: `Viewed ${kind === 'offer' ? 'offer letter' : 'NDA'}`,
    })
    window.open(URL.createObjectURL(blob), '_blank', 'noopener,noreferrer')
  }

  const downloadDocument = async (offer: Offer, kind: 'offer' | 'nda') => {
    const id = kind === 'offer' ? offer.offerLetterFileId : offer.ndaFileId
    if (!id) return
    const blob = await getRecruitmentFile(id)
    if (!blob) {
      setNotice('Document file was not found in browser storage.')
      return
    }
    logActivity({
      module: 'recruitment',
      action: 'downloaded',
      entity: kind === 'offer' ? 'recruitment.offer.offerLetter' : 'recruitment.offer.nda',
      entityId: offer.id,
      detail: `Downloaded ${kind === 'offer' ? 'offer letter' : 'NDA'}`,
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = kind === 'offer' ? (offer.offerLetterFileName || 'Offer letter') : (offer.ndaFileName || 'NDA')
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
    const candidate = getCandidateById(offer.candidateId)
    const requirement = getRequirementById(offer.requirementId)
    const client = getClientById(offer.clientId)
    return {
      ...offer,
      candidateName: candidate?.candidateName ?? candidate?.name ?? deletedRecordLabel(offer.candidateId),
      requirementTitle: requirement?.title ?? deletedRecordLabel(offer.requirementId),
      clientName: client?.companyName ?? requirement?.clientName ?? requirement?.client ?? '—',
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
          <BoardToolbar search={q} onSearch={setQ} newLabel="Add offer" onNew={() => openModal()}>
            <Select
              value={documentFilter}
              options={[
                { value: 'all', label: 'All offer documents' },
                { value: 'missing-letter', label: 'Missing offer letter' },
                { value: 'missing-nda', label: 'Missing NDA' },
              ]}
              onChange={(event) => setDocumentFilter(event.target.value)}
            />
          </BoardToolbar>
        </div>
        <Button size="sm" variant="secondary" onClick={exportRestricted}>Export</Button>
      </div>
      <Board
        rows={searchRows(
          rows.filter((row) => documentFilter === 'missing-letter'
            ? !row.offerLetterFileId
            : documentFilter === 'missing-nda'
              ? !row.ndaFileId
              : true),
          q,
          (row) => `${row.candidateName} ${row.clientName} ${row.requirementTitle}`,
        )}
        groups={OFFER_STATUSES.map(({ value, label, tone }) => ({ id: value, label, tone }))}
        groupOf={(row) => row.status}
        titleHeader="Candidate"
        title={(row) => (
          <div className="min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className={overdue(row) ? 'text-tone-red' : undefined}>{row.candidateName}</span>
              {canManageRecruitmentRecord(me, row.recruiterId) && (
                <span className="flex gap-1">
                  <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); openModal(row) }}>Edit</Button>
                  <Button size="sm" variant="danger" onClick={(event) => { event.stopPropagation(); setDeleting(row) }}>Delete</Button>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <Can
                permission="recruitment.offer_letter.view"
                fallback={
                  <>
                    <Badge tone={row.offerLetterFileId ? 'green' : 'red'}>{row.offerLetterFileId ? 'Offer letter uploaded' : 'Offer letter Missing'}</Badge>
                    <Badge tone={row.ndaFileId ? 'green' : 'red'}>{row.ndaFileId ? 'NDA signed' : 'NDA Missing'}</Badge>
                  </>
                }
              >
                {canManageRecruitmentRecord(me, row.recruiterId) ? (
                  <>
                    <Badge tone={row.offerLetterFileId ? 'green' : 'red'}>{row.offerLetterFileId ? 'Offer letter uploaded' : 'Offer letter Missing'}</Badge>
                    {row.offerLetterFileId && (
                      <>
                        <Button size="sm" variant="ghost" onClick={(event) => { event.stopPropagation(); void openDocument(row, 'offer') }}>View</Button>
                        <Button size="sm" variant="ghost" onClick={(event) => { event.stopPropagation(); void downloadDocument(row, 'offer') }}>Download</Button>
                      </>
                    )}
                    <Badge tone={row.ndaFileId ? 'green' : 'red'}>{row.ndaFileId ? 'NDA signed' : 'NDA Missing'}</Badge>
                    {row.ndaFileId && (
                      <>
                        <Button size="sm" variant="ghost" onClick={(event) => { event.stopPropagation(); void openDocument(row, 'nda') }}>View</Button>
                        <Button size="sm" variant="ghost" onClick={(event) => { event.stopPropagation(); void downloadDocument(row, 'nda') }}>Download</Button>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <Badge tone={row.offerLetterFileId ? 'green' : 'red'}>{row.offerLetterFileId ? 'Offer letter uploaded' : 'Offer letter Missing'}</Badge>
                    <Badge tone={row.ndaFileId ? 'green' : 'red'}>{row.ndaFileId ? 'NDA signed' : 'NDA Missing'}</Badge>
                  </>
                )}
              </Can>
            </div>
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
            <Button onClick={() => void save()}>{editing ? 'Save offer' : 'Add offer'}</Button>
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
          <Field label="Offer date"><Input type="date" value={draft.offerDate} onChange={(event) => setDraft((previous) => ({ ...previous, offerDate: event.target.value }))} /></Field>
          <Field label="Status"><Select value={draft.status} options={OFFER_STATUSES} onChange={(event) => setDraft((previous) => ({ ...previous, status: event.target.value as Offer['status'] }))} /></Field>
          <Can permission="recruitment.salary.view">
            <Field label="Offered CTC (LPA)" className="col-span-2"><Input type="number" value={draft.offeredCtc} onChange={(event) => setDraft((previous) => ({ ...previous, offeredCtc: event.target.value }))} /></Field>
          </Can>
          <Can permission="recruitment.offer_letter.view">
            <Field label="Offer Letter" className="col-span-2">
              <FileUpload
                label="Offer Letter"
                existingName={removeOfferLetter ? undefined : draft.offerLetterFileName}
                existingSize={draft.offerLetterFileSize}
                existingFileId={removeOfferLetter ? undefined : draft.offerLetterFileId}
                resetKey={`${editing?.id ?? 'new'}-${draft.offerLetterFileId ?? ''}`}
                onChange={(file, removeExisting) => {
                  setOfferLetterFile(file)
                  setRemoveOfferLetter(!!removeExisting)
                }}
              />
            </Field>
            <Field label="NDA" className="col-span-2">
              <FileUpload
                label="NDA"
                existingName={removeNda ? undefined : draft.ndaFileName}
                existingSize={draft.ndaFileSize}
                existingFileId={removeNda ? undefined : draft.ndaFileId}
                resetKey={`${editing?.id ?? 'new'}-nda-${draft.ndaFileId ?? ''}`}
                onChange={(file, removeExisting) => {
                  setNdaFile(file)
                  setRemoveNda(!!removeExisting)
                }}
              />
            </Field>
          </Can>
          <Field label="Expected joining date"><Input type="date" value={draft.expectedJoiningDate} onChange={(event) => setDraft((previous) => ({ ...previous, expectedJoiningDate: event.target.value }))} /></Field>
          <Field label="Actual joining date"><Input type="date" value={draft.actualJoiningDate} onChange={(event) => setDraft((previous) => ({ ...previous, actualJoiningDate: event.target.value }))} /></Field>
          <Field label="Notes" className="col-span-2"><Textarea value={draft.notes} onChange={(event) => setDraft((previous) => ({ ...previous, notes: event.target.value }))} /></Field>
          {error && <p className="col-span-2 text-sm text-tone-red">{error}</p>}
        </div>
      </Modal>
      {deleting && (
        <ConfirmDeleteModal
          open
          entity="offer"
          name={`for ${getCandidateById(deleting.candidateId)?.name ?? deletedRecordLabel(deleting.candidateId)}`}
          onCancel={() => setDeleting(undefined)}
          onConfirm={() => {
            void (async () => {
              if (deleting.offerLetterFileId) await deleteRecruitmentFile(deleting.offerLetterFileId)
              if (deleting.ndaFileId) await deleteRecruitmentFile(deleting.ndaFileId)
              removeOffer(deleting.id)
              setDeleting(undefined)
              setNotice('Offer deleted successfully.')
            })()
          }}
        />
      )}
    </>
  )
}
