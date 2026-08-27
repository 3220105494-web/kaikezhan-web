'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  GridIcon, RefreshIcon, BookIcon, SearchIcon, TargetIcon,
} from '@/components/icons'
import { NAV_ITEMS, type StudentNavKey } from './nav-items'

const PRIMARY = ['dashboard', 'review', 'words', 'selfstudy', 'plan'] as const satisfies readonly StudentNavKey[]
type PrimaryNavKey = (typeof PRIMARY)[number]

const ICONS: Record<PrimaryNavKey, (p: { className?: string }) => React.JSX.Element> = {
  dashboard: GridIcon,
  review: RefreshIcon,
  words: BookIcon,
  selfstudy: SearchIcon,
  plan: TargetIcon,
}

// 底部栏用短标签（侧边栏仍用完整标签）
const SHORT_LABEL: Record<PrimaryNavKey, string> = {
  dashboard: '首页',
  review: '复习',
  words: '词库',
  selfstudy: '自学',
  plan: '计划',
}

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + '/')
}

/** 移动端底部标签栏：5 个核心入口整齐排列，桌面端隐藏 */
export function StudentMobileNav() {
  const pathname = usePathname()
  const primaryItems = PRIMARY.map((k) => NAV_ITEMS.find((i) => i.key === k)!)

  return (
    <nav className='fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden'>
      <div className='mx-auto grid max-w-md grid-cols-5'>
        {primaryItems.map((item) => {
          const active = isActive(pathname, item.href)
          const Icon = ICONS[item.key as PrimaryNavKey]
          return (
            <Link
              key={item.href}
              href={item.href}
              className={'flex flex-col items-center gap-0.5 py-2 text-[11px] ' + (active ? 'font-medium text-brand-600' : 'text-slate-400')}
            >
              <Icon className={active ? 'text-brand-600' : ''} />
              <span>{SHORT_LABEL[item.key as PrimaryNavKey]}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
