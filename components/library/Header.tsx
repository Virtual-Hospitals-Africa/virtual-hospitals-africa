// import { assert } from 'std/assert/assert.ts'
import { ComponentChild, ComponentChildren } from 'preact'
import { LogoWithFullText } from './Logo.tsx'
import { Maybe } from '../../types.ts'
import { RenderedNotification } from '../../types.ts'
import { HEADER_HEIGHT_PX } from './HeaderHeight.ts'
import { MobileAccountDrawer } from '../../islands/MobileAccountDrawer.tsx'
// import { NotificationsButton } from '../../islands/Notifications.tsx'

export type HeaderProps = {
  title: string
  variant: 'home page' | 'form' | 'just logo'
  avatar_url?: Maybe<string>
  mobile_account?: {
    avatar_url: Maybe<string>
    display: string
    description: string
    profile_href: string
  }
  mobile_header_action?: ComponentChild
  notifications?: RenderedNotification[]
  // Warning Signs mobile: avatar left, title centered, action on the right.
  compact_mobile?: boolean
}

function HeaderLeft(
  { title }: { title: string },
) {
  return (
    <h1 className="text-Netural-Colors-primary text-3xl font-bold font-['Inter'] leading-10">
      {title}
    </h1>
  )
}

function HeaderBase(
  { children }: { children: ComponentChildren },
) {
  return (
    <nav
      className="self-stretch justify-between items-center pl-4 gap-2.5 text-Netural-Colors-primary text-3xl font-bold font-['Inter'] leading-10 flex flex-row w-full grow"
      style={{
        height: HEADER_HEIGHT_PX,
        maxHeight: HEADER_HEIGHT_PX,
      }}
    >
      {children}
    </nav>
  )
}

function HeaderWithoutNav() {
  return (
    <HeaderBase>
      <a href='/' className='py-8 max-md:py-2'>
        <LogoWithFullText variant='indigo' className='w-60 pt-6 max-md:w-36 max-md:pt-0' />
      </a>
    </HeaderBase>
  )
}

function MobileHomeHeader(
  { title, mobile_account }: {
    title: string
    mobile_account: NonNullable<HeaderProps['mobile_account']>
  },
) {
  return (
    <header className='flex items-center justify-between px-4 pt-4 pb-2 md:hidden'>
      <div className='size-9 shrink-0' />
      <h1 className="min-w-0 flex-1 text-center font-['Inter'] text-[18px] font-semibold leading-6 text-[#1e1b18]">
        {title}
      </h1>
      <MobileAccountDrawer {...mobile_account} />
    </header>
  )
}

function CompactMobileHeader(
  { title, mobile_account, mobile_header_action }: {
    title: string
    mobile_account?: HeaderProps['mobile_account']
    mobile_header_action?: ComponentChild
  },
) {
  return (
    <header className='flex items-center justify-between bg-white px-4 pt-4 pb-2 md:hidden'>
      {mobile_account ? <MobileAccountDrawer {...mobile_account} /> : <div className='size-9 shrink-0' />}
      <h1 className="min-w-0 flex-1 text-center font-['Inter'] text-[22px] font-semibold leading-[30px] text-[#1e1b18]">
        {title}
      </h1>
      <div className='flex size-9 shrink-0 items-center justify-center'>
        {mobile_header_action}
      </div>
    </header>
  )
}

export function Header(
  { title, variant, avatar_url, mobile_account, mobile_header_action, compact_mobile /*, notifications */ }: HeaderProps,
) {
  if (variant === 'just logo') return <HeaderWithoutNav />
  const right = null
  // const right = variant === 'home page'
  //   ? (
  //     <HeaderRightWithAvatar
  //       avatar_url={avatar_url}
  //       notifications={(assert(notifications), notifications)}
  //     />
  //   )
  //   : null

  const uses_mobile_home_header = variant === 'home page' && avatar_url !== undefined && !!mobile_account
  const show_mobile_header_tools = !uses_mobile_home_header && (!!mobile_account || !!mobile_header_action)
  const desktop_header = (
    <HeaderBase>
      <div className={show_mobile_header_tools ? 'min-w-0' : undefined}>
        <HeaderLeft title={title} />
      </div>
      {show_mobile_header_tools && (
        <div className='ml-auto flex shrink-0 items-center gap-2 pr-4 md:hidden'>
          {mobile_header_action}
          {mobile_account && <MobileAccountDrawer {...mobile_account} />}
        </div>
      )}
      {right}
    </HeaderBase>
  )
  if (compact_mobile) {
    return (
      <>
        <CompactMobileHeader
          title={title}
          mobile_account={mobile_account}
          mobile_header_action={mobile_header_action}
        />
        <div className='hidden w-full md:block'>
          {desktop_header}
        </div>
      </>
    )
  }

  if (!uses_mobile_home_header) return desktop_header

  return (
    <>
      <MobileHomeHeader title={title} mobile_account={mobile_account} />
      <div className='hidden w-full md:block'>
        {desktop_header}
      </div>
    </>
  )
}

// function HeaderRight({ children }: { children: ComponentChildren }) {
//   return (
//     <div className='absolute inset-y-0 right-0 flex items-center gap-4 pr-2 sm:static sm:inset-auto sm:ml-6 sm:pr-0'>
//       {children}
//     </div>
//   )
// }

// function HeaderRightWithAvatar(
//   { avatar_url, notifications }: {
//     avatar_url?: Maybe<string>
//     notifications: RenderedNotification[]
//   },
// ) {
//   return (
//     <HeaderRight>
//       <NotificationsButton notifications={notifications} />
//       <button
//         type='button'
//         className='flex text-sm bg-gray-800 rounded-full focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-gray-800'
//         id='user-menu-button'
//         aria-expanded='false'
//         aria-haspopup='true'
//       >
//         <span className='sr-only'>To user profile</span>
//         <Avatar src={avatar_url} className='w-8 h-8' />
//       </button>
//     </HeaderRight>
//   )
// }
