import { Scale } from 'lucide-react'
import { defineModule } from '@/core/registry'
import { Contracts } from '@/modules/legal/pages/Contracts'
import { Policies } from '@/modules/legal/pages/Policies'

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
    { path: 'policies', label: 'Policies', element: Policies },
  ],
  permissions: {
    legal: ['legal.*'],
    management: ['legal.view'],
  },
})
