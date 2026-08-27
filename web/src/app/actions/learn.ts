'use server'

/**
 * 学习流 Server Actions（HANDOFF §6 Phase 3 核心）：
 * - logAttempt        每道子题作答流水（答对/答错都记，供错题统计）
 * - completeLearnWord 新学过关/我认识：不评分，统一 Good + 明日到期（fsrs.scoreNewCard + startOfTomorrow）
 * - submitReview      复习作答：四档评分 → 状态机推进（自动斩判定）
 * - knockWord/restoreWord 手动斩/恢复（updateMany 作用于该词全部 WordState 行）
 */
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/auth'
import { cardToFields, gradeFromAnswer, scoreNewCard, scoreReview, startOfTomorrow, type FsrsFields } from '@/lib/fsrs'
import { reviewWord } from '@/server/word-state'
import { bumpCheckIn } from '@/server/student'
import type { WordStatus } from '@/types/domain'

/** 取状态机输入（DB status 是 String，收敛为 WordStatus 联合类型） */
function stateLike(state: { status: string; correctStreak: number; wrongCount: number }) {
  return { status: state.status as WordStatus, correctStreak: state.correctStreak, wrongCount: state.wrongCount }
}

const AttemptSchema = z.object({
  wordId: z.string().min(1),
  assignmentId: z.string().default(''),
  questionType: z.enum(['DEFINITION', 'SPELL', 'SOUND', 'IMAGE']),
  correct: z.boolean(),
  durationMs: z.number().int().min(0),
})

const ReviewSchema = z.object({
  wordId: z.string().min(1),
  assignmentId: z.string().default(''),
  correct: z.boolean(),
  durationMs: z.number().int().min(0),
})

const WordRefSchema = z.object({
  wordId: z.string().min(1),
  assignmentId: z.string().default(''),
})

function pickFsrsFields(state: {
  fsrsState: number
  fsrsStability: number
  fsrsDifficulty: number
  fsrsDue: Date
  fsrsReps: number
  fsrsLapses: number
  fsrsScheduledDays: number
  fsrsElapsedDays: number
  fsrsLastReview: Date | null
}): FsrsFields {
  return { ...state }
}

/**
 * 学习/复习动作不调用 revalidatePath（Next 16 实测）：Server Action 里调用它会触发
 * 当前路由的 props 刷新——refresh 返回的"剩余队列"与 LearnFlow/ReviewFlow 的本地
 * index 错位（隔一词取一词、最终越界渲染 null），完成页也会被父组件空状态替换。
 * 这些页面均为动态渲染（读 cookies），下次导航本就会重新取数，revalidate 是冗余的。
 * 手动斩/恢复所在 /words 行需即时刷新，故仅这两个动作 revalidate /words。
 */

/**
 * 课课练归属校验：仅当传入非空 assignmentId 时校验（""=自主学习域）。
 * 防越权/防关闭后作答：与 /learn 页面的 ACTIVE+班级成员检查一致。
 */
async function ensureActiveMembership(assignmentId: string, userId: string): Promise<boolean> {
  if (assignmentId === '') return true
  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, status: 'ACTIVE', class: { members: { some: { studentId: userId } } } },
    select: { id: true },
  })
  return Boolean(assignment)
}

/** 记录一道子题作答（不推进状态机，不评分） */
export async function logAttempt(input: {
  wordId: string
  assignmentId?: string
  questionType: 'DEFINITION' | 'SPELL' | 'SOUND' | 'IMAGE'
  correct: boolean
  durationMs: number
}): Promise<{ ok: boolean }> {
  const user = await requireUser()
  const parsed = AttemptSchema.safeParse(input)
  if (!parsed.success) return { ok: false }
  const { wordId, assignmentId, questionType, correct, durationMs } = parsed.data

  if (!(await ensureActiveMembership(assignmentId, user.id))) return { ok: false }

  await prisma.reviewLog.create({
    data: {
      userId: user.id,
      wordId,
      assignmentId: assignmentId || null,
      questionType,
      correct,
      durationMs,
    },
  })
  return { ok: true }
}

/**
 * 新学过关（含"我认识"跳过）：NEW → LEARNING。
 * 不按答错记录评分（Phase 3 已拍板），空卡统一 Good，到期强制明日 0 点。
 */
export async function completeLearnWord(input: {
  wordId: string
  assignmentId?: string
  skipped?: boolean
}): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser()
  const parsed = WordRefSchema.safeParse(input)
  if (!parsed.success) return { ok: false }
  const { wordId, assignmentId } = parsed.data
  const now = new Date()

  if (!(await ensureActiveMembership(assignmentId, user.id))) {
    return { ok: false, error: '课课练已关闭或无权访问' }
  }

  const scored = scoreNewCard(now)
  const fields = cardToFields(scored.card)
  fields.fsrsDue = startOfTomorrow(now)

  await prisma.wordState.upsert({
    where: { userId_wordId_assignmentId: { userId: user.id, wordId, assignmentId } },
    create: {
      userId: user.id,
      wordId,
      assignmentId,
      status: 'LEARNING',
      correctStreak: 0,
      wrongCount: 0,
      lastReviewedAt: now,
      nextReviewAt: fields.fsrsDue,
      ...fields,
    },
    // 已存在则不覆盖（幂等；正常流程中学习队列不会包含已有状态的词）
    update: {},
  })
  await bumpCheckIn(user.id, { done: 1 })
  return { ok: true }
}

export async function submitReview(input: {
  wordId: string
  assignmentId?: string
  correct: boolean
  durationMs: number
}): Promise<{ ok: boolean; knockedNow?: boolean; error?: string }> {
  const user = await requireUser()
  const parsed = ReviewSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: '参数错误' }
  const { wordId, assignmentId, correct, durationMs } = parsed.data
  const now = new Date()

  // 归属校验：与 logAttempt/completeLearnWord 对齐，防止关闭后作答/越权复习
  if (!(await ensureActiveMembership(assignmentId, user.id))) {
    return { ok: false, error: '课课练已关闭或无权访问' }
  }

  const state = await prisma.wordState.findUnique({
    where: { userId_wordId_assignmentId: { userId: user.id, wordId, assignmentId } },
  })
  if (!state || state.status === 'NEW' || state.status === 'KNOCKED') {
    return { ok: false, error: '该词不在可复习状态' }
  }

  const grade = gradeFromAnswer(correct, durationMs)
  const scored = scoreReview(pickFsrsFields(state), grade, now)
  const transition = reviewWord(stateLike(state), correct)

  await prisma.$transaction([
    prisma.reviewLog.create({
      data: {
        userId: user.id,
        wordId,
        assignmentId: assignmentId || null,
        questionType: 'DEFINITION',
        correct,
        durationMs,
      },
    }),
    prisma.wordState.update({
      where: { id: state.id },
      data: {
        ...cardToFields(scored.card),
        status: transition.status,
        correctStreak: transition.correctStreak,
        wrongCount: transition.wrongCount,
        lastReviewedAt: now,
        nextReviewAt: scored.card.due,
      },
    }),
  ])
  await bumpCheckIn(user.id, { done: 1, knocked: transition.knockedNow ? 1 : 0 })
  return { ok: true, knockedNow: transition.knockedNow }
}

/** 学习流内"我认识，直接斩"：斩掉该词并计打卡（done+1 / knocked+1） */
export async function learnKnock(input: { wordId: string; assignmentId?: string }): Promise<{ ok: boolean }> {
  const user = await requireUser()
  const parsed = WordRefSchema.safeParse(input)
  if (!parsed.success) return { ok: false }
  const { wordId, assignmentId } = parsed.data
  if (!(await ensureActiveMembership(assignmentId, user.id))) return { ok: false }

  await prisma.wordState.upsert({
    where: { userId_wordId_assignmentId: { userId: user.id, wordId, assignmentId } },
    create: {
      userId: user.id,
      wordId,
      assignmentId,
      status: 'KNOCKED',
      correctStreak: 0,
      wrongCount: 0,
      lastReviewedAt: new Date(),
      nextReviewAt: new Date(),
    },
    update: { status: 'KNOCKED' },
  })
  await bumpCheckIn(user.id, { done: 1, knocked: 1 })
  return { ok: true }
}

/** 手动斩：作用于该词的全部 WordState 行（无任何行则创建自主学习行 KNOCKED） */
export async function knockWord(input: { wordId: string; assignmentId?: string }): Promise<{ ok: boolean }> {
  const user = await requireUser()
  const parsed = WordRefSchema.safeParse(input)
  if (!parsed.success) return { ok: false }
  const { wordId, assignmentId } = parsed.data

  const affected = await prisma.wordState.updateMany({
    where: { userId: user.id, wordId },
    data: { status: 'KNOCKED' },
  })
  if (affected.count === 0) {
    await prisma.wordState.create({
      data: {
        userId: user.id,
        wordId,
        assignmentId,
        status: 'KNOCKED',
        correctStreak: 0,
        wrongCount: 0,
        lastReviewedAt: new Date(),
        nextReviewAt: new Date(),
      },
    })
  }
  revalidatePath('/words')
  return { ok: true }
}

/** 手动恢复：该词全部已斩行回复习循环（streak 清零、立即到期） */
export async function restoreWord(input: { wordId: string; assignmentId?: string }): Promise<{ ok: boolean }> {
  const user = await requireUser()
  const parsed = WordRefSchema.safeParse(input)
  if (!parsed.success) return { ok: false }
  const { wordId } = parsed.data

  await prisma.wordState.updateMany({
    where: { userId: user.id, wordId, status: 'KNOCKED' },
    data: { status: 'REVIEWING', correctStreak: 0, fsrsDue: new Date() },
  })
  revalidatePath('/words')
  return { ok: true }
}
