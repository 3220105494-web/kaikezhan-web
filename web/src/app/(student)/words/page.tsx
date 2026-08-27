import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { WordRowActions } from '@/components/word-row-actions'
import { WordlistSelect } from '@/components/wordlist-select'
import { WordlistSearch } from '@/components/wordlist-search'
import { WrongWordActions } from '@/components/wrong-word-actions'
import { FavoriteStar } from '@/components/favorite-star'
import { ProficiencyDot } from '@/components/proficiency-dot'
import { formatDue } from '@/lib/due'
import { getMasteryOverview, getRecentAttempts } from '@/server/student'
import { PageHeader } from '@/components/ui'
import type { WordStatus } from '@/types/domain'

const PAGE_SIZE = 50

const STATUS_TABS = [
  { key: 'ALL', label: '全部' },
  { key: 'UNMASTERED', label: '未掌握' },
  { key: 'KNOCKED', label: '已斩' },
  { key: 'WEAK', label: '薄弱词' },
] as const

type TabKey = (typeof STATUS_TABS)[number]['key']

const STATUS_PRIORITY: Record<WordStatus, number> = { KNOCKED: 3, REVIEWING: 2, LEARNING: 1, NEW: 0 }

function statusFilter(tab: TabKey): { status?: string | { in: string[] } } {
  if (tab === 'KNOCKED') return { status: 'KNOCKED' }
  if (tab === 'UNMASTERED') return { status: { in: ['NEW', 'LEARNING', 'REVIEWING'] } }
  return {}
}

function aggregateStatus(statuses: string[]): WordStatus | null {
  let best: WordStatus | null = null
  for (const s of statuses) {
    const cur = s as WordStatus
    if (best === null || STATUS_PRIORITY[cur] > STATUS_PRIORITY[best]) best = cur
  }
  return best
}

const STATUS_BADGE: Record<string, string> = {
  NEW: 'bg-slate-100 text-slate-500',
  LEARNING: 'bg-amber-100 text-amber-700',
  REVIEWING: 'bg-brand-100 text-brand-700',
  KNOCKED: 'bg-emerald-100 text-emerald-700',
}

const STATUS_LABEL: Record<WordStatus, string> = {
  NEW: '未学',
  LEARNING: '学习中',
  REVIEWING: '复习中',
  KNOCKED: '已斩',
}

export default async function WordsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; listId?: string; page?: string; letter?: string; q?: string }>
}) {
  const user = await requireUser()
  const { status = 'ALL', listId, page = '1', letter: rawLetter, q: rawQ } = await searchParams
  const tab: TabKey = (STATUS_TABS.some((t) => t.key === status) ? status : 'ALL') as TabKey
  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1)
  const letter = /^[a-z]$/i.test(rawLetter ?? '') ? (rawLetter ?? '').toLowerCase() : undefined
  const q = (rawQ ?? '').trim().slice(0, 40) || undefined

  const [wordlists, mastery] = await Promise.all([
    prisma.wordList.findMany({ select: { listId: true, name: true, type: true }, orderBy: { listId: 'asc' } }),
    getMasteryOverview(user.id),
  ])

  // 该学生已斩词集合（词级最高状态为 KNOCKED），浏览模式状态筛选与考纲字母进度共用
  const knockedIds = new Set(
    (await prisma.wordState.findMany({ where: { userId: user.id, status: 'KNOCKED' }, select: { wordId: true } })).map((s) => s.wordId),
  )

  // ---------- 模式 WEAK：薄弱词（累计答错 > 0，跨行聚合） ----------
  if (tab === 'WEAK' && !listId) {
    return (
      <div className="space-y-6">
        <PageHeader title="薄弱词" desc="累计答错次数较多的词，建议重点复习" />
        <MasteryStrip mastery={mastery} />
        <div className="overflow-hidden rounded-xl border border-slate-200/70 bg-white">
          {mastery.weakWords.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">暂无薄弱词，继续保持</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {mastery.weakWords.map((w) => (
                <li key={w.wordId} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <span className="font-medium text-slate-800">{w.word}</span>
                    <p className="mt-0.5 text-xs text-slate-400">{w.translation}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs tabular-nums text-red-500">答错 {w.totalWrong} 次</span>
                    <WrongWordActions wordId={w.wordId} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    )
  }

  // ---------- 模式 1：我的学习记录 ----------
  let total = 0
  let rows: { id: string; word: string; wordId: string; assignmentId: string; status: string; source: string; isKaogang: boolean; wrongCount: number; fsrsDue: Date | null; correctStreak: number }[] = []

  if (!listId) {
    total = await prisma.wordState.count({ where: { userId: user.id, ...statusFilter(tab) } })
    const states = await prisma.wordState.findMany({
      where: { userId: user.id, ...statusFilter(tab) },
      include: { word: { select: { word: true, inKaogang: true } } },
      orderBy: { createdAt: 'desc' },
      take: PAGE_SIZE,
      skip: (pageNum - 1) * PAGE_SIZE,
    })
    const assignmentIds = [...new Set(states.map((s) => s.assignmentId).filter((id) => id !== ''))]
    const assignments = assignmentIds.length
      ? await prisma.assignment.findMany({ where: { id: { in: assignmentIds } }, select: { id: true, title: true } })
      : []
    const titleById = new Map(assignments.map((a) => [a.id, a.title]))
    rows = states.map((s) => ({
      id: s.id,
      word: s.word.word,
      wordId: s.wordId,
      assignmentId: s.assignmentId,
      status: s.status,
      source: s.assignmentId === '' ? '自主学习' : titleById.get(s.assignmentId) ?? '课课练',
      isKaogang: s.word.inKaogang,
      wrongCount: s.wrongCount,
      fsrsDue: s.fsrsDue,
      correctStreak: s.correctStreak,
    }))
  }

  // ---------- 模式 2：词库浏览 ----------
  let browseTotal = 0
  let browseRows: { word: string; wordId: string; status: WordStatus | null; isKaogang: boolean; isPhrase: boolean }[] = []
  let currentList: { id: string; listId: string; name: string } | null = null
  if (listId) {
    currentList = await prisma.wordList.findUnique({ where: { listId }, select: { id: true, listId: true, name: true } })
    if (currentList) {
      // 状态筛选下沉到查询层（此前在分页后过滤，导致翻页总数错乱、跨页漏词）
      const statusCond =
        tab === 'KNOCKED'
          ? { wordId: { in: [...knockedIds] } }
          : tab === 'UNMASTERED'
            ? { wordId: { notIn: [...knockedIds] } }
            : {}
      const wordFilter = q || letter
        ? {
            word: {
              ...(q ? { OR: [{ word: { contains: q } }, { translation: { contains: q } }] } : {}),
              ...(letter ? { word: { startsWith: letter } } : {}),
            },
          }
        : {}
      const where = { wordListId: currentList.id, ...statusCond, ...wordFilter }
      browseTotal = await prisma.wordListWord.count({ where })
      const entries = await prisma.wordListWord.findMany({
        where,
        include: { word: { select: { word: true, inKaogang: true, isPhrase: true } } },
        // 词典序：考纲库（字典模式）或搜索/字母筛选时按完整单词字母序；教材单元保持原顺序
        orderBy: listId === 'kaogang' || q || letter ? { word: { word: 'asc' } } : { orderIndex: 'asc' },
        take: PAGE_SIZE,
        skip: (pageNum - 1) * PAGE_SIZE,
      })
      // 仍取本页词的聚合状态用于显示掌握度徽章
      const states = await prisma.wordState.findMany({
        where: { userId: user.id, wordId: { in: entries.map((e) => e.wordId) } },
        select: { wordId: true, status: true },
      })
      const statusByWord = new Map<string, string[]>()
      for (const s of states) statusByWord.set(s.wordId, [...(statusByWord.get(s.wordId) ?? []), s.status])
      browseRows = entries.map((e) => ({
        word: e.word.word,
        wordId: e.wordId,
        status: aggregateStatus(statusByWord.get(e.wordId) ?? []),
        isKaogang: e.word.inKaogang,
        isPhrase: e.word.isPhrase,
      }))
    }
  }

  // 考纲库字典模式：每个字母 已斩/总数 进度（A-Z），用于"看还有哪些没学"
  let letterProgress: { total: number; knocked: number }[] | null = null
  if (listId === 'kaogang' && currentList) {
    const kgEntries = await prisma.wordListWord.findMany({
      where: { wordListId: currentList.id },
      select: { wordId: true, word: { select: { word: true } } },
    })
    const totalArr = new Array(26).fill(0) as number[]
    const knArr = new Array(26).fill(0) as number[]
    for (const e of kgEntries) {
      const ch = (e.word.word[0] ?? '').toLowerCase()
      const idx = ch.charCodeAt(0) - 97
      if (idx >= 0 && idx < 26) {
        totalArr[idx]++
        if (knockedIds.has(e.wordId)) knArr[idx]++
      }
    }
    letterProgress = totalArr.map((t, i) => ({ total: t, knocked: knArr[i] }))
  }
  const allKnocked = letterProgress ? letterProgress.reduce((s, p) => s + p.knocked, 0) : 0
  const allTotal = letterProgress ? letterProgress.reduce((s, p) => s + p.total, 0) : 0

  const favorited = new Set(
    (await prisma.wordbookItem.findMany({ where: { userId: user.id }, select: { wordId: true } })).map((fb) => fb.wordId),
  )
  const recentLogs = await getRecentAttempts(user.id, rows.map((r) => r.wordId))

  const totalPages = Math.max(1, Math.ceil((listId ? browseTotal : total) / PAGE_SIZE))
  const safePage = Math.min(pageNum, totalPages)
  const tabsToShow = listId ? STATUS_TABS.filter((t) => t.key !== 'WEAK') : STATUS_TABS

  return (
    <div className="space-y-6">
      <PageHeader title="我的词库" desc="单词掌握状态与词库浏览" />

      {/* 掌握状态总览（S7） */}
      <MasteryStrip mastery={mastery} />

      {/* 状态筛选 */}
      <div className="flex gap-2">
        {tabsToShow.map((t) => (
          <Link
            key={t.key}
            href={`/words?status=${t.key}${listId ? `&listId=${listId}` : ''}`}
            className={`rounded-full px-4 py-1.5 text-sm ${
              tab === t.key ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {/* 词库选择 */}
      <div className="rounded-xl border border-slate-200/70 bg-white p-4">
        <label className="text-sm font-medium text-slate-700" htmlFor="wordlist">词库浏览</label>
        <WordlistSelect wordlists={wordlists} currentListId={listId ?? ''} tab={tab} />
      </div>

      {/* 词典模式：搜索 + 考纲库字母索引 */}
      {listId && (
        <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4">
          <WordlistSearch listId={listId} tab={tab} q={q ?? ''} />
          {listId === 'kaogang' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1">
                <Link
                  href={'/words?listId=' + listId + '&status=' + tab + (q ? '&q=' + q : '')}
                  className={'rounded-md px-2 py-0.5 text-xs font-medium ' + (!letter ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-100')}
                >
                  全部{letterProgress ? ' ' + allKnocked + '/' + allTotal : ''}
                </Link>
                {'abcdefghijklmnopqrstuvwxyz'.split('').map((l) => (
                  <Link
                    key={l}
                    href={'/words?listId=' + listId + '&status=' + tab + '&letter=' + l + (q ? '&q=' + q : '')}
                    className={'rounded-md px-2 py-0.5 text-xs ' + (letter === l ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-100')}
                  >
                    {l.toUpperCase()}
                  </Link>
                ))}
              </div>
              {/* 每字母 已斩/总数 进度：一眼看哪些还没学 */}
              {letterProgress && (
                <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-400">
                  {'abcdefghijklmnopqrstuvwxyz'.split('').map((l, i) => (
                    <Link
                      key={'p' + l}
                      href={'/words?listId=' + listId + '&status=' + tab + '&letter=' + l + (q ? '&q=' + q : '')}
                      className={'hover:text-brand-600 ' + (letter === l ? 'font-semibold text-brand-600' : '')}
                    >
                      {l.toUpperCase()} <span className="tabular-nums">{letterProgress[i].knocked}/{letterProgress[i].total}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 列表 */}
      <div className="overflow-hidden rounded-xl border border-slate-200/70 bg-white">
        {!listId ? (
          rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">还没有学习记录，去完成一份课课练或自学选词吧</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center justify-between px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ProficiencyDot
                      wordId={r.wordId}
                      status={r.status}
                      wrongCount={r.wrongCount}
                      fsrsDue={r.fsrsDue ? r.fsrsDue.toISOString() : null}
                      recentLogs={recentLogs.get(r.wordId) ?? []}
                    />
                    <div className="min-w-0">
                      <span className="font-medium text-slate-800">{r.word}</span>
                      {r.isKaogang && <span className="ml-2 rounded bg-purple-100 px-1.5 py-0.5 text-xs text-purple-600">考纲</span>}
                      <p className="mt-0.5 text-xs text-slate-400">{r.source}{r.fsrsDue ? ' · ' + formatDue(r.fsrsDue.toISOString()) : ''}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <FavoriteStar wordId={r.wordId} favorited={favorited.has(r.wordId)} />
                    <span className={`rounded-full px-2.5 py-1 text-xs ${STATUS_BADGE[r.status]}`}>{STATUS_LABEL[r.status as WordStatus]}</span>
                    <WordRowActions wordId={r.wordId} assignmentId={r.assignmentId} status={r.status} />
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : (
          <div>
            <p className="border-b border-slate-100 px-4 py-3 text-sm font-medium text-slate-700">{currentList?.name}</p>
            {browseRows.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">该筛选下没有单词</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {browseRows.map((r) => (
                  <li key={r.wordId} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <span className="font-medium text-slate-800">{r.word}</span>
                      {r.isKaogang && <span className="ml-2 rounded bg-purple-100 px-1.5 py-0.5 text-xs text-purple-600">考纲</span>}
                      {r.isPhrase && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-400">短语</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <FavoriteStar wordId={r.wordId} favorited={favorited.has(r.wordId)} />
                      <span className={`rounded-full px-2.5 py-1 text-xs ${r.status ? STATUS_BADGE[r.status] : 'bg-slate-100 text-slate-400'}`}>
                        {r.status ? STATUS_LABEL[r.status] : '未学'}
                      </span>
                      <WordRowActions wordId={r.wordId} assignmentId="" status={r.status === 'KNOCKED' ? 'KNOCKED' : 'NEW'} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* 分页 */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          {safePage > 1 && (
            <Link href={'/words?status=' + tab + '&page=' + (safePage - 1) + (listId ? '&listId=' + listId : '') + (letter ? '&letter=' + letter : '') + (q ? '&q=' + q : '')} className="text-brand-600 hover:underline">← 上一页</Link>
          )}
          <span className="tabular-nums text-slate-400">{safePage} / {totalPages}</span>
          {safePage < totalPages && (
            <Link href={'/words?status=' + tab + '&page=' + (safePage + 1) + (listId ? '&listId=' + listId : '') + (letter ? '&letter=' + letter : '') + (q ? '&q=' + q : '')} className="text-brand-600 hover:underline">下一页 →</Link>
          )}
        </div>
      )}
    </div>
  )
}

/** 掌握状态总览条（S7） */
function MasteryStrip({ mastery }: { mastery: { knocked: number; reviewing: number; learning: number; weakWords: unknown[] } }) {
  const items = [
    { label: '已斩', value: mastery.knocked, cls: 'text-emerald-600' },
    { label: '复习中', value: mastery.reviewing, cls: 'text-brand-600' },
    { label: '学习中', value: mastery.learning, cls: 'text-amber-500' },
    { label: '薄弱词', value: mastery.weakWords.length, cls: 'text-red-500' },
  ]
  return (
    <div className="grid grid-cols-4 gap-3 rounded-xl border border-slate-200/70 bg-white p-4">
      {items.map((it) => (
        <div key={it.label} className="text-center">
          <p className={`text-2xl font-semibold tabular-nums ${it.cls}`}>{it.value}</p>
          <p className="mt-0.5 text-xs text-slate-400">{it.label}</p>
        </div>
      ))}
    </div>
  )
}
