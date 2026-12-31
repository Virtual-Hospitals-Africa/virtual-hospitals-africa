import cls from '../../util/cls.ts'

export type InboxView = 'inbox' | 'drafts' | 'archived'

const TABS: { view: InboxView; label: string; href: string }[] = [
  { view: 'inbox', label: 'Inbox', href: '/app/messaging' },
  { view: 'drafts', label: 'Drafts', href: '/app/messaging?view=drafts' },
  { view: 'archived', label: 'Archived', href: '/app/messaging?view=archived' },
]

export function InboxTabs({ view, drafts_count }: { view: InboxView; drafts_count: number }) {
  return (
    <nav className='flex gap-6 border-b px-2' aria-label='Messages'>
      {TABS.map((tab) => (
        <a
          key={tab.view}
          id={`messages-tab-${tab.view}`}
          href={tab.href}
          aria-current={tab.view === view ? 'page' : undefined}
          className={cls(
            '-mb-px border-b-2 py-2 text-sm font-medium',
            tab.view === view ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700',
          )}
        >
          {tab.label}
          {tab.view === 'drafts' && !!drafts_count && <span className='ml-1.5 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600'>{drafts_count}</span>}
        </a>
      ))}
    </nav>
  )
}
