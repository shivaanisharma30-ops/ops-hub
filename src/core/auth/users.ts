import type { User } from '@/core/types'

/**
 * Demo users until real login is added. Use the "View as" switcher in the
 * top bar to test what each role can see.
 */
export const USERS: User[] = [
  {
    id: 'u-shivani',
    name: 'Shivani',
    email: 'shivani@derisk360.com',
    role: 'admin',
    department: 'Operations',
  },
  {
    id: 'u-ceo',
    name: 'CEO',
    email: 'ceo@derisk360.com',
    role: 'management',
    department: 'Leadership',
  },
  {
    id: 'u-coo',
    name: 'COO',
    email: 'coo@derisk360.com',
    role: 'management',
    department: 'Leadership',
  },
  {
    id: 'u-muskan',
    name: 'Muskan',
    email: 'muskan@derisk360.com',
    role: 'legal',
    department: 'Legal',
  },
  {
    id: 'u-soundarya',
    name: 'Soundarya',
    email: 'soundarya@derisk360.com',
    role: 'recruitment_manager',
    department: 'Recruitment',
  },
  {
    id: 'u-jagdish',
    name: 'Jagdish',
    email: 'jagdish@derisk360.com',
    role: 'recruiter',
    department: 'Recruitment',
  },
  {
    id: 'u-kritika',
    name: 'Kritika',
    email: 'kritika@derisk360.com',
    role: 'finance',
    department: 'Finance',
  },
  {
    id: 'u-jinal',
    name: 'Jinal',
    email: 'jinal@derisk360.com',
    role: 'finance',
    department: 'Finance',
  },
]

export const userById = (id?: string) => USERS.find((u) => u.id === id)
