import cls from '../../util/cls.ts'

// Chooses which of a few panels shows. Each panel is labelled by its tab's id, `${id_prefix}-${key}`.
export function TabList<Key extends string>({ label, id_prefix, tabs, selected, onSelect, full_width = false }: {
  label: string
  id_prefix: string
  tabs: { key: Key; label: string }[]
  selected: Key
  onSelect(key: Key): void
  full_width?: boolean
}) {
  return (
    <div role='tablist' aria-label={label} className={cls('flex', full_width && 'border-b border-gray-200')}>
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type='button'
          role='tab'
          id={`${id_prefix}-${tab.key}`}
          aria-selected={selected === tab.key}
          onClick={() => onSelect(tab.key)}
          className={cls(
            'border-b-2 px-3 py-2 text-sm font-medium leading-5',
            full_width && '-mb-px flex-1',
            selected === tab.key ? 'border-indigo-700 text-indigo-700' : 'border-transparent text-gray-400',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
