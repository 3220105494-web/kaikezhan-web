import { requireUser } from '@/lib/auth'
import { getMakeupCandidates, getStats, HEATMAP_DAYS } from '@/server/student'
import { MakeupPanel } from '@/components/makeup-panel'
import { PageHeader } from '@/components/ui'

export default async function StatsPage() {
  const user = await requireUser()
  const [stats, candidates] = await Promise.all([getStats(user.id), getMakeupCandidates(user.id)])

  const todayDesc = stats.todayChecked
    ? '今日已打卡（完成 ' + stats.todayDone + ' 词，斩 ' + stats.todayKnocked + ' 词）'
    : '今天还没打卡，去学几个词吧'

  const kpis = [
    { label: '连续打卡', value: stats.streak, unit: '天', cls: 'text-brand-600' },
    { label: '累计斩词', value: stats.totalKnocked, unit: '词', cls: 'text-emerald-600' },
    { label: '累计学过', value: stats.totalLearned, unit: '词', cls: 'text-slate-700' },
    { label: '今日完成', value: stats.todayDone, unit: '词', cls: 'text-amber-500' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title="打卡统计" desc={todayDesc} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-xl border border-slate-200/70 bg-white p-4">
            <p className="text-xs text-slate-400">{k.label}</p>
            <p className={'mt-1 text-2xl font-semibold tabular-nums ' + k.cls}>
              {k.value}
              <span className="ml-1 text-xs font-normal text-slate-400">{k.unit}</span>
            </p>
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-slate-200/70 bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-medium text-slate-800">近 {HEATMAP_DAYS / 7} 周斩词热力</h2>
          <span className="text-xs text-slate-400">颜色越深 = 当天斩词越多</span>
        </div>
        <Heatmap heatmap={stats.heatmap} />
      </section>

      <section className="rounded-xl border border-slate-200/70 bg-white p-5">
        <h2 className="mb-2 text-sm font-medium text-slate-800">补签</h2>
        <MakeupPanel candidates={candidates} remaining={stats.makeupRemaining} />
      </section>
    </div>
  )
}

function heatColor(done: number, knocked: number): string {
  if (done === 0 && knocked === 0) return 'bg-slate-100'
  if (knocked === 0) return 'bg-brand-100'
  if (knocked <= 2) return 'bg-brand-300'
  if (knocked <= 4) return 'bg-brand-400'
  return 'bg-brand-600'
}

function cellTitle(c: { date: string; doneCount: number; knockedCount: number; isMakeup: boolean }): string {
  return c.date + ' · 完成 ' + c.doneCount + ' 词，斩 ' + c.knockedCount + ' 词' + (c.isMakeup ? '（补签）' : '')
}

function Heatmap({ heatmap }: { heatmap: { date: string; doneCount: number; knockedCount: number; isMakeup: boolean }[] }) {
  const firstDate = new Date(heatmap[0].date + 'T00:00:00')
  const pad = firstDate.getDay()
  const cells: ({ date: string; doneCount: number; knockedCount: number; isMakeup: boolean } | null)[] = [
    ...Array(pad).fill(null),
    ...heatmap,
  ]

  return (
    <div className="overflow-x-auto pb-1">
      <div className="grid grid-flow-col gap-1" style={{ gridTemplateRows: 'repeat(7, 14px)', gridAutoColumns: '14px' }}>
        {cells.map((c, i) =>
          c === null ? (
            <span key={'pad-' + i} className="h-3.5 w-3.5 rounded-[3px]" />
          ) : (
            <span key={c.date} className={'h-3.5 w-3.5 rounded-[3px] ' + heatColor(c.doneCount, c.knockedCount)} title={cellTitle(c)} />
          ),
        )}
      </div>
    </div>
  )
}
