import { ComponentChild, ComponentType, JSX } from 'preact'
import { InputEventHandler } from 'preact'
import cls from '../../util/cls.ts'

export type ActionOption = {
  id: string
  name: string
  description: string | ComponentChild[]
  iconForeground: string
  iconBackground: string
  icon: ComponentType<JSX.SVGAttributes<SVGSVGElement>>
}

export function ActionsRadioGroupSelect(
  { options, name, defaultValue, onInput }: {
    name: string
    defaultValue?: string
    options: ActionOption[]
    onInput?: InputEventHandler<HTMLInputElement>
  },
) {
  return (
    <fieldset className='max-md:w-full max-md:min-w-0'>
      {/* TODO: between md and lg the three columns are narrow and the absolutely positioned icon can overlap long titles */}
      <div className='grid grid-cols-3 gap-2 max-md:grid-cols-1'>
        {options.map((option) => (
          <label
            key={option.id}
            className={cls(
              'group relative block cursor-pointer bg-white p-6 w-full rounded-lg shadow',
              'max-md:flex max-md:items-start max-md:gap-4 max-md:p-4',
              'focus-within:outline focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-indigo-600',
              'has-[:checked]:bg-indigo-50 has-[:checked]:outline has-[:checked]:outline-2 has-[:checked]:-outline-offset-2 has-[:checked]:outline-indigo-600',
            )}
            data-option-value={option.id}
          >
            <input
              type='radio'
              name={name}
              value={option.id}
              defaultChecked={option.id === defaultValue}
              aria-describedby={`${option.id}-description`}
              className='sr-only'
              onInput={onInput}
            />
            <span
              aria-hidden='true'
              className={cls(option.iconBackground, option.iconForeground, 'absolute right-5 top-2.5 rounded-lg p-3', 'max-md:static max-md:shrink-0')}
            >
              <option.icon aria-hidden='true' class='size-6' />
            </span>
            <div id={`${option.id}-description`} className='max-md:min-w-0 max-md:flex-1 max-md:break-words'>
              <h3 className='text-base font-semibold text-gray-900'>{option.name}</h3>
              {(Array.isArray(option.description) ? option.description : [option.description]).map((desc, i) => (
                <p key={i} className='mt-2 text-sm text-gray-500'>{desc}</p>
              ))}
            </div>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
