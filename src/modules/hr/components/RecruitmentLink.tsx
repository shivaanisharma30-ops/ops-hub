import { ExternalLink } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Card, Button, StatCard } from '@/components/ui'
import { useRequirements } from '@/modules/recruitment/data'

export default function RecruitmentLink({ area }: { area: string }) {
  const navigate = useNavigate()
  const requirements = useRequirements((state) => state.items)
  const open = requirements.filter((requirement) => requirement.stage !== 'closed').length

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Open requirements" value={open} tone="teal" />
        <StatCard label="Recruitment area" value={area} tone="purple" />
      </div>
      <Card title="Existing Recruitment module">
        <p className="text-sm text-ink-500">
          Recruitment data and workflows remain in the dedicated Recruitment module. This HR area provides a direct link to avoid duplicate candidate records.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button icon={<ExternalLink size={15} />} onClick={() => navigate('/recruitment')}>Open job requirements</Button>
          <Button variant="secondary" icon={<ExternalLink size={15} />} onClick={() => navigate('/recruitment/candidates')}>Open candidates</Button>
          <Button variant="secondary" icon={<ExternalLink size={15} />} onClick={() => navigate('/recruitment/interviews')}>Open interviews</Button>
          <Button variant="secondary" icon={<ExternalLink size={15} />} onClick={() => navigate('/recruitment/offers')}>Open offers</Button>
        </div>
      </Card>
    </div>
  )
}
