import type { Reviewer } from '../../shared/consultation/reviews.ts'
import cls from '../../util/cls.ts'
import compact from '../../util/compact.ts'
import { ChevronRightIcon } from '../library/icons/heroicons/outline.tsx'

function initials({ name }: Reviewer) {
  const words = name.replace('Dr. ', '').split(' ')
  const [first, second] = words
  return first === first.toUpperCase() ? first.slice(0, 2) : `${first.charAt(0)}${second?.charAt(0) ?? ''}`
}

export function reviewerRole({ role, facility }: Reviewer) {
  return compact([role, facility]).join(' · ')
}

export function ReviewerCard({ reviewer, href }: { reviewer: Reviewer; href: string }) {
  const { name, online, distance_km, replies_in, accepting_new_patients } = reviewer
  return (
    <a href={href} className='reviewer-card flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3 hover:bg-gray-50'>
      <span aria-hidden='true' className='grid size-10 shrink-0 place-items-center rounded-full bg-blue-100 text-sm font-medium text-indigo-700'>
        {initials(reviewer)}
      </span>
      <span className='flex min-w-0 flex-1 flex-col gap-1'>
        <span className='text-sm font-medium leading-5 text-gray-800'>{name}</span>
        <span className='text-xs text-gray-600'>{reviewerRole(reviewer)}</span>
        <span className='flex items-center gap-1.5 text-xs text-gray-400'>
          <span className={cls('size-2 rounded-full', online ? 'bg-green-600' : 'bg-gray-400')} />
          <span className={online ? 'text-gray-800' : undefined}>{online ? 'Online' : 'Offline'}</span>
          {distance_km} km · Replies in {replies_in}
        </span>
        <span
          className={cls(
            'w-max rounded-[60px] px-4 py-0.5 text-xs font-medium leading-5',
            accepting_new_patients ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600',
          )}
        >
          {accepting_new_patients ? 'Accepting new patients' : 'Not accepting new patients'}
        </span>
      </span>
      <ChevronRightIcon className='size-5 shrink-0 text-indigo-700' />
    </a>
  )
}
