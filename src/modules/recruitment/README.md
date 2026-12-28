# Recruitment module · Owner: Soundarya

Start here:

1. `data.ts` has the `Requirement` type and collection. Add `Candidate`, `Client`, `Submission`, `Interview`, `Offer` the same way.
2. `pages/Requirements.tsx` is a working Board. Copy it for each new tracker.
3. In `index.tsx`, swap each `todo(...)` for your real page component.

## To build (from the Ops requirements doc)

- [ ] Candidate CV Database: upload, parse, search, duplicate detection, CV history
- [ ] Client Database
- [x] Requirement Tracker (example, extend it: add a form, link to client)
- [ ] Candidate Submission Tracker: client-wise history, block duplicate submissions
- [ ] Interview Tracker: scheduling, panel details, comments and status
- [ ] Offer & Joining Tracker: CTC, offer status, joining date, documents (restricted)
- [ ] Recruiter Dashboard & Reports
- [ ] Excel import/export, advanced filters, CV versions

## Access rules (section 3.2)

Already declared in `index.tsx`. Recruiters see only their own records: filter by `recruiterId === me.id` as `Requirements.tsx` does. Wrap salary/CTC with `<Can permission="recruitment.salary.view">`.

Joining dates: push them into central reminders with `useReminders.getState().add({ category: 'hr', module: 'recruitment', ... })`.

## Candidate CV storage

Candidate CV files are stored only in this user's browser IndexedDB until a real backend exists. Candidate records keep CV metadata in the `cv` field (and compatibility `cvFile*` fields) and CV bytes are not stored in localStorage.

## Offer documents

Candidate CVs, offer letters and NDAs are stored only in the user's browser until a real back end exists. Records keep file metadata in recruitment data and file contents in IndexedDB; contents are not stored in localStorage.

## Interview attachments

Interview screenshots, recordings and transcripts are stored only in the user's browser until a real back end exists. Records keep attachment metadata in recruitment data and file contents in IndexedDB; contents are not stored in localStorage.

## Reports

- Overview dashboard
- Weekly CV Sourcing
- Role-wise CV Submission
- Client Feedback Tracker

Candidate records include client submission fields: `sharedWithClient`, `cvSubmissionDate`, `clientFeedback`, `feedbackStatus`, and `feedbackReceivedDate`.
