import { ComponentChild, ComponentChildren } from 'preact'
import { Header, HeaderProps } from '../Header.tsx'
import { AlertListener } from '../../../islands/alert/AlertListener.tsx'
import { Notifications } from '../../../islands/Notifications.tsx'
import { SIDE_PANEL_HOST_CLASS, SIDE_PANEL_HOST_ID } from './side_panels.ts'
import cls from '../../../util/cls.ts'

export type HealthWorkerContentsWithSidebarAndDrawerProps<T> = {
  title: string
  sidebar: ComponentChild
  avatar_url?: HeaderProps['avatar_url']
  mobile_account?: HeaderProps['mobile_account']
  mobile_header_action?: HeaderProps['mobile_header_action']
  back?: HeaderProps['back']
  compact_mobile?: boolean
  footer: ComponentChild
  drawer?: ComponentChild
  children: ComponentChildren
  url: URL
}

export default function HealthWorkerContentsWithSidebarAndDrawer<T>(
  {
    title,
    sidebar,
    avatar_url,
    mobile_account,
    mobile_header_action,
    back,
    compact_mobile,
    footer,
    drawer,
    children,
    url,
  }: HealthWorkerContentsWithSidebarAndDrawerProps<T>,
) {
  return (
    <div className='max-w-screen h-screen flex flex-row overflow-hidden'>
      {sidebar}
      {/* Below md the section's children and the drawer share one column, so the drawer's patient row (order-1) sits between the header and the contents (order-2). */}
      <div className={cls('flex flex-row flex-1 overflow-hidden', !!drawer && 'max-md:flex-col', compact_mobile && 'max-md:bg-white')}>
        <section className={cls('flex flex-col flex-1 overflow-hidden', !!drawer && 'max-md:contents', compact_mobile && 'max-md:bg-white')}>
          <Header
            title={title}
            variant='home page'
            avatar_url={avatar_url}
            mobile_account={mobile_account}
            mobile_header_action={mobile_header_action}
            back={back}
          />
          <AlertListener initial_url={url} below_mobile_header />
          <div className={cls('flex-1 flex flex-col overflow-y-auto', !!drawer && 'max-md:order-2', compact_mobile && 'max-md:bg-white')}>
            {children}
          </div>
          {/* The section's children are laid out by order below md when there's a drawer, so the footer is put last to stay at the bottom */}
          {drawer ? <div className='max-md:order-3'>{footer}</div> : footer}
        </section>
        {drawer}
      </div>
      {/* The column the floating side panels portal into. See ./side_panels.ts */}
      {drawer && <div id={SIDE_PANEL_HOST_ID} className={SIDE_PANEL_HOST_CLASS} />}
      <Notifications />
    </div>
  )
}
