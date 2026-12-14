/**
 * MODULE TEMPLATE — copy this folder to start a new department.
 *
 * 1. Copy src/modules/_template  ->  src/modules/<your-id>   (e.g. hr)
 * 2. Change id / name / icon / owner below.
 * 3. Add ONE line to src/modules/index.ts to register it.
 * 4. Build your pages in ./pages, your data in ./data.ts.
 *
 * This template is NOT registered, so it doesn't appear in the app.
 */
import { Box } from 'lucide-react'
import { defineModule } from '@/core/registry'
import { TemplateHome } from '@/modules/_template/pages/TemplateHome'

export default defineModule({
  id: 'template', // lowercase, unique: used in URL (/template) and permissions (template.view)
  name: 'Template',
  description: 'One line describing what this department tracks',
  icon: Box, // any icon from https://lucide.dev/icons
  tone: 'gray',
  owner: 'Your name',
  section: 'Departments',
  pages: [{ path: '', label: 'Home', element: TemplateHome }],
  permissions: {
    // which roles can see / edit this module
    management: ['template.view'],
  },
})
