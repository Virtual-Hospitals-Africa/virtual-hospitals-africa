import { useSignal } from '@preact/signals'
import { dayOfMonth, monthAndYear, shortWeekday, weekdayAndDay } from '../../shared/consultation/dates.ts'
import cls from '../../util/cls.ts'

function slotOptionClassName(selected: boolean) {
  return cls(
    'relative flex cursor-pointer flex-col items-center rounded-md border py-2 text-sm font-medium leading-5 focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-indigo-600',
    selected ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-gray-200 text-gray-800 hover:bg-gray-50',
  )
}

export default function SlotPicker({ days, times }: { days: string[]; times: string[] }) {
  const day = useSignal(days.at(0) ?? '')
  const time = useSignal<string | null>(null)
  return (
    <section id='slot-picker' className='flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4 md:max-w-xl'>
      <h3 className='text-sm font-medium leading-5 text-gray-800'>{monthAndYear(day.value)}</h3>
      <div role='radiogroup' aria-label='Day' className='grid grid-cols-5 gap-2'>
        {days.map((option) => (
          <label key={option} className={slotOptionClassName(option === day.value)}>
            <input
              type='radio'
              name='day'
              value={option}
              checked={option === day.value}
              onInput={() => {
                day.value = option
                time.value = null
              }}
              className='absolute inset-0 opacity-0'
            />
            <span className='text-xs font-normal opacity-70'>{shortWeekday(option)}</span>
            {dayOfMonth(option)}
          </label>
        ))}
      </div>
      <p className='text-xs text-gray-600'>Available on {weekdayAndDay(day.value)}</p>
      <div role='radiogroup' aria-label='Time' className='grid grid-cols-3 gap-2'>
        {times.map((option) => (
          <label key={option} className={slotOptionClassName(option === time.value)}>
            <input
              type='radio'
              name='time'
              value={option}
              required
              checked={option === time.value}
              onInput={() => time.value = option}
              className='absolute inset-0 opacity-0'
            />
            {option}
          </label>
        ))}
      </div>
    </section>
  )
}
