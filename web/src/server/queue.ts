/**
 * 今日任务队列查询：课课练新词（学习流）+ FSRS 到期复习词（复习流）。
 * 到期判定按自然日（fsrs.isDue）；干扰项按 wordId 哈希做确定性选取（避免渲染抖动）。
 * 配比上限（复习≈新词×1.5）留 Phase 3 演示期之后，先全量到期词。
 */
import { prisma } from '@/lib/prisma'
import { endOfToday } from '@/lib/fsrs'

export interface WordOption {
  label: string
  correct: boolean
}

export interface LearnWordItem {
  wordId: string
  word: string
  phoneticUs: string | null
  phoneticUk: string | null
  translation: string
  pos: string | null
  exampleEn: string | null
  exampleCn: string | null
  enDefinition: string | null
  isPhrase: boolean
  /** 是否已在生词本（学习流收藏按钮初始态） */
  favorited: boolean
  options: WordOption[]
}

export interface ReviewWordItem extends LearnWordItem {
  assignmentId: string
  status: 'LEARNING' | 'REVIEWING'
}

interface DistractorPoolItem {
  word: string
  translation: string
  pos: string | null
}

// ---------- 确定性伪随机（词条固定 → 选项固定） ----------

function hashSeed(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 释义四选一选项：正确项 + 3 个干扰项（优先同词性，确定性选取）。
 * 干扰不足时降级为跨词性选取；仍不足则只给正确项（前端显示"显示答案"）。
 */
export function buildOptions(
  wordId: string,
  translation: string,
  pos: string | null,
  pool: DistractorPoolItem[],
): WordOption[] {
  const rng = mulberry32(hashSeed(wordId))
  const candidates = pool.filter(
    (p) => p.translation && p.translation !== translation && p.translation.length <= 24,
  )
  const samePos = candidates.filter((p) => pos && p.pos === pos)
  const source = samePos.length >= 3 ? samePos : candidates
  // 洗牌后取 3
  const shuffled = [...source].sort(() => rng() - 0.5)
  const options: WordOption[] = [{ label: translation, correct: true }]
  for (const d of shuffled.slice(0, 3)) {
    options.push({ label: d.translation, correct: false })
  }
  return options.sort(() => rng() - 0.5)
}

export function poolOf(items: { word: string; translation: string; pos: string | null }[]): DistractorPoolItem[] {
  return items.map((w) => ({ word: w.word, translation: w.translation, pos: w.pos }))
}

/** 该用户已收藏的生词 wordId 集合（学习/自学队列标 favorited 用） */
export async function favoriteWordIds(userId: string): Promise<Set<string>> {
  const rows = await prisma.wordbookItem.findMany({ where: { userId }, select: { wordId: true } })
  return new Set(rows.map((r) => r.wordId))
}

export function toLearnItem(w: {
  word: { id: string; word: string; phoneticUs: string | null; phoneticUk: string | null; translation: string; pos: string | null; exampleEn: string | null; exampleCn: string | null; enDefinition: string | null; isPhrase: boolean }
}, pool: DistractorPoolItem[]): LearnWordItem {
  return {
    wordId: w.word.id,
    word: w.word.word,
    phoneticUs: w.word.phoneticUs,
    phoneticUk: w.word.phoneticUk,
    translation: w.word.translation,
    pos: w.word.pos,
    exampleEn: w.word.exampleEn,
    exampleCn: w.word.exampleCn,
    enDefinition: w.word.enDefinition,
    isPhrase: w.word.isPhrase,
    favorited: false,
    options: buildOptions(w.word.id, w.word.translation, w.word.pos, pool),
  }
}

// ---------- 学习流队列 ----------

/** 课课练待学新词：无 WordState 记录（未学过）的词，按发布顺序 */
export async function getLearnQueue(userId: string, assignmentId: string): Promise<LearnWordItem[]> {
  // 归属校验（防御纵深）：仅返回该学生所在班级的 ACTIVE 课课练；页面层另有相同校验。
  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, status: 'ACTIVE', class: { members: { some: { studentId: userId } } } },
    include: {
      words: { include: { word: true }, orderBy: { orderIndex: 'asc' } },
    },
  })
  if (!assignment) return []

  const learned = await prisma.wordState.findMany({
    where: { userId, assignmentId },
    select: { wordId: true },
  })
  const learnedIds = new Set(learned.map((s) => s.wordId))
  const pending = assignment.words.filter((w) => !learnedIds.has(w.wordId))
  if (pending.length === 0) return []

  const pool = poolOf(assignment.words.map((w) => w.word))
  const favIds = await favoriteWordIds(userId)
  return pending.map((w) => ({ ...toLearnItem(w, pool), favorited: favIds.has(w.wordId) }))
}

// ---------- 复习流队列 ----------

/** 复习:新词配比（复习 ≈ 新词 × 1.5，每日总量固定防堆积） */
const REVIEW_TO_NEW_RATIO = 1.5
/** 错题强化间隔：答错≥3 且未斩的词，距上次复习满 2 小时再次出现 */
const REINFORCE_INTERVAL_MS = 2 * 60 * 60 * 1000

/**
 * 今日复习队列：
 * - 正常到期词（FSRS due ≤ 今日结束）
 * - 错题强化词（累计答错≥3、仍处"答错后"streak=0、距上次复习≥2 小时）→ 当天反复强化
 * - 每日总量固定：上限 = 每日目标 × 1.5（无计划默认 20 词）
 */
export async function getDueReviews(userId: string, now: Date = new Date()): Promise<ReviewWordItem[]> {
  const plan = await prisma.studentPlan.findFirst({
    where: { userId, status: 'ACTIVE' },
    orderBy: { createdAt: 'desc' },
    select: { dailyTarget: true },
  })
  const dailyTarget = plan?.dailyTarget ?? 20
  const reviewCap = Math.max(5, Math.round(dailyTarget * REVIEW_TO_NEW_RATIO))
  const reinforceBefore = new Date(now.getTime() - REINFORCE_INTERVAL_MS)

  const states = await prisma.wordState.findMany({
    where: {
      userId,
      status: { in: ['LEARNING', 'REVIEWING'] },
      OR: [
        { fsrsDue: { lte: endOfToday(now) } },
        { wrongCount: { gte: 3 }, correctStreak: 0, lastReviewedAt: { lt: reinforceBefore } },
      ],
    },
    include: { word: true },
    // 到期在前、强化在后；id 升序做并列 tiebreak（SQLite 对相同 fsrsDue 的返回顺序不稳定）
    orderBy: [{ fsrsDue: 'asc' }, { id: 'asc' }],
  })
  const capped = states.slice(0, reviewCap)
  if (capped.length === 0) return []

  // 干扰池：考纲词释义（本地 SQLite 单查询足够快）
  const kaogang = await prisma.word.findMany({
    where: { inKaogang: true },
    select: { word: true, translation: true, pos: true },
  })
  const favIds = await favoriteWordIds(userId)
  return capped.map((s) => ({
    ...toLearnItem({ word: s.word }, poolOf(kaogang)),
    assignmentId: s.assignmentId,
    status: s.status as 'LEARNING' | 'REVIEWING',
    favorited: favIds.has(s.wordId),
  }))
}

/** 生词本到期复习词：已收藏且 LEARNING/REVIEWING 且到期的词（生词本内复习用） */
export async function getWordbookDueReviews(userId: string, now: Date = new Date()): Promise<ReviewWordItem[]> {
  const favIds = await favoriteWordIds(userId)
  if (favIds.size === 0) return []
  const states = await prisma.wordState.findMany({
    where: {
      userId,
      status: { in: ['LEARNING', 'REVIEWING'] },
      fsrsDue: { lte: endOfToday(now) },
      wordId: { in: [...favIds] },
    },
    include: { word: true },
    orderBy: [{ fsrsDue: 'asc' }, { id: 'asc' }],
  })
  if (states.length === 0) return []
  const kaogang = await prisma.word.findMany({
    where: { inKaogang: true },
    select: { word: true, translation: true, pos: true },
  })
  return states.map((s) => ({
    ...toLearnItem({ word: s.word }, poolOf(kaogang)),
    assignmentId: s.assignmentId,
    status: s.status as 'LEARNING' | 'REVIEWING',
    favorited: true,
  }))
}

// ---------- 今日总览（dashboard） ----------

export interface AssignmentSummary {
  id: string
  title: string
  dueDate: Date | null
  totalWords: number
  learnedWords: number
}

export interface TodaySummary {
  dueReview: number
  knocked: number
  assignments: AssignmentSummary[]
}

export async function getTodaySummary(userId: string, now: Date = new Date()): Promise<TodaySummary> {
  const [dueReview, knocked, assignments, states] = await Promise.all([
    prisma.wordState.count({
      where: {
        userId,
        status: { in: ['LEARNING', 'REVIEWING'] },
        fsrsDue: { lte: endOfToday(now) },
      },
    }),
    prisma.wordState.count({ where: { userId, status: 'KNOCKED' } }),
    prisma.assignment.findMany({
      where: { status: 'ACTIVE', class: { members: { some: { studentId: userId } } } },
      include: { _count: { select: { words: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.wordState.findMany({
      where: { userId, assignmentId: { not: '' } },
      select: { assignmentId: true },
    }),
  ])
  const learnedByAssignment = new Map<string, number>()
  for (const s of states) {
    learnedByAssignment.set(s.assignmentId, (learnedByAssignment.get(s.assignmentId) ?? 0) + 1)
  }
  return {
    dueReview,
    knocked,
    assignments: assignments.map((a) => ({
      id: a.id,
      title: a.title,
      dueDate: a.dueDate,
      totalWords: a._count.words,
      learnedWords: learnedByAssignment.get(a.id) ?? 0,
    })),
  }
}
