/**
 * MODULE REGISTRY
 * Every department module is registered here — one line each.
 * This is the ONLY shared file a department team needs to touch.
 */
import type { ModuleDef } from '@/core/registry'
import executive from '@/modules/executive' // Section 1 · Shivani
import reminders from '@/modules/reminders' // Section 2 · Shivani
import recruitment from '@/modules/recruitment' // Section 3 · Soundarya
import finance from '@/modules/finance' // Section 4 · Kritika
import hr from '@/modules/hr'
import legal from '@/modules/legal'

export const MODULES: ModuleDef[] = [executive, hr, legal, reminders, recruitment, finance]
