'use server'

/**
 * 学生端 Phase 5 Server Actions：
 * - savePlan       保存学习计划（单活动计划：每日目标滑块 + 可选词库）
 * - makeupCheckIn  补签（近 7 天、当月额度内）
 * - reReviewWrong  错题本"重新复习"：置回 REVIEWING 并立即到期
 */
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/auth'
import { MAKEUP_MONTHLY_LIMIT } from '@/server/student'

const PlanSchema = z.object({
  dailyTarget: z.number().int().min(5).max(50),
  wordListId: z.string().optional().nullable(),
  title: z.string().trim().min(1).max(60),
})

export async function savePlan(input: {
  dailyTarget: number
  wordListId?: string | null
  title?: string
}): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser()
  const title = input.title?.trim() || '我的自学计划'
  const parsed = PlanSchema.safeParse({ ...input, title })
  if (!parsed.success) return { ok: false, error: '每日目标需在 5~50 词之间' }
  const { dailyTarget, wordListId } = parsed.data

  // 单活动计划：找到则更新，否则创建
  const existing = await prisma.studentPlan.findFirst({
    where: { userId: user.id, status: 'ACTIVE' },
    orderBy: { createdAt: 'desc' },
  })
  if (existing) {
    await prisma.studentPlan.update({
      where: { id: existing.id },
      data: { dailyTarget, wordListId: wordListId || null, title },
    })
  } else {
    await prisma.studentPlan.create({
      data: { userId: user.id, title, wordListId: wordListId || null, dailyTarget },
    })
  }
  revalidatePath('/plan')
  revalidatePath('/dashboard')
  return { ok: true }
}

const MakeupSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export async function makeupCheckIn(input: { date: string }): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser()
  const parsed = MakeupSchema.safeParse(input.date)
  if (!parsed.success) return { ok: false, error: '日期格式错误' }

  const date = parsed.data
  const now = new Date()
  const todayStr = dateStr(now)
  const monthPrefix = todayStr.slice(0, 7)

  // 只允许补近 7 天、且早于今天
  const target = new Date(date + 'T00:00:00')
  // 反向校验：拒绝 2026-02-31 这类会被 JS 自动进位为 3 月 3 日的不存在日期
  if (Number.isNaN(target.getTime()) || dateStr(target) !== date) return { ok: false, error: '日期不存在' }
  const diffDays = Math.floor((startOfDay(now).getTime() - target.getTime()) / 86400000)
  if (diffDays < 1 || diffDays > 7) return { ok: false, error: '只能补最近 7 天内错过的日期' }

  const existing = await prisma.checkIn.findUnique({
    where: { userId_date: { userId: user.id, date } },
  })
  if (existing) return { ok: false, error: '该日期已有打卡记录' }

  const makeupUsed = await prisma.checkIn.count({
    where: { userId: user.id, isMakeup: true, date: { startsWith: monthPrefix } },
  })
  if (makeupUsed >= MAKEUP_MONTHLY_LIMIT) {
    return { ok: false, error: `本月补签额度（${MAKEUP_MONTHLY_LIMIT} 次）已用完` }
  }

  await prisma.checkIn.create({
    data: { userId: user.id, date, doneCount: 0, knockedCount: 0, isMakeup: true },
  })
  revalidatePath('/stats')
  return { ok: true }
}

export async function reReviewWrong(input: { wordId: string }): Promise<{ ok: boolean }> {
  const user = await requireUser()
  const parsed = z.string().min(1).safeParse(input.wordId)
  if (!parsed.success) return { ok: false }

  // 该词全部未斩行置回复习：立即到期、streak 清零（重新积累 3 轮全对才能再斩）
  await prisma.wordState.updateMany({
    where: { userId: user.id, wordId: parsed.data, status: { not: 'KNOCKED' } },
    data: { status: 'REVIEWING', correctStreak: 0, fsrsDue: new Date() },
  })
  revalidatePath('/wrong-book')
  revalidatePath('/review')
  return { ok: true }
}

/** 生词本收藏/取消（幂等：有则删、无则加） */
export async function toggleFavorite(input: { wordId: string }): Promise<{ ok: boolean; favorited: boolean }> {
  const user = await requireUser()
  const parsed = z.string().min(1).safeParse(input.wordId)
  if (!parsed.success) return { ok: false, favorited: false }
  const existing = await prisma.wordbookItem.findUnique({
    where: { userId_wordId: { userId: user.id, wordId: parsed.data } },
  })
  if (existing) {
    await prisma.wordbookItem.delete({ where: { id: existing.id } })
    revalidatePath('/wordbook')
    revalidatePath('/words')
    return { ok: true, favorited: false }
  }
  await prisma.wordbookItem.create({ data: { userId: user.id, wordId: parsed.data } })
  revalidatePath('/wordbook')
  revalidatePath('/words')
  return { ok: true, favorited: true }
}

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
