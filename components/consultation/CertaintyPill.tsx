import type { DiagnosisCertainty } from '../../db.d.ts'
import capitalize from '../../util/capitalize.ts'
import cls from '../../util/cls.ts'

const CERTAINTY_COLORS: Record<DiagnosisCertainty, string> = {
  definite: 'bg-green-100 text-green-800',
  probable: 'bg-teal-100 text-teal-800',
  equivocal: 'bg-blue-100 text-blue-800',
  possible: 'bg-purple-100 text-purple-800',
  improbable: 'bg-gray-100 text-gray-600',
}

export function CertaintyPill({ certainty, superseded = false }: { certainty: DiagnosisCertainty; superseded?: boolean }) {
  const Element = superseded ? 's' : 'span'
  return (
    <Element
      className={cls(
        'certainty-pill w-max rounded-[60px] px-4 py-0.5 text-xs font-medium leading-5',
        CERTAINTY_COLORS[certainty],
        superseded && 'opacity-55',
      )}
    >
      {capitalize(certainty)}
    </Element>
  )
}
