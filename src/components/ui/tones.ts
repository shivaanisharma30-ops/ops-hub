import type { Tone } from '@/core/types'

/** Static class maps (Tailwind needs full class names written out). */
export const TONE_SOLID: Record<Tone, string> = {
  green: 'bg-tone-green text-white',
  orange: 'bg-tone-orange text-white',
  red: 'bg-tone-red text-white',
  blue: 'bg-tone-blue text-white',
  purple: 'bg-tone-purple text-white',
  gray: 'bg-tone-gray text-white',
  teal: 'bg-tone-teal text-white',
}

export const TONE_SOFT: Record<Tone, string> = {
  green: 'bg-tone-green/10 text-tone-green',
  orange: 'bg-tone-orange/15 text-[#b4700a]',
  red: 'bg-tone-red/10 text-tone-red',
  blue: 'bg-tone-blue/10 text-tone-blue',
  purple: 'bg-tone-purple/10 text-tone-purple',
  gray: 'bg-tone-gray/15 text-ink-500',
  teal: 'bg-tone-teal/10 text-tone-teal',
}

export const TONE_BORDER: Record<Tone, string> = {
  green: 'border-tone-green',
  orange: 'border-tone-orange',
  red: 'border-tone-red',
  blue: 'border-tone-blue',
  purple: 'border-tone-purple',
  gray: 'border-tone-gray',
  teal: 'border-tone-teal',
}

export const TONE_TEXT: Record<Tone, string> = {
  green: 'text-tone-green',
  orange: 'text-tone-orange',
  red: 'text-tone-red',
  blue: 'text-tone-blue',
  purple: 'text-tone-purple',
  gray: 'text-tone-gray',
  teal: 'text-tone-teal',
}
