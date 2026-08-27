import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { getTodaySummary } from '@/server/queue'
import { getActivePlan, getMasteryOverview, getTodayDone } from '@/server/student'
import { PageHeader, ProgressBar } from '@/components/ui'
import { AlertIcon, ArchiveIcon, CalendarIcon, ClockIcon, StarIcon } from '@/components/icons'

export default async function DashboardPage() {
  const user = await requireUser()
  const [summary, mastery, plan, todayDone] = await Promise.all([
    getTodaySummary(user.id),
    getMasteryOverview(user.id),
    getActivePlan(user.id),
    getTodayDone(user.id),
  ])
  const newWordsTotal = summary.assignments.reduce((sum, a) => sum + (a.totalWords - a.learnedWords), 0)
  const planPct = plan ? Math.min(100, Math.round((todayDone / plan.dailyTarget) * 100)) : 0

  return (
    <div className="space-y-6">
      <PageHeader title={'你好，' + user.name} desc="今天的背词任务与掌握情况一览" />

      {/* 三色概览 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200/70 bg-white p-5">
          <p className="text-sm text-slate-500">今日新词</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-brand-600">{newWordsTotal}</p>
        </div>
        <Link href="/review" className="rounded-xl border border-slate-200/70 bg-white p-5 transition hover:border-brand-200">
          <p className="text-sm text-slate-500">待复习</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-amber-500">{summary.dueReview}</p>
        </Link>
        <Link href="/words?status=KNOCKED" className="rounded-xl border border-slate-200/70 bg-white p-5 transition hover:border-emerald-200">
          <p className="text-sm text-slate-500">已斩单词</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-emerald-600">{summary.knocked}</p>
        </Link>
      </div>

      {/* 今日计划（S6） */}
      {plan && (
        <section className="rounded-xl border border-slate-200/70 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-slate-800">今日计划 · {plan.title}</h2>
            <Link href="/plan" className="text-xs text-brand-600 hover:underline">调整计划</Link>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            每日目标 <span className="font-semibold tabular-nums text-slate-800">{plan.dailyTarget}</span> 词，
            今日已完成 <span className="font-semibold tabular-nums text-brand-600">{todayDone}</span> 词
          </p>
          <ProgressBar pct={planPct} className="mt-3" />
          <Link
            href="/study"
            className="mt-3 inline-block rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-100"
            data-testid="plan-learn-entry"
          >
            开始今日过关
          </Link>
        </section>
      )}

      {/* 快捷入口 */}
      <div className="flex gap-3">
        <Link href="/review" className="flex-1 rounded-lg bg-brand-600 py-2.5 text-center text-sm font-medium text-white transition hover:bg-brand-700">
          {summary.dueReview > 0 ? '去复习（' + summary.dueReview + ' 词）' : '去复习'}
        </Link>
        <Link href="/self-study" className="flex-1 rounded-lg border border-brand-200 py-2.5 text-center text-sm font-medium text-brand-600 transition hover:bg-brand-50">
          自学选词
        </Link>
      </div>

      {/* 次级功能快捷入口（仅移动端，桌面走侧边栏） */}
      <div className="grid grid-cols-5 gap-2 rounded-xl border border-slate-200/70 bg-white p-4 lg:hidden">
        {[
          { href: '/review-plan', label: '复习计划', Icon: ClockIcon },
          { href: '/stats', label: '打卡', Icon: CalendarIcon },
          { href: '/wrong-book', label: '错题本', Icon: AlertIcon },
          { href: '/wordbook', label: '生词本', Icon: StarIcon },
          { href: '/archive', label: '资料库', Icon: ArchiveIcon },
        ].map(({ href, label, Icon }) => (
          <Link key={href} href={href} className="flex flex-col items-center gap-1.5 text-slate-600">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
              <Icon className="h-4 w-4" />
            </span>
            <span className="text-[11px]">{label}</span>
          </Link>
        ))}
      </div>

      {/* 掌握状态（S7） */}
      <section className="rounded-xl border border-slate-200/70 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-slate-800">掌握状态</h2>
          <Link href="/words" className="text-xs text-brand-600 hover:underline">查看全部</Link>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link href="/words?status=KNOCKED" className="rounded-lg border border-slate-100 p-3 hover:border-emerald-200">
            <p className="text-xs text-slate-400">已斩</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600">{mastery.knocked}</p>
          </Link>
          <Link href="/words?status=UNMASTERED" className="rounded-lg border border-slate-100 p-3 hover:border-brand-200">
            <p className="text-xs text-slate-400">复习中</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-brand-600">{mastery.reviewing}</p>
          </Link>
          <Link href="/words?status=UNMASTERED" className="rounded-lg border border-slate-100 p-3 hover:border-amber-200">
            <p className="text-xs text-slate-400">学习中</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-amber-500">{mastery.learning}</p>
          </Link>
          <Link href="/words?status=WEAK" className="rounded-lg border border-slate-100 p-3 hover:border-red-200">
            <p className="text-xs text-slate-400">薄弱词</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-red-500">{mastery.weakWords.length}</p>
          </Link>
        </div>
      </section>

      {/* 课课练 */}
      <section className="rounded-xl border border-slate-200/70 bg-white p-5">
        <h2 className="text-sm font-medium text-slate-800">我的课课练</h2>
        {summary.assignments.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">暂无进行中的课课练</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {summary.assignments.map((a) => {
              const remaining = a.totalWords - a.learnedWords
              const pct = a.totalWords === 0 ? 0 : Math.round((a.learnedWords / a.totalWords) * 100)
              return (
                <li key={a.id} className="rounded-lg border border-slate-100 p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800">{a.title}</span>
                    <span className="text-xs text-slate-400">
                      {a.learnedWords}/{a.totalWords} 词
                      {a.dueDate ? ' · 截止 ' + a.dueDate.toLocaleDateString('zh-CN') : ''}
                    </span>
                  </div>
                  <ProgressBar pct={pct} className="mt-2" />
                  {remaining > 0 && (
                    <Link href={'/learn/' + a.id} className="mt-2 inline-block rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-100">
                      继续学习（剩 {remaining} 词）
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
