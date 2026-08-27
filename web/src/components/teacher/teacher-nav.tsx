'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { GridIcon, UsersIcon, BookIcon, SendIcon, ChartIcon, StarIcon } from '@/components/icons'
import { NAV_ITEMS, type NavKey } from './nav-items'

/** key → 图标组件（图标是函数组件，只能在客户端映射） */
const ICONS: Record<NavKey, (p: { className?: string }) => React.JSX.Element> = {
  dashboard: GridIcon,
  classes: UsersIcon,
  wordlists: BookIcon,
  assignments: SendIcon,
  progress: ChartIcon,
  ranking: StarIcon,
}

/** 侧边导航：usePathname 判定激活态 */
export function TeacherNav() {
  const pathname = usePathname()
  return (
    <nav className="flex-1 space-y-0.5 px-3">
      {NAV_ITEMS.map((item) => {
        const active = pathname === item.href
        const Icon = ICONS[item.key]
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
              active
                ? 'bg-brand-50 font-medium text-brand-700'
                : 'font-normal text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Icon className={active ? 'text-brand-600' : 'text-slate-400'} />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
