import { forwardRef } from 'preact/compat'
import { ComponentChildren, Ref, SelectHTMLAttributes } from 'preact'
import { ChevronDownIcon } from '../../../components/library/icons/heroicons/outline.tsx'
import cls from '../../../util/cls.ts'
import { LabeledInput, LabeledInputProps } from './labelled.tsx'

export type SelectProps =
  & Omit<
    LabeledInputProps<HTMLSelectElement>,
    'onInput'
  >
  & {
    id?: string
    onChange?: SelectHTMLAttributes<HTMLSelectElement>['onChange']
    selectClassName?: string
    children: ComponentChildren
  }

export const Select = forwardRef(
  (
    {
      name,
      id,
      label,
      required,
      onChange,
      className,
      selectClassName,
      children,
      disabled,
      ...rest
    }: SelectProps,
    ref: Ref<HTMLSelectElement>,
  ) => {
    return (
      <LabeledInput
        name={name}
        label={label}
        required={required}
        disabled={disabled}
        className={cls('grow min-w-0', className)}
      >
        <div className='relative'>
          <select
            {...rest}
            {...(name && { name })}
            id={id}
            className={cls(
              'h-12 block w-full max-w-full appearance-none rounded-md bg-white pl-3 pr-10 py-1.5 outline-1 -outline-offset-1 placeholder:text-gray-400 focus:outline-2 focus:-outline-offset-2 sm:text-sm/6 text-black-900 dark:bg-white/5 dark:focus:text-black-900 truncate',
              selectClassName,
              disabled && 'bg-gray-300',
            )}
            required={required}
            onChange={onChange}
            disabled={disabled}
            ref={ref}
          >
            {children}
          </select>
          <ChevronDownIcon
            aria-hidden='true'
            className='pointer-events-none absolute right-3 top-1/2 -translate-y-1/2'
          />
        </div>
      </LabeledInput>
    )
  },
)
