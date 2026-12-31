import cls from '../../util/cls.ts'

/*
  A record linked in a message is a filled pill with an icon, set apart from the text around it.
  Shared by the editor, which draws its chips as ProseMirror DOM, and the thread, which draws them with Preact.
*/

// A mention takes its colours from the bubble it's in: tinted on white, solid white on your own indigo bubbles
export type MentionTone = 'on_light' | 'on_dark'

const BASE = 'mention inline-flex max-w-full items-center gap-1 rounded-full px-2 py-px align-middle text-[0.9em] leading-5 font-semibold'

const TONES: Record<MentionTone, string> = {
  on_light: 'bg-indigo-100 text-indigo-800 ring-1 ring-inset ring-indigo-300',
  on_dark: 'bg-white text-indigo-700 shadow-sm',
}

// For records that no longer stand, or that the reader can't see
const MUTED_TONES: Record<MentionTone, string> = {
  on_light: 'bg-gray-100 text-gray-500 ring-1 ring-inset ring-gray-300',
  on_dark: 'bg-white/20 text-white/80 ring-1 ring-inset ring-white/30',
}

export function mentionChipClassName(tone: MentionTone, muted = false) {
  return cls(BASE, muted ? MUTED_TONES[tone] : TONES[tone])
}

export const MENTION_ICON_CLASS = 'size-3.5 shrink-0'

// Heroicons mini clipboard-document-list, for a finding
export const FINDING_ICON_PATHS = [
  'M15.988 3.012A2.25 2.25 0 0118 5.25v6.5A2.25 2.25 0 0115.75 14H13.5V7A2.5 2.5 0 0011 4.5H8.128a2.252 2.252 0 011.884-1.488A2.25 2.25 0 0112.25 1h1.5a2.25 2.25 0 012.238 2.012zM11.5 3.25a.75.75 0 01.75-.75h1.5a.75.75 0 01.75.75v.25h-3v-.25z',
  'M2 7a1 1 0 011-1h8a1 1 0 011 1v10a1 1 0 01-1 1H3a1 1 0 01-1-1V7zm2 3.25a.75.75 0 01.75-.75h4.5a.75.75 0 010 1.5h-4.5a.75.75 0 01-.75-.75zm0 3.5a.75.75 0 01.75-.75h4.5a.75.75 0 010 1.5h-4.5a.75.75 0 01-.75-.75z',
]

// Heroicons mini lock-closed, for a record the reader can't see
export const LOCK_ICON_PATHS = [
  'M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z',
]
