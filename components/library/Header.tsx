// import { assert } from 'std/assert/assert.ts'
import { ComponentChild, ComponentChildren } from 'preact'
import { LogoWithFullText } from './Logo.tsx'
import { Maybe } from '../../types.ts'
import { RenderedNotification } from '../../types.ts'
import { HEADER_HEIGHT_PX } from './HeaderHeight.ts'
import { MobileAccountDrawer } from '../../islands/MobileAccountDrawer.tsx'
import { ChevronLeftIcon } from './icons/heroicons/outline.tsx'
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
  // Where the page goes back to, such as a conversation back to the inbox, shown before the title
  back?: HeaderBack
  notifications?: RenderedNotification[]
}

export type HeaderBack = { href: string; label: string }

function BackButton({ back, className }: { back: HeaderBack; className?: string }) {
  return (
    <a
      href={back.href}
      id='header-back'
      aria-label={`Back to ${back.label}`}
      title={`Back to ${back.label}`}
      className={`flex size-10 shrink-0 items-center justify-center rounded-full text-gray-700 hover:bg-gray-100 ${className ?? ''}`}
    >
      <ChevronLeftIcon className='size-6' />
    </a>
  )
}

function HeaderLeft(
  { title, back }: { title: string; back?: HeaderBack },
) {
  return (
    <div className='flex items-center gap-2'>
      {back && <BackButton back={back} className='-ml-2' />}
      <h1 className="text-Netural-Colors-primary text-3xl font-bold font-['Inter'] leading-10">
        {title}
      </h1>
    </div>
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

// Avatar left, single-line title centered, actions right. Both side slots reserve 40px so the title stays centered.
function MobileHeader(
  { title, mobile_account, mobile_header_action, back }: {
    title: string
    mobile_account?: HeaderProps['mobile_account']
    mobile_header_action?: ComponentChild
    back?: HeaderBack
  },
) {
  return (
    <header className='flex w-full shrink-0 items-center gap-2 bg-white px-4 py-2 md:hidden'>
      {/* As in a phone's own apps, a page with somewhere to go back to has a back button where the account would be */}
      {back
        ? <BackButton back={back} className='-ml-2' />
        : mobile_account
        ? <MobileAccountDrawer {...mobile_account} />
        : <div className='size-10 shrink-0' />}
      <h1
        className="min-w-0 flex-1 truncate text-center font-['Inter'] text-heading-1 font-semibold text-[#1e1b18]"
        title={title}
      >
        {title}
      </h1>
      <div className='flex min-w-10 shrink-0 items-center justify-end gap-2'>
        {mobile_header_action}
      </div>
    </header>
  )
}

export function Header(
  { title, variant, mobile_account, mobile_header_action, back /*, avatar_url, notifications */ }: HeaderProps,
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

  return (
    <>
      <MobileHeader
        title={title}
        mobile_account={mobile_account}
        mobile_header_action={mobile_header_action}
        back={back}
      />
      <div className='hidden w-full md:block'>
        <HeaderBase>
          <div>
            <HeaderLeft title={title} back={back} />
          </div>
          {right}
        </HeaderBase>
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
