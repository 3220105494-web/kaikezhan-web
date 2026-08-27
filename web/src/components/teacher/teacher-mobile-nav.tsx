'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { GridIcon, UsersIcon, BookIcon, SendIcon, ChartIcon, StarIcon } from '@/components/icons'
import { NAV_ITEMS, type NavKey } from './nav-items'

const ICONS: Record<NavKey, (p: { className?: string }) => React.JSX.Element> = {
  dashboard: GridIcon,
  classes: UsersIcon,
  wordlists: BookIcon,
  assignments: SendIcon,
  progress: ChartIcon,
  ranking: StarIcon,
}

// 移动端底部标签栏用短标签（长名保留在桌面侧栏与页面标题）
const SHORT_LABEL: Record<NavKey, string> = {
  dashboard: '工作台',
  classes: '班级',
  wordlists: '词库',
  assignments: '发布',
  progress: '完成度',
  ranking: '排名',
}

/** 移动端底部标签栏：6 个入口，桌面端隐藏 */
export function TeacherMobileNav() {
  const pathname = usePathname()
  return (
    <nav className='fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden'>
      <div className='mx-auto grid max-w-md grid-cols-6'>
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href
          const Icon = ICONS[item.key]
          return (
            <Link
              key={item.href}
              href={item.href}
              className={'flex flex-col items-center gap-0.5 py-2 text-[11px] ' + (active ? 'font-medium text-brand-600' : 'text-slate-400')}
            >
              <Icon className={active ? 'text-brand-600' : ''} />
              <span>{SHORT_LABEL[item.key]}</span>
            </Link>
          )
        })})
      </div>
    </nav>
  )
}
