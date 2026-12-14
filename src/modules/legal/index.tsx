import { Scale } from 'lucide-react'
import { defineModule } from '@/core/registry'
import { ComingSoon } from '@/components/ui'
import { Contracts } from '@/modules/legal/pages/Contracts'

export default defineModule({
  id: 'legal',
  name: 'Legal',
  description: 'Contracts, policies, matters and legal compliance',
  icon: Scale,
  tone: 'blue',
  owner: 'Muskan',
  section: 'Departments',
  pages: [
    { path: '', label: 'Contract tracker', element: Contracts },
    {
      path: 'policies',
      label: 'Policies',
      element: (
        <ComingSoon
          feature="Legal Policies"
          purpose="Manage internal policies, reviews and policy acknowledgements."
          owner="Muskan"
        />
      ),
    },
  ],
  permissions: {
    legal: ['legal.*'],
    management: ['legal.view'],
  },
})
