/**
 * 学生端 Phase 5 只读查询（S5 自学 / S7 掌握视图 / S9 打卡统计 / S10 错题本 / S6 计划）。
 * 数据口径与老师端 progress.ts 对齐：WordState 按 wordId 聚合（一词可有多行——
 * 每份课课练/自学各一行），状态取"最高"（KNOCKED > REVIEWING > LEARNING > NEW）。
 * 全部只读、无副作用。
 */
import { prisma } from '@/lib/prisma'
import { favoriteWordIds, poolOf, toLearnItem, type LearnWordItem } from './queue'

const STATUS_PRIORITY: Record<string, number> = { KNOCKED: 3, REVIEWING: 2, LEARNING: 1, NEW: 0 }

function bestStatus(statuses: string[]): string | null {
  let best: string | null = null
  for (const s of statuses) {
    if (best === null || STATUS_PRIORITY[s] > STATUS_PRIORITY[best]) best = s
  }
  return best
}

/** 本地时区日期串 "YYYY-MM-DD" */
function dateStr(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function startOfDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

// ---------- S5 自学选词 ----------

export interface SelfStudyList {
  listId: string
  name: string
  type: string
  grade: number | null
  volume: string | null
  unit: string | null
  wordCount: number
}

/** 自学目录：考纲库 + 教材单元库，按 listId 排序 */
export async function getSelfStudyCatalog(): Promise<SelfStudyList[]> {
  const lists = await prisma.wordList.findMany({
    include: { _count: { select: { words: true } } },
    orderBy: { listId: 'asc' },
  })
  return lists.map((l) => ({
    listId: l.listId,
    name: l.name,
    type: l.type,
    grade: l.grade,
    volume: l.volume,
    unit: l.unit,
    wordCount: l._count.words,
  }))
}

/** 自学队列：词表中该学生"从未学过"的词（无任何 WordState 行），按 orderIndex */
export async function getSelfStudyQueue(
  userId: string,
  listId: string,
): Promise<{ name: string; words: LearnWordItem[] } | null> {
  const list = await prisma.wordList.findUnique({
    where: { listId },
    include: { words: { include: { word: true }, orderBy: { orderIndex: 'asc' } } },
  })
  if (!list) return null

  const learned = await prisma.wordState.findMany({
    where: { userId, wordId: { in: list.words.map((w) => w.wordId) } },
    select: { wordId: true },
  })
  const learnedIds = new Set(learned.map((s) => s.wordId))
  const pending = list.words.filter((w) => !learnedIds.has(w.wordId))
  const pool = poolOf(list.words.map((w) => w.word))
  const favIds = await favoriteWordIds(userId)
  return { name: list.name, words: pending.map((w) => ({ ...toLearnItem(w, pool), favorited: favIds.has(w.wordId) })) }
}

// ---------- S7 掌握状态视图 ----------

export interface MasteryOverview {
  knocked: number
  reviewing: number
  learning: number
  /** 薄弱词：累计答错 > 0，按总答错降序（含词条信息） */
  weakWords: { wordId: string; word: string; translation: string; totalWrong: number }[]
}

export async function getMasteryOverview(userId: string): Promise<MasteryOverview> {
  const states = await prisma.wordState.findMany({
    where: { userId },
    select: { wordId: true, status: true, wrongCount: true, word: { select: { word: true, translation: true } } },
  })
  // 按 wordId 聚合：状态取最高、wrongCount 求和
  const byWord = new Map<
    string,
    { statuses: string[]; totalWrong: number; word: string; translation: string }
  >()
  for (const s of states) {
    const cur = byWord.get(s.wordId) ?? { statuses: [], totalWrong: 0, word: s.word.word, translation: s.word.translation }
    cur.statuses.push(s.status)
    cur.totalWrong += s.wrongCount
    byWord.set(s.wordId, cur)
  }
  let knocked = 0
  let reviewing = 0
  let learning = 0
  const weakWords: MasteryOverview['weakWords'] = []
  for (const [wordId, v] of byWord) {
    const best = bestStatus(v.statuses)
    if (best === 'KNOCKED') knocked++
    else if (best === 'REVIEWING') reviewing++
    else if (best === 'LEARNING') learning++
    if (v.totalWrong > 0) {
      weakWords.push({ wordId, word: v.word, translation: v.translation, totalWrong: v.totalWrong })
    }
  }
  weakWords.sort((a, b) => b.totalWrong - a.totalWrong)
  return { knocked, reviewing, learning, weakWords }
}

// ---------- S10 错题本 ----------

export interface WrongBookRow {
  wordId: string
  word: string
  translation: string
  totalWrong: number
}

/** 错题本：累计答错 ≥ 3 且尚未斩的词（跨行求和），按总答错降序 */
export async function getWrongBook(userId: string): Promise<WrongBookRow[]> {
  const states = await prisma.wordState.findMany({
    where: { userId, wrongCount: { gt: 0 } },
    select: { wordId: true, wrongCount: true, status: true, word: { select: { word: true, translation: true } } },
  })
  const byWord = new Map<string, WrongBookRow & { statuses: string[] }>()
  for (const s of states) {
    const cur = byWord.get(s.wordId) ?? {
      wordId: s.wordId,
      word: s.word.word,
      translation: s.word.translation,
      totalWrong: 0,
      statuses: [],
    }
    cur.totalWrong += s.wrongCount
    cur.statuses.push(s.status)
    byWord.set(s.wordId, cur)
  }
  return [...byWord.values()]
    .filter((w) => w.totalWrong >= 3 && bestStatus(w.statuses) !== 'KNOCKED')
    .map(({ statuses: _s, ...rest }) => rest)
    .sort((a, b) => b.totalWrong - a.totalWrong)
}

// ---------- S9 打卡统计 ----------

export const MAKEUP_MONTHLY_LIMIT = 3
export const HEATMAP_DAYS = 84 // 近 12 周

export interface StatsData {
  streak: number
  totalKnocked: number
  totalLearned: number // 累计"学过的词"（有 WordState 行的去重词数）
  todayDone: number
  todayKnocked: number
  todayChecked: boolean
  makeupUsed: number
  makeupRemaining: number
  heatmap: { date: string; doneCount: number; knockedCount: number; isMakeup: boolean }[]
}

export async function getStats(userId: string, now: Date = new Date()): Promise<StatsData> {
  const today = dateStr(now)
  const monthPrefix = today.slice(0, 7) // "YYYY-MM"

  const [states, checkIns] = await Promise.all([
    prisma.wordState.findMany({ where: { userId }, select: { wordId: true, status: true } }),
    prisma.checkIn.findMany({ where: { userId } }),
  ])

  // 累计斩词 / 累计学过（去重词数）
  const knockedSet = new Set<string>()
  const learnedSet = new Set<string>()
  for (const s of states) {
    learnedSet.add(s.wordId)
    if (s.status === 'KNOCKED') knockedSet.add(s.wordId)
  }

  const todayRow = checkIns.find((c) => c.date === today)
  const makeupUsed = checkIns.filter((c) => c.isMakeup && c.date.startsWith(monthPrefix)).length

  // 连续天数：从今天（或昨天，若今天未打卡）向前数连续有 CheckIn 的日期
  const dateSet = new Set(checkIns.map((c) => c.date))
  let streak = 0
  let cursor = new Date(now)
  if (!dateSet.has(dateStr(cursor))) cursor.setDate(cursor.getDate() - 1) // 今天未打卡，从昨天起算
  while (dateSet.has(dateStr(cursor))) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }

  // 热力：近 HEATMAP_DAYS 天
  const byDate = new Map(checkIns.map((c) => [c.date, c]))
  const heatmap: StatsData['heatmap'] = []
  for (let i = HEATMAP_DAYS - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const key = dateStr(d)
    const row = byDate.get(key)
    heatmap.push({
      date: key,
      doneCount: row?.doneCount ?? 0,
      knockedCount: row?.knockedCount ?? 0,
      isMakeup: row?.isMakeup ?? false,
    })
  }

  return {
    streak,
    totalKnocked: knockedSet.size,
    totalLearned: learnedSet.size,
    todayDone: todayRow?.doneCount ?? 0,
    todayKnocked: todayRow?.knockedCount ?? 0,
    todayChecked: Boolean(todayRow),
    makeupUsed,
    makeupRemaining: Math.max(0, MAKEUP_MONTHLY_LIMIT - makeupUsed),
    heatmap,
  }
}

/** 近 7 天中可补签的日期（当天之前、无 CheckIn），供补签面板展示 */
export async function getMakeupCandidates(userId: string, now: Date = new Date()): Promise<string[]> {
  const existing = new Set(
    (await prisma.checkIn.findMany({ where: { userId }, select: { date: true } })).map((c) => c.date),
  )
  const out: string[] = []
  for (let i = 1; i <= 7; i++) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const key = dateStr(d)
    if (!existing.has(key)) out.push(key)
  }
  return out
}

// ---------- S6 学习计划 ----------

export interface PlanData {
  id: string
  title: string
  wordListId: string | null
  dailyTarget: number
  status: string
  wordListName: string | null
}

export async function getActivePlan(userId: string): Promise<PlanData | null> {
  const plan = await prisma.studentPlan.findFirst({
    where: { userId, status: 'ACTIVE' },
    orderBy: { createdAt: 'desc' },
  })
  if (!plan) return null
  const list = plan.wordListId ? await prisma.wordList.findUnique({ where: { listId: plan.wordListId } }) : null
  return {
    id: plan.id,
    title: plan.title,
    wordListId: plan.wordListId,
    dailyTarget: plan.dailyTarget,
    status: plan.status,
    wordListName: list?.name ?? null,
  }
}

export interface PlanSession {
  title: string
  words: LearnWordItem[]
  dailyTarget: number
  totalUnlearned: number
}

/**
 * 计划的"今日过关"会话：按计划词源（词库优先，否则考纲词）取未学词，
 * 上限 = 每日目标词数。直接进百词斩式学习流，无需再选。
 */
export async function getPlanSession(userId: string): Promise<PlanSession | null> {
  const plan = await prisma.studentPlan.findFirst({
    where: { userId, status: 'ACTIVE' },
    orderBy: { createdAt: 'desc' },
  })
  if (!plan) return null

  let source: { wordId: string; word: { id: string; word: string; phoneticUs: string | null; phoneticUk: string | null; translation: string; pos: string | null; exampleEn: string | null; exampleCn: string | null; enDefinition: string | null; isPhrase: boolean } }[]
  let title: string
  if (plan.wordListId) {
    const list = await prisma.wordList.findUnique({
      where: { listId: plan.wordListId },
      include: { words: { include: { word: true }, orderBy: { orderIndex: 'asc' } } },
    })
    if (!list) return null
    source = list.words.map((w) => ({ wordId: w.wordId, word: w.word }))
    title = list.name
  } else {
    const words = await prisma.word.findMany({ where: { inKaogang: true }, orderBy: { word: 'asc' } })
    source = words.map((w) => ({ wordId: w.id, word: w }))
    title = '中考考纲词'
  }

  const learned = await prisma.wordState.findMany({
    where: { userId, wordId: { in: source.map((s) => s.wordId) } },
    select: { wordId: true },
  })
  const learnedIds = new Set(learned.map((s) => s.wordId))
  const pending = source.filter((s) => !learnedIds.has(s.wordId))
  const session = pending.slice(0, plan.dailyTarget)
  const pool = poolOf(source.map((s) => ({ word: s.word.word, translation: s.word.translation, pos: s.word.pos })))
  const favIds = await favoriteWordIds(userId)
  const words = session.map((s) => ({ ...toLearnItem({ word: s.word }, pool), favorited: favIds.has(s.wordId) }))
  return { title, words, dailyTarget: plan.dailyTarget, totalUnlearned: pending.length }
}

/** 今日已学词数（自动打卡源，plan 进度用） */
export async function getTodayDone(userId: string, now: Date = new Date()): Promise<number> {
  const row = await prisma.checkIn.findUnique({
    where: { userId_date: { userId, date: dateStr(now) } },
    select: { doneCount: true },
  })
  return row?.doneCount ?? 0
}

/** 打卡增量（内部函数：学习/复习动作成功后调用） */
export async function bumpCheckIn(
  userId: string,
  delta: { done?: number; knocked?: number },
  now: Date = new Date(),
): Promise<void> {
  const key = dateStr(now)
  await prisma.checkIn.upsert({
    where: { userId_date: { userId, date: key } },
    create: {
      userId,
      date: key,
      doneCount: Math.max(0, delta.done ?? 0),
      knockedCount: Math.max(0, delta.knocked ?? 0),
      isMakeup: false,
    },
    update: {
      doneCount: { increment: Math.max(0, delta.done ?? 0) },
      knockedCount: { increment: Math.max(0, delta.knocked ?? 0) },
    },
  })
}

// ---------- S8 个人资料库（按学期看每份课课练） ----------

export interface ArchiveRow {
  assignmentId: string
  title: string
  className: string
  dueDate: Date | null
  createdAt: Date
  status: string
  totalWords: number
  learnedWords: number
  knockedWords: number
  attempts: number
  correct: number
  accuracy: number // 0-1
}

export async function getStudentArchive(userId: string): Promise<ArchiveRow[]> {
  const assignments = await prisma.assignment.findMany({
    where: { class: { members: { some: { studentId: userId } } } },
    include: { class: { select: { name: true } }, _count: { select: { words: true } } },
    orderBy: { createdAt: 'desc' },
  })
  if (assignments.length === 0) return []
  const ids = assignments.map((a) => a.id)

  const [states, logs] = await Promise.all([
    prisma.wordState.findMany({
      where: { userId, assignmentId: { in: ids } },
      select: { assignmentId: true, wordId: true, status: true },
    }),
    prisma.reviewLog.findMany({
      where: { userId, assignmentId: { in: ids } },
      select: { assignmentId: true, correct: true },
    }),
  ])

  const learnedBy = new Map<string, Set<string>>()
  const knockedBy = new Map<string, Set<string>>()
  for (const s of states) {
    if (!learnedBy.has(s.assignmentId)) learnedBy.set(s.assignmentId, new Set())
    learnedBy.get(s.assignmentId)!.add(s.wordId)
    if (s.status === 'KNOCKED') {
      if (!knockedBy.has(s.assignmentId)) knockedBy.set(s.assignmentId, new Set())
      knockedBy.get(s.assignmentId)!.add(s.wordId)
    }
  }
  const attemptBy = new Map<string, { total: number; correct: number }>()
  for (const l of logs) {
    if (!l.assignmentId) continue // ReviewLog.assignmentId 可空
    const cur = attemptBy.get(l.assignmentId) ?? { total: 0, correct: 0 }
    cur.total++
    if (l.correct) cur.correct++
    attemptBy.set(l.assignmentId, cur)
  }

  return assignments.map((a) => {
    const learned = learnedBy.get(a.id)?.size ?? 0
    const knocked = knockedBy.get(a.id)?.size ?? 0
    const att = attemptBy.get(a.id)
    return {
      assignmentId: a.id,
      title: a.title,
      className: a.class.name,
      dueDate: a.dueDate,
      createdAt: a.createdAt,
      status: a.status,
      totalWords: a._count.words,
      learnedWords: learned,
      knockedWords: knocked,
      attempts: att?.total ?? 0,
      correct: att?.correct ?? 0,
      accuracy: att && att.total > 0 ? att.correct / att.total : 0,
    }
  })
}

// ---------- 生词本（手动收藏） ----------

export interface WordbookRow {
  wordId: string
  word: string
  translation: string
  status: string | null
  wrongCount: number
  fsrsDue: Date | null
  isKnocked: boolean
}

export async function getWordbook(userId: string): Promise<WordbookRow[]> {
  const items = await prisma.wordbookItem.findMany({
    where: { userId },
    include: { word: { select: { word: true, translation: true } } },
    orderBy: { createdAt: 'desc' },
  })
  const states = await prisma.wordState.findMany({
    where: { userId, wordId: { in: items.map((i) => i.wordId) } },
    select: { wordId: true, status: true, wrongCount: true, fsrsDue: true },
  })
  const byWord = new Map<string, { statuses: string[]; wrongCount: number; fsrsDue: Date | null }>()
  for (const s of states) {
    const cur = byWord.get(s.wordId) ?? { statuses: [], wrongCount: 0, fsrsDue: null }
    cur.statuses.push(s.status)
    cur.wrongCount += s.wrongCount
    if (!cur.fsrsDue || s.fsrsDue < cur.fsrsDue) cur.fsrsDue = s.fsrsDue
    byWord.set(s.wordId, cur)
  }
  return items.map((i) => {
    const st = byWord.get(i.wordId)
    const best = st ? bestStatus(st.statuses) : null
    return {
      wordId: i.wordId,
      word: i.word.word,
      translation: i.word.translation,
      status: best,
      wrongCount: st?.wrongCount ?? 0,
      fsrsDue: st?.fsrsDue ?? null,
      isKnocked: best === 'KNOCKED',
    }
  })
}

// ---------- 生词本背诵计划表 ----------

export interface WordbookPlan {
  total: number
  knocked: number
  dueToday: number
  dueSoon: number
  later: number
}

/** 生词本背诵计划：按到期时间分桶统计（今天/3天内/更久/已斩） */
export async function getWordbookPlan(userId: string, now: Date = new Date()): Promise<WordbookPlan> {
  const rows = await getWordbook(userId)
  const endOfToday = new Date(now)
  endOfToday.setHours(23, 59, 59, 999)
  let knocked = 0
  let dueToday = 0
  let dueSoon = 0
  let later = 0
  for (const r of rows) {
    if (r.isKnocked) {
      knocked++
      continue
    }
    if (!r.fsrsDue) {
      later++
      continue
    }
    const days = Math.ceil((r.fsrsDue.getTime() - endOfToday.getTime()) / 86400000)
    if (days <= 0) dueToday++
    else if (days <= 3) dueSoon++
    else later++
  }
  return { total: rows.length, knocked, dueToday, dueSoon, later }
}

// ---------- 复习计划（遗忘曲线可视化） ----------

export interface ReviewPlanRow {
  wordId: string
  word: string
  translation: string
  status: string
  fsrsDue: Date
}

export interface ReviewPlan {
  today: ReviewPlanRow[]
  tomorrow: ReviewPlanRow[]
  within3: ReviewPlanRow[]
  thisWeek: ReviewPlanRow[]
  later: ReviewPlanRow[]
}

/** 按 FSRS 到期时间分桶：今天/明天/3天内/本周/更久 */
export async function getReviewPlan(userId: string, now: Date = new Date()): Promise<ReviewPlan> {
  const states = await prisma.wordState.findMany({
    where: { userId, status: { in: ['LEARNING', 'REVIEWING'] } },
    include: { word: { select: { word: true, translation: true } } },
    orderBy: { fsrsDue: 'asc' },
  })
  const buckets: ReviewPlan = { today: [], tomorrow: [], within3: [], thisWeek: [], later: [] }
  const endOfToday = new Date(now)
  endOfToday.setHours(23, 59, 59, 999)
  for (const s of states) {
    const row: ReviewPlanRow = {
      wordId: s.wordId,
      word: s.word.word,
      translation: s.word.translation,
      status: s.status,
      fsrsDue: s.fsrsDue,
    }
    const days = Math.ceil((s.fsrsDue.getTime() - endOfToday.getTime()) / 86400000)
    if (days <= 0) buckets.today.push(row)
    else if (days <= 1) buckets.tomorrow.push(row)
    else if (days <= 3) buckets.within3.push(row)
    else if (days <= 7) buckets.thisWeek.push(row)
    else buckets.later.push(row)
  }
  return buckets
}

/** 取若干词的最近 N 次作答（熟练度详情弹层用），按 reviewedAt 倒序 */
export async function getRecentAttempts(
  userId: string,
  wordIds: string[],
  limit = 3,
): Promise<Map<string, { correct: boolean; questionType: string; reviewedAt: string }[]>> {
  if (wordIds.length === 0) return new Map()
  const logs = await prisma.reviewLog.findMany({
    where: { userId, wordId: { in: wordIds } },
    orderBy: { reviewedAt: 'desc' },
    select: { wordId: true, correct: true, questionType: true, reviewedAt: true },
    take: Math.min(300, wordIds.length * limit * 3),
  })
  const map = new Map<string, { correct: boolean; questionType: string; reviewedAt: string }[]>()
  for (const l of logs) {
    const arr = map.get(l.wordId) ?? []
    if (arr.length < limit) arr.push({ correct: l.correct, questionType: l.questionType, reviewedAt: l.reviewedAt.toISOString() })
    map.set(l.wordId, arr)
  }
  return map
}

export { startOfDay }
