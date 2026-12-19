import { useMemo, useState } from 'react'
import { BriefcaseBusiness, CalendarCheck, ClipboardCheck, FileCheck2, Users } from 'lucide-react'
import {
  Board,
  Card,
  Field,
  Select,
  StatCard,
} from '@/components/ui'
import { useCurrentUser } from '@/core/auth/authStore'
import { userById } from '@/core/auth/users'
import {
  useCandidates,
  useClients,
  useInterviews,
  useOffers,
  useRequirements,
  useSubmissions,
} from '@/modules/recruitment/data'

type Range = 'week' | 'month' | '3months'

const startForRange = (range: Range) => {
  const now = new Date()
  if (range === 'week') {
    const start = new Date(now)
    const day = start.getDay()
    start.setDate(start.getDate() - (day === 0 ? 6 : day - 1))
    start.setHours(0, 0, 0, 0)
    return start
  }
  if (range === 'month') return new Date(now.getFullYear(), now.getMonth(), 1)
  return new Date(now.getFullYear(), now.getMonth() - 3, 1)
}

const inRange = (date: string, range: Range) => {
  if (!date) return false
  const parsed = new Date(date)
  return parsed >= startForRange(range) && parsed <= new Date()
}

const conversion = (from: number, to: number) => (from ? Math.round((to / from) * 100) : 0)

export function Reports() {
  const me = useCurrentUser()
  const requirements = useRequirements((state) => state.items)
  const candidates = useCandidates((state) => state.items)
  const submissions = useSubmissions((state) => state.items)
  const interviews = useInterviews((state) => state.items)
  const offers = useOffers((state) => state.items)
  const clients = useClients((state) => state.items)
  const [range, setRange] = useState<Range>('month')

  const teamIds =
    me.role === 'recruiter'
      ? [me.id]
      : me.role === 'senior_recruiter'
        ? ['u-jagdish', 'u-soundarya']
        : undefined

  const scopedRequirements = useMemo(
    () => teamIds ? requirements.filter((item) => teamIds.includes(item.recruiterId)) : requirements,
    [requirements, teamIds],
  )
  const scopedCandidates = useMemo(
    () => teamIds ? candidates.filter((item) => teamIds.includes(item.recruiterId)) : candidates,
    [candidates, teamIds],
  )
  const scopedSubmissions = useMemo(
    () => teamIds ? submissions.filter((item) => teamIds.includes(item.recruiterId)) : submissions,
    [submissions, teamIds],
  )
  const scopedInterviews = useMemo(
    () => teamIds ? interviews.filter((item) => teamIds.includes(item.recruiterId)) : interviews,
    [interviews, teamIds],
  )
  const scopedOffers = useMemo(
    () => teamIds ? offers.filter((item) => teamIds.includes(item.recruiterId)) : offers,
    [offers, teamIds],
  )

  const now = new Date()
  const inCurrentMonth = (date: string) => {
    if (!date) return false
    const parsed = new Date(date)
    return parsed.getMonth() === now.getMonth() && parsed.getFullYear() === now.getFullYear()
  }

  const openRequirements = scopedRequirements.filter((item) => item.stage !== 'closed').length
  const submissionsThisMonth = scopedSubmissions.filter((item) => inCurrentMonth(item.submittedOn)).length
  const interviewsThisMonth = scopedInterviews.filter((item) => inCurrentMonth(item.scheduledAt)).length
  const offersMadeThisPeriod = scopedOffers.filter((item) => inCurrentMonth(item.offerDate)).length
  const joiningsThisMonth = scopedOffers.filter((item) =>
    item.status === 'joined' && inCurrentMonth(item.actualJoiningDate || item.expectedJoiningDate),
  ).length

  const funnel = [
    { label: 'Candidates', value: scopedCandidates.length },
    { label: 'Submissions', value: scopedSubmissions.length },
    { label: 'Interviews', value: scopedInterviews.length },
    { label: 'Offers', value: scopedOffers.length },
    { label: 'Joined', value: scopedOffers.filter((item) => item.status === 'joined').length },
  ]

  const recruiterIds = teamIds
    ? teamIds
    : me.role === 'management'
      ? []
      : Array.from(new Set([
          ...scopedCandidates.map((item) => item.recruiterId),
          ...scopedSubmissions.map((item) => item.recruiterId),
          ...scopedInterviews.map((item) => item.recruiterId),
          ...scopedOffers.map((item) => item.recruiterId),
        ]))

  const recruiterRows = recruiterIds.map((id) => ({
    id,
    name: userById(id)?.name ?? id,
    candidates: scopedCandidates.filter((item) => item.recruiterId === id && inRange(item.createdAt, range)).length,
    submissions: scopedSubmissions.filter((item) => item.recruiterId === id && inRange(item.submittedOn, range)).length,
    interviews: scopedInterviews.filter((item) => item.recruiterId === id && inRange(item.scheduledAt, range)).length,
    offers: scopedOffers.filter((item) => item.recruiterId === id && inRange(item.offerDate, range)).length,
    joinings: scopedOffers.filter((item) =>
      item.recruiterId === id
      && item.status === 'joined'
      && inRange(item.actualJoiningDate || item.expectedJoiningDate, range),
    ).length,
  }))

  const fillTimes = scopedRequirements
    .map((requirement) => {
      const joined = scopedOffers
        .filter((offer) => offer.requirementId === requirement.id && offer.status === 'joined')
        .map((offer) => offer.actualJoiningDate)
        .filter(Boolean)
      if (!joined.length) return undefined
      const start = new Date(requirement.createdAt)
      const end = new Date(joined[0])
      return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000))
    })
    .filter((days): days is number => days !== undefined)
  const averageTimeToFill = fillTimes.length
    ? Math.round(fillTimes.reduce((sum, days) => sum + days, 0) / fillTimes.length)
    : 0

  const aging = scopedRequirements.filter((requirement) =>
    requirement.stage !== 'closed'
    && (now.getTime() - new Date(requirement.createdAt).getTime()) / 86400000 > 30,
  )

  const placementsByClient = clients.map((client) => ({
    client,
    count: scopedOffers.filter((offer) =>
      offer.status === 'joined'
      && (offer.clientId === client.id || scopedRequirements.find((requirement) => requirement.id === offer.requirementId)?.client === client.companyName),
    ).length,
  })).filter((item) => item.count > 0)

  const isManagement = me.role === 'management'

  return (
    <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-5">
        <StatCard label="Open requirements" value={openRequirements} icon={BriefcaseBusiness} tone="blue" />
        <StatCard label="Submissions this month" value={submissionsThisMonth} icon={ClipboardCheck} tone="purple" />
        <StatCard label="Interviews this month" value={interviewsThisMonth} icon={CalendarCheck} tone="orange" />
        <StatCard label="Offers made" value={offersMadeThisPeriod} icon={FileCheck2} tone="teal" />
        <StatCard label="Joinings this month" value={joiningsThisMonth} icon={Users} tone="green" />
      </div>

      {isManagement ? (
        <Card title="Business totals">
          <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-5">
            {funnel.map((step) => (
              <div key={step.label}>
                <div className="text-ink-500">{step.label}</div>
                <div className="text-xl font-semibold text-ink-900">{step.value}</div>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <>
          <Card title="Hiring funnel">
            <div className="space-y-3">
              {funnel.map((step, index) => {
                const previous = index > 0 ? funnel[index - 1].value : step.value
                const percent = index === 0 ? 100 : conversion(previous, step.value)
                return (
                  <div key={step.label}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-ink-700">{step.label}</span>
                      <span className="text-ink-500">{step.value}{index > 0 ? ` · ${percent}% conversion` : ''}</span>
                    </div>
                    <div className="h-3 overflow-hidden rounded bg-canvas">
                      <div
                        className="h-full rounded bg-brand-500"
                        style={{ width: `${Math.min(100, funnel[0].value ? (step.value / funnel[0].value) * 100 : 0)}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>

          {(me.role === 'recruitment_manager' || me.role === 'admin') && (
            <Card
              title="Per-recruiter performance"
              action={
                <Field label="" className="w-44">
                  <Select
                    value={range}
                    options={[
                      { value: 'week', label: 'This week' },
                      { value: 'month', label: 'This month' },
                      { value: '3months', label: 'Last 3 months' },
                    ]}
                    onChange={(event) => setRange(event.target.value as Range)}
                  />
                </Field>
              }
            >
              <Board
                rows={recruiterRows}
                titleHeader="Recruiter"
                title={(row) => row.name}
                columns={[
                  { key: 'candidates', header: 'Candidates', type: 'number', value: (row) => row.candidates },
                  { key: 'submissions', header: 'Submissions', type: 'number', value: (row) => row.submissions },
                  { key: 'interviews', header: 'Interviews', type: 'number', value: (row) => row.interviews },
                  { key: 'offers', header: 'Offers', type: 'number', value: (row) => row.offers },
                  { key: 'joinings', header: 'Joinings', type: 'number', value: (row) => row.joinings },
                ]}
              />
            </Card>
          )}
        </>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Average time to fill">
          <div className="text-2xl font-semibold text-ink-900">{averageTimeToFill} days</div>
        </Card>
        <Card title="Requirements open &gt; 30 days">
          {isManagement ? (
            <div className="text-2xl font-semibold text-ink-900">{aging.length}</div>
          ) : (
            <div className="space-y-1 text-sm">
              {aging.map((requirement) => <div key={requirement.id}>{requirement.title}</div>)}
              {!aging.length && <span className="text-ink-400">None</span>}
            </div>
          )}
        </Card>
        <Card title="Placements by client">
          <div className="space-y-1 text-sm">
            {placementsByClient.map(({ client, count }) => (
              <div key={client.id} className="flex justify-between gap-3">
                <span>{client.companyName}</span>
                <span className="font-semibold">{count}</span>
              </div>
            ))}
            {!placementsByClient.length && <span className="text-ink-400">None</span>}
          </div>
        </Card>
      </div>
    </div>
  )
}
