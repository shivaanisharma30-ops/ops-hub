/**
 * Shared types used across ALL modules.
 * Changing this file affects everyone, so open a PR and tag Shivani.
 */

/** Every record stored by the app has these fields. */
export interface Entity {
  id: string
  createdAt: string // ISO date-time
  updatedAt: string // ISO date-time
}

export type RoleId =
  | 'admin' // full access (system admin)
  | 'management' // CEO / COO: overall dashboards
  | 'ops' // general ops / executive assistance
  | 'legal'
  | 'recruiter'
  | 'senior_recruiter'
  | 'recruitment_manager'
  | 'finance'
  | 'hr_admin'

export interface User {
  id: string
  name: string
  email: string
  role: RoleId
  department: string
}

/** Colour tones available for status pills, badges and board groups. */
export type Tone = 'green' | 'orange' | 'red' | 'blue' | 'purple' | 'gray' | 'teal'

export interface StatusOption {
  value: string
  label: string
  tone: Tone
}

export type Priority = 'critical' | 'high' | 'medium' | 'low'
