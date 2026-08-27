/**
 * 教师端共享 UI 原语（无事件处理器，RSC/客户端组件通用）：
 * 页头、状态徽章、进度条、表格/输入样式常量。
 * 视觉基调：企业级后台——发丝线分隔、12px 辅助文字、tabular-nums 数字右对齐。
 */

/** 单词状态 → 徽章元信息（与 docs/05 §4 状态机对应） */
export const STATUS_META: Record<string, { label: string; dot: string; text: string }> = {
  NEW: { label: '未学', dot: 'bg-slate-300', text: 'text-slate-500' },
  LEARNING: { label: '学习中', dot: 'bg-amber-400', text: 'text-amber-600' },
  REVIEWING: { label: '复习中', dot: 'bg-brand-500', text: 'text-brand-600' },
  KNOCKED: { label: '已斩', dot: 'bg-emerald-500', text: 'text-emerald-600' },
}

export function StatusBadge({ status, size = 'sm' }: { status: string; size?: 'sm' | 'md' }) {
  const meta = STATUS_META[status] ?? { label: status, dot: 'bg-slate-300', text: 'text-slate-500' }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white font-medium ${meta.text} ${
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}

export function PageHeader({
  title,
  desc,
  actions,
}: {
  title: string
  desc?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h1>
        {desc && <p className="mt-1 text-sm text-slate-500">{desc}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

/** 进度条：pct 0-100 */
export function ProgressBar({ pct, className = '' }: { pct: number; className?: string }) {
  const clamped = Math.max(0, Math.min(100, pct))
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="h-1.5 min-w-16 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-brand-500 transition-all"
          style={{ width: `${clamped}%` }}
        />
      </div>
      <span className="w-9 text-right text-xs tabular-nums text-slate-500">{Math.round(clamped)}%</span>
    </div>
  )
}

/** 学习进度 → 状态判定（T5"背了没有"：低完成度高亮） */
export function progressTone(learnedPct: number, knockedPct: number): {
  label: string
  cls: string
} {
  if (learnedPct === 100 && knockedPct === 100) return { label: '全部已斩', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
  if (learnedPct === 100) return { label: '已学完', cls: 'bg-brand-50 text-brand-700 border-brand-200' }
  if (learnedPct > 0) return { label: '进行中', cls: 'bg-amber-50 text-amber-700 border-amber-200' }
  return { label: '未开始', cls: 'bg-red-50 text-red-600 border-red-200' }
}

export function Tag({ label, cls }: { label: string; cls: string }) {
  return <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${cls}`}>{label}</span>
}

/** 表格样式常量（发丝线 + 12px 表头 + 40px 行高） */
export const tableCls = 'w-full border-separate border-spacing-0 text-sm'
export const thCls =
  'sticky top-0 z-10 border-b border-slate-200 bg-slate-50/95 px-4 py-2.5 text-left text-xs font-medium text-slate-500 backdrop-blur'
export const tdCls = 'border-b border-slate-100 px-4 py-2.5 align-middle'

/** 表单输入样式 */
export const inputCls =
  'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 ' +
  'outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100'
export const labelCls = 'mb-1.5 block text-xs font-medium text-slate-600'

/** 按钮样式常量 */
export const btnPrimaryCls =
  'inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white ' +
  'transition hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-200 disabled:cursor-not-allowed disabled:opacity-50'
export const btnSecondaryCls =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium ' +
  'text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:opacity-50'
export const btnGhostCls =
  'inline-flex h-8 items-center rounded-md px-2.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50'

export function EmptyState({ text, sub }: { text: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-300">
        <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M3 3.5h10v9H3zM3 6h10" />
        </svg>
      </div>
      <p className="text-sm text-slate-500">{text}</p>
      {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
    </div>
  )
}
