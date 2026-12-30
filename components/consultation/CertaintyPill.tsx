import type { DiagnosisCertainty } from '../../db.d.ts'
import capitalize from '../../util/capitalize.ts'
import cls from '../../util/cls.ts'
import Badge, { BadgeColor } from '../library/Badge.tsx'

const CERTAINTY_COLORS: Record<DiagnosisCertainty, BadgeColor> = {
  definite: 'green',
  probable: 'teal',
  equivocal: 'blue',
  possible: 'purple',
  improbable: 'gray',
}

export function CertaintyPill({ certainty, superseded = false }: { certainty: DiagnosisCertainty; superseded?: boolean }) {
  return (
    <Badge
      as={superseded ? 's' : 'span'}
      size='sm'
      color={CERTAINTY_COLORS[certainty]}
      content={capitalize(certainty)}
      classNames={cls('certainty-pill', superseded && 'opacity-55')}
    />
  )
}
