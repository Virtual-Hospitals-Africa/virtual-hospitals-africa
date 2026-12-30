import { ComponentChildren } from 'preact'
import cls from '../../../util/cls.ts'

// Chooses one of a few options, each shown as a coloured pill
export function PillRadios<Option extends string>({ legend, name, options, value, onSelect, renderPill }: {
  legend: string
  name: string
  options: readonly Option[]
  value: Option | null
  onSelect(option: Option): void
  renderPill(option: Option): ComponentChildren
}) {
  return (
    <fieldset>
      <legend className='pb-1.5 text-sm font-semibold leading-5 text-gray-900'>{legend}</legend>
      <div className='flex flex-wrap gap-1'>
        {options.map((option) => (
          <label
            key={option}
            className={cls(
              'relative cursor-pointer rounded-full border-2 p-[3px] focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-indigo-600',
              value === option ? 'border-indigo-700' : 'border-transparent',
            )}
          >
            <input
              type='radio'
              name={name}
              value={option}
              required
              checked={value === option}
              onInput={() => onSelect(option)}
              className='absolute inset-0 opacity-0'
            />
            {renderPill(option)}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
