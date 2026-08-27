import Link from 'next/link'
import { LogoutForm } from '@/components/logout-form'
import { BrandMark } from '@/components/icons'
import { StudentMobileNav } from './student-mobile-nav'
import { StudentNav } from './student-nav'
import { AccentToggle } from '@/components/accent-toggle'
import { TextOnlyToggle } from '@/components/text-only-toggle'
import { PushSubscribe } from '@/components/push-subscribe'

/**
 * 学生端布局壳：左侧固定导航 + 顶部移动端导航（镜像老师端 teacher-shell）。
 * 视觉统一：品牌蓝 side-nav、发丝线分隔、无渐变无 emoji。
 */
export function StudentShell({ userName, children }: { userName: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      {/* 侧边导航（桌面） */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col border-r border-slate-200/70 bg-white lg:flex">
        <Link href="/dashboard" className="flex items-center gap-2.5 px-5 pb-5 pt-6">
          <BrandMark />
          <span>
            <span className="block text-[15px] font-semibold tracking-tight text-slate-900">开课斩</span>
            <span className="block text-[11px] text-slate-400">学生端</span>
          </span>
        </Link>
        <StudentNav />
        <div className="mt-auto border-t border-slate-200/70 px-4 py-4">
          <div className="mb-3 px-1">
            <span className="mb-1.5 block text-[11px] text-slate-400">发音</span>
            <AccentToggle />
          </div>
          <div className="mb-3 px-1">
            <span className="mb-1.5 block text-[11px] text-slate-400">学习模式</span>
            <TextOnlyToggle />
          </div>
          <div className="mb-3 px-1">
            <span className="mb-1.5 block text-[11px] text-slate-400">提醒</span>
            <PushSubscribe />
          </div>
          <div className="mb-3 flex items-center gap-2.5 px-1">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-600">
              {(userName || '?').slice(0, 1)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-slate-800">{userName}</span>
              <span className="block text-[11px] text-slate-400">学生</span>
            </span>
          </div>
          <LogoutForm />
        </div>
      </aside>

      {/* 移动端顶栏 */}
      <div className="sticky top-0 z-20 border-b border-slate-200/70 bg-white lg:hidden">
        <div className="flex items-center gap-2.5 px-4 pt-3">
          <BrandMark className="h-6 w-6" />
          <span className="text-sm font-semibold text-slate-900">开课斩 · 学生端</span>
          <span className="ml-auto flex items-center gap-3">
            <span className="w-24 shrink-0"><AccentToggle /></span>
            <LogoutForm />
          </span>
        </div>
      </div>
      {/* 移动端底部标签栏 */}
      <StudentMobileNav />

      {/* 内容区 */}
      <div className="lg:pl-56">
        <main className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-6 lg:px-10 lg:py-8 lg:pb-8">{children}</main>
      </div>
    </div>
  )
}
