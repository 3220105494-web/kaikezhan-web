import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { PronunciationProvider } from '@/components/pronunciation'
import { BrandMark } from '@/components/icons'
import { LogoutForm } from '@/components/logout-form'

/**
 * 沉浸式布局：学习/过关会话全屏（无侧边导航，最小 chrome），像百词斩一样专注。
 * 仍提供 PronunciationProvider（口音偏好从主界面持久化到 localStorage）。
 */
export default async function StudentFocusLayout({ children }: { children: React.ReactNode }) {
  await requireRole('STUDENT')
  return (
    <PronunciationProvider>
      <main className="min-h-screen bg-slate-50">
        <div className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-2.5">
            <div className="flex items-center gap-2">
              <BrandMark className="h-5 w-5" />
              <span className="text-sm font-semibold text-slate-900">开课斩</span>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/dashboard" className="text-xs text-slate-500 hover:text-slate-700">
                退出本次过关
              </Link>
              <LogoutForm />
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-2xl px-4 py-6">{children}</div>
      </main>
    </PronunciationProvider>
  )
}
