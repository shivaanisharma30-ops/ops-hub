import { useState } from 'react'
import { Board, BoardToolbar, Button, Card, Field, Input, Modal, Select, Textarea, Badge } from '@/components/ui'
import { useCan } from '@/core/auth/authStore'
import { useEmployees, useGoals, usePerformanceReviews } from '@/modules/hr/data'
import type { EmployeeGoal, PerformanceReview } from '@/modules/hr/types'

export default function Performance({ initialView = 'goals' }: { initialView?: 'goals' | 'reviews' } = {}) {
  const employees = useEmployees((s) => s.items)
  const goals = useGoals((s) => s.items)
  const goalAdd = useGoals((s) => s.add)
  const reviews = usePerformanceReviews((s) => s.items)
  const reviewAdd = usePerformanceReviews((s) => s.add)
  const canManage = useCan('hr.settings.manage')
  const [view, setView] = useState<'goals' | 'reviews'>(initialView)
  const [goalModal, setGoalModal] = useState(false)
  const [reviewModal, setReviewModal] = useState(false)
  const [goalForm, setGoalForm] = useState({ employeeId: '', title: '', description: '', dueDate: '', progress: 0, status: 'not_started' as EmployeeGoal['status'] })
  const [reviewForm, setReviewForm] = useState({ employeeId: '', reviewerUserId: '', cycleName: '', periodStart: '', periodEnd: '', status: 'draft' as PerformanceReview['status'], managerFeedback: '' })

  return (
    <div className="space-y-4">
      <Card padded><div className="flex gap-2">
        <Button size="sm" variant={view === 'goals' ? 'primary' : 'ghost'} onClick={() => setView('goals')}>Employee goals</Button>
        <Button size="sm" variant={view === 'reviews' ? 'primary' : 'ghost'} onClick={() => setView('reviews')}>Performance reviews</Button>
      </div></Card>
      {view === 'goals' && <>
        <BoardToolbar search="" onSearch={() => undefined} onNew={canManage ? () => setGoalModal(true) : undefined} newLabel="Add goal" />
        <Board rows={goals} title={(goal) => goal.title} titleHeader="Goal" columns={[
          { key: 'employee', header: 'Employee', render: (goal) => {
            const employee = employees.find((item) => item.id === goal.employeeId)
            return employee ? `${employee.firstName} ${employee.lastName}` : '—'
          } },
          { key: 'progress', header: 'Progress', type: 'number', value: (goal) => `${goal.progress}%` },
          { key: 'due', header: 'Due', type: 'date', value: (goal) => goal.dueDate },
          { key: 'status', header: 'Status', render: (goal) => <Badge tone={goal.status === 'completed' ? 'green' : goal.status === 'in_progress' ? 'orange' : 'gray'}>{goal.status.replace('_', ' ')}</Badge> },
        ]} emptyText="No goals created" />
      </>}
      {view === 'reviews' && <>
        <BoardToolbar search="" onSearch={() => undefined} onNew={canManage ? () => setReviewModal(true) : undefined} newLabel="Create review" />
        <Board rows={reviews} title={(review) => review.cycleName} titleHeader="Review cycle" columns={[
          { key: 'employee', header: 'Employee', render: (review) => {
            const employee = employees.find((item) => item.id === review.employeeId)
            return employee ? `${employee.firstName} ${employee.lastName}` : '—'
          } },
          { key: 'reviewer', header: 'Reviewer', type: 'person', value: (review) => review.reviewerUserId },
          { key: 'period', header: 'Period', render: (review) => `${review.periodStart} - ${review.periodEnd}` },
          { key: 'status', header: 'Status', render: (review) => <Badge tone={review.status === 'completed' ? 'green' : review.status === 'draft' ? 'gray' : 'orange'}>{review.status}</Badge> },
          { key: 'rating', header: 'Rating', type: 'number', value: (review) => review.overallRating ?? '—' },
        ]} emptyText="No performance reviews" />
      </>}

      <Modal open={goalModal} onClose={() => setGoalModal(false)} title="Add employee goal" footer={<><Button variant="ghost" onClick={() => setGoalModal(false)}>Cancel</Button><Button onClick={() => {
        if (!goalForm.employeeId || !goalForm.title.trim()) return
        goalAdd(goalForm)
        setGoalModal(false)
      }}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Employee"><Select value={goalForm.employeeId} onChange={(e) => setGoalForm({ ...goalForm, employeeId: e.target.value })} placeholder="Select employee" options={employees.map((e) => ({ value: e.id, label: `${e.firstName} ${e.lastName}` }))} /></Field>
          <Field label="Due date"><Input type="date" value={goalForm.dueDate} onChange={(e) => setGoalForm({ ...goalForm, dueDate: e.target.value })} /></Field>
          <Field label="Goal title" className="sm:col-span-2"><Input value={goalForm.title} onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })} /></Field>
          <Field label="Description" className="sm:col-span-2"><Textarea value={goalForm.description} onChange={(e) => setGoalForm({ ...goalForm, description: e.target.value })} /></Field>
          <Field label="Progress (%)"><Input type="number" min="0" max="100" value={goalForm.progress} onChange={(e) => setGoalForm({ ...goalForm, progress: Number(e.target.value) })} /></Field>
        </div>
      </Modal>

      <Modal open={reviewModal} onClose={() => setReviewModal(false)} title="Create performance review" footer={<><Button variant="ghost" onClick={() => setReviewModal(false)}>Cancel</Button><Button onClick={() => {
        if (!reviewForm.employeeId || !reviewForm.cycleName.trim()) return
        reviewAdd(reviewForm)
        setReviewModal(false)
      }}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Employee"><Select value={reviewForm.employeeId} onChange={(e) => setReviewForm({ ...reviewForm, employeeId: e.target.value })} placeholder="Select employee" options={employees.map((e) => ({ value: e.id, label: `${e.firstName} ${e.lastName}` }))} /></Field>
          <Field label="Reviewer user ID"><Input value={reviewForm.reviewerUserId} onChange={(e) => setReviewForm({ ...reviewForm, reviewerUserId: e.target.value })} /></Field>
          <Field label="Cycle name" className="sm:col-span-2"><Input value={reviewForm.cycleName} onChange={(e) => setReviewForm({ ...reviewForm, cycleName: e.target.value })} /></Field>
          <Field label="Period start"><Input type="date" value={reviewForm.periodStart} onChange={(e) => setReviewForm({ ...reviewForm, periodStart: e.target.value })} /></Field>
          <Field label="Period end"><Input type="date" value={reviewForm.periodEnd} onChange={(e) => setReviewForm({ ...reviewForm, periodEnd: e.target.value })} /></Field>
          <Field label="Manager feedback" className="sm:col-span-2"><Textarea value={reviewForm.managerFeedback} onChange={(e) => setReviewForm({ ...reviewForm, managerFeedback: e.target.value })} /></Field>
        </div>
      </Modal>
    </div>
  )
}
