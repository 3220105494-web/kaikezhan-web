import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { getWordlistCatalog, getWordlistWords } from '@/server/progress'
import { WordCheckbox } from '@/components/teacher/word-checkbox'
import { SelectionBar } from '@/components/teacher/selection-bar'
import { EmptyState, PageHeader, tableCls, thCls, tdCls, inputCls } from '@/components/teacher/ui'
import { SearchIcon, SendIcon } from '@/components/icons'

const PAGE_SIZE = 50

const VOLUME_LABEL: Record<string, string> = {
  kaogang: '考纲库',
  '7a': '七年级上',
  '7b': '七年级下',
  '8a': '八年级上',
  '8b': '八年级下',
  '9': '九年级',
}
const VOLUME_ORDER = ['kaogang', '7a', '7b', '8a', '8b', '9']

function unitShortName(unit: string | null): string {
  if (!unit) return ''
  return unit.replace(/^Starter Unit/, '预备单元').replace(/^Unit /, 'U')
}

/** 词库浏览选词（需求 T2）：考纲库/教材单元筛选、勾选、跨页带去发布 */
export default async function TeacherWordlistsPage({
  searchParams,
}: {
  searchParams: Promise<{ volume?: string; unit?: string; q?: string; page?: string }>
}) {
  const user = await requireRole('TEACHER')
  const { volume = 'kaogang', unit, q = '', page = '1' } = await searchParams

  const catalog = await getWordlistCatalog()
  const kaogang = catalog.find((l) => l.type === 'KAOGANG')
  const textbook = catalog.filter((l) => l.type === 'TEXTBOOK')
  const volumeKeys = new Set(textbook.map((l) => l.volume).filter((v): v is string => Boolean(v)))

  const volumeKey = volumeKeys.has(volume) ? volume : 'kaogang'
  const units = textbook.filter((l) => l.volume === volumeKey)
  const unitListId =
    unit && units.some((u) => u.listId === unit)
      ? unit
      : volumeKey === 'kaogang'
        ? kaogang?.listId ?? ''
        : units[0]?.listId ?? ''
  const currentUnit = catalog.find((l) => l.listId === unitListId)

  const queryBase = (overrides: Record<string, string>) => {
    const p = new URLSearchParams({ volume: volumeKey, unit: unitListId, q, page: '1', ...overrides })
    return `/teacher/wordlists?${p.toString()}`
  }

  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1)
  const fetched = currentUnit && unitListId ? await getWordlistWords(unitListId, pageNum, PAGE_SIZE, q) : null
  const data = fetched ?? { total: 0, words: [] }
  const totalPages = Math.max(1, Math.ceil((data.total ?? 0) / PAGE_SIZE))
  const safePage = Math.min(pageNum, totalPages)
  // 页码越界（如 ?page=999）：重定向到最后一页，避免空表+错误页码的错位
  if (data.total > 0 && pageNum > totalPages) {
    redirect(queryBase({ page: String(totalPages) }))
  }

  return (
    <div className="pb-24">
      <PageHeader
        title="词库选词"
        desc="考纲库与教材单元词表，勾选后一键带到发布页；整单元可直接发布"
      />

      {/* 册级标签 */}
      <div className="rise-in mb-4 flex flex-wrap gap-1.5" data-testid="volume-tabs">
        {VOLUME_ORDER.map((v) => {
          const available = v === 'kaogang' ? Boolean(kaogang) : volumeKeys.has(v)
          if (!available) return null
          const active = v === volumeKey
          return (
            <Link
              key={v}
              href={`/teacher/wordlists?volume=${v}`}
              className={`rounded-lg px-3.5 py-1.5 text-sm transition ${
                active ? 'bg-brand-600 font-medium text-white' : 'bg-white text-slate-600 shadow-sm hover:bg-slate-100'
              }`}
              data-testid={`volume-${v}`}
            >
              {VOLUME_LABEL[v]}
            </Link>
          )
        })}
      </div>

      {/* 单元标签 */}
      {units.length > 0 && (
        <div className="rise-in mb-5 flex flex-wrap gap-1.5" style={{ animationDelay: '40ms' }} data-testid="unit-tabs">
          {units.map((u) => (
            <Link
              key={u.listId}
              href={`/teacher/wordlists?volume=${volumeKey}&unit=${u.listId}`}
              className={`rounded-md border px-3 py-1 text-xs transition ${
                u.listId === unitListId
                  ? 'border-brand-200 bg-brand-50 font-medium text-brand-700'
                  : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700'
              }`}
              data-testid={`unit-${u.listId}`}
            >
              {unitShortName(u.unit)}
              <span className="ml-1 tabular-nums text-slate-400">{u.wordCount}</span>
            </Link>
          ))}
        </div>
      )}

      {/* 词表卡片 */}
      <div className="rise-in overflow-hidden rounded-xl border border-slate-200/80 bg-white" style={{ animationDelay: '80ms' }}>
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-800" data-testid="current-unit-name">
              {currentUnit?.name ?? '词库'}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {data.total} 词{currentUnit?.edition ? ` · ${currentUnit.edition}` : ''}
            </p>
          </div>
          {/* 整单元发布（WORDLIST 模式） */}
          <Link
            href={`/teacher/assignments?listId=${unitListId}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 text-xs font-medium text-brand-700 transition hover:bg-brand-100"
            data-testid="publish-whole-unit"
          >
            <SendIcon />
            整单元发布
          </Link>
          <form action="/teacher/wordlists" className="relative">
            {/* 隐藏字段保住册/单元上下文（否则回车搜索会掉回考纲库） */}
            <input type="hidden" name="volume" value={volumeKey} />
            <input type="hidden" name="unit" value={unitListId} />
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="搜索单词或释义"
              className={`${inputCls} w-48 pl-8`}
            />
          </form>
        </div>

        {data.words.length === 0 ? (
          <EmptyState text={q ? '没有匹配的单词' : '该词库暂无单词'} />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls} data-testid="word-table">
              <thead>
                <tr>
                  <th className={`${thCls} w-10`}>
                    <span className="sr-only">勾选</span>
                  </th>
                  <th className={thCls}>单词</th>
                  <th className={thCls}>音标</th>
                  <th className={thCls}>词性</th>
                  <th className={thCls}>释义</th>
                  <th className={thCls}>标记</th>
                </tr>
              </thead>
              <tbody>
                {data.words.map((w) => (
                  <tr key={w.wordId} className="transition hover:bg-slate-50/60">
                    <td className={`${tdCls} w-10`}>
                      <WordCheckbox wordId={w.wordId} />
                    </td>
                    <td className={`${tdCls} font-medium text-slate-800`}>{w.word}</td>
                    <td className={`${tdCls} font-mono text-xs text-slate-500`}>{w.phoneticUs ?? '—'}</td>
                    <td className={`${tdCls} text-slate-500`}>{w.pos ?? '—'}</td>
                    <td className={`${tdCls} max-w-72 text-slate-600`}>{w.translation}</td>
                    <td className={`${tdCls}`}>
                      <span className="flex gap-1.5">
                        {w.inKaogang && (
                          <span className="rounded bg-purple-50 px-1.5 py-0.5 text-[11px] font-medium text-purple-600">考纲</span>
                        )}
                        {w.isPhrase && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500">短语</span>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 分页 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm">
            <span className="text-xs tabular-nums text-slate-400">
              第 {safePage} / {totalPages} 页
            </span>
            <span className="flex gap-2">
              {safePage > 1 && (
                <Link href={queryBase({ page: String(safePage - 1) })} className="text-brand-600 hover:underline">
                  ← 上一页
                </Link>
              )}
              {safePage < totalPages && (
                <Link href={queryBase({ page: String(safePage + 1) })} className="text-brand-600 hover:underline">
                  下一页 →
                </Link>
              )}
            </span>
          </div>
        )}
      </div>

      <SelectionBar />
    </div>
  )
}
