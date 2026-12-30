import { ComponentChild } from 'preact'
import cls from '../../util/cls.ts'

export type BadgeColor = 'gray' | 'red' | 'yellow' | 'green' | 'teal' | 'blue' | 'purple'

export type BadgeProps = {
  content: number | string | ComponentChild
  color?: BadgeColor
  round?: 'md' | 'lg'
  size?: 'sm' | 'md'
  // An s is struck through, as something no longer so
  as?: 'div' | 'span' | 's'
  classNames?: string
}

const badge_styles: Record<BadgeColor, string> = {
  gray: 'bg-gray-100 text-gray-600',
  red: 'bg-red-100 text-red-800',
  yellow: 'bg-yellow-100 text-yellow-800',
  green: 'bg-green-100 text-green-800',
  teal: 'bg-teal-100 text-teal-800',
  blue: 'bg-blue-100 text-blue-800',
  purple: 'bg-purple-100 text-purple-800',
}

const size_styles = {
  sm: 'px-4 text-xs leading-5',
  md: 'px-2.5 text-sm',
}

export default function Badge(
  { content, color = 'gray', round = 'lg', size = 'md', as: Element = 'div', classNames }: BadgeProps,
) {
  return (
    <Element
      className={cls(
        'inline-flex items-baseline py-0.5 font-medium',
        size_styles[size],
        badge_styles[color],
        {
          'rounded-full': round === 'lg',
          'rounded-md': round === 'md',
        },
        classNames,
      )}
    >
      {content}
    </Element>
  )
}
