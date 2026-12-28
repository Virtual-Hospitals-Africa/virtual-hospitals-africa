import cls from '../../util/cls.ts'
import { Button, ButtonProps } from '../library/Button.tsx'

// A button in the bar at the bottom of a step, sharing its width on mobile with any others there
export function StepButton({ className, variant = 'primary', ...props }: ButtonProps) {
  return (
    <Button
      size='xl'
      variant={variant}
      className={cls(
        'max-md:h-9! max-md:flex-1 max-md:rounded-md! max-md:px-3! max-md:text-[14px]! max-md:font-medium! max-md:leading-5!',
        variant === 'primary' && 'max-md:bg-indigo-700!',
        className,
      )}
      {...props}
    />
  )
}
