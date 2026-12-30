import { useSignal } from '@preact/signals'
import { useEffect } from 'preact/hooks'
import { reviewerRole } from '../../components/consultation/ReviewerCard.tsx'
import { OutlinedCard } from '../../components/library/OutlinedCard.tsx'
import { Reviewer, reviewProgress, ReviewRequest, ReviewStep } from '../../shared/consultation/reviews.ts'
import cls from '../../util/cls.ts'

const MARKER_STYLES: Record<ReviewStep['status'], { marker: string; label: string }> = {
  done: { marker: 'border-indigo-700 bg-indigo-700', label: 'text-gray-800' },
  current: { marker: 'border-indigo-700', label: 'text-gray-800' },
  upcoming: { marker: 'border-gray-200', label: 'text-gray-400' },
  failed: { marker: 'border-red-800 bg-red-800', label: 'text-red-800' },
}

function minutesAndSeconds(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export default function ReviewTracker({ request, reviewer, server_now }: {
  request: ReviewRequest
  reviewer: Reviewer
  // So that how long ago the request was sent does not depend on this device's clock
  server_now: string
}) {
  const now = useSignal(new Date(server_now))
  const { steps, outcome, seconds_left } = reviewProgress(request, reviewer, now.value)

  useEffect(() => {
    if (outcome !== 'waiting') return
    const started = performance.now()
    const interval = setInterval(() => {
      now.value = new Date(new Date(server_now).getTime() + performance.now() - started)
      // What can be done next depends on the answer
      if (reviewProgress(request, reviewer, now.value).outcome !== 'waiting') {
        clearInterval(interval)
        location.reload()
      }
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <OutlinedCard id='review-tracker' className='gap-3'>
      <div className='flex items-start justify-between gap-4'>
        <div className='flex flex-col gap-0.5'>
          <h3 className='text-sm font-medium leading-5 text-gray-800'>{reviewer.name}</h3>
          <p className='text-xs text-gray-600'>{reviewerRole(reviewer)}</p>
        </div>
        {seconds_left !== null && (
          <p className='flex shrink-0 flex-col items-end text-xs text-gray-400'>
            <span id='review-countdown' className='text-base font-semibold text-indigo-700'>{minutesAndSeconds(seconds_left)}</span>
            left to answer
          </p>
        )}
      </div>
      <ol className='flex flex-col gap-3'>
        {steps.map(({ label, status }) => (
          <li key={label} className={cls('flex items-center gap-3 text-sm font-medium leading-5', MARKER_STYLES[status].label)} data-status={status}>
            <span className={cls('size-4 rounded-full border-2', MARKER_STYLES[status].marker)} />
            {label}
          </li>
        ))}
      </ol>
    </OutlinedCard>
  )
}
