/**
 * ts-fsrs（v5.4.1）封装：卡片序列化 ↔ WordState.fsrs* 列、四档作答、自然日到期判定。
 * 学习/复习步长配 "1d"：贴合学生"每日一次"的节奏；关闭 fuzz 保证结果可复现。
 * 业务规则见 HANDOFF §6（Phase 3 已拍板）：
 * - 新学轮不评分，完成统一按 Good → 到期时间强制为明日 0 点（次日复习）
 * - 复习流四档：Again(答错)/Hard(慢答对)/Good(答对)/Easy(快答对)
 */
import {
  createEmptyCard,
  date_diff,
  fsrs,
  Rating,
  State,
  type Card,
  type CardInput,
  type Grade,
  type RecordLogItem,
} from 'ts-fsrs'

/** 全局调度器单例 */
export const scheduler = fsrs({
  learning_steps: ['1d'],
  relearning_steps: ['1d'],
  enable_fuzz: false,
})

/** 四档业务语义 */
export type ReviewGrade = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY'

// ts-fsrs 的 Rating 是环境枚举，成员类型为 Rating 本身，使用处需 as Grade 收窄
const GRADE_TO_RATING: Record<ReviewGrade, Rating> = {
  AGAIN: Rating.Again,
  HARD: Rating.Hard,
  GOOD: Rating.Good,
  EASY: Rating.Easy,
}

/** WordState 上的 FSRS 序列化列（对应 schema.prisma WordState） */
export interface FsrsFields {
  fsrsState: number
  fsrsStability: number
  fsrsDifficulty: number
  fsrsDue: Date
  fsrsReps: number
  fsrsLapses: number
  fsrsScheduledDays: number
  fsrsElapsedDays: number
  fsrsLastReview: Date | null
}

/** 新卡 → WordState 字段 */
export function emptyCardFields(now: Date = new Date()): FsrsFields {
  return cardToFields(createEmptyCard(now))
}

/** 调度后的卡片 → WordState 字段 */
export function cardToFields(card: Card): FsrsFields {
  return {
    fsrsState: card.state,
    fsrsStability: card.stability,
    fsrsDifficulty: card.difficulty,
    fsrsDue: card.due,
    fsrsReps: card.reps,
    fsrsLapses: card.lapses,
    fsrsScheduledDays: card.scheduled_days,
    fsrsElapsedDays: card.elapsed_days,
    fsrsLastReview: card.last_review ?? null,
  }
}

/** WordState 字段 → FSRS 卡（elapsed_days 按距上次复习的自然日刷新） */
export function fieldsToCard(f: FsrsFields, now: Date = new Date()): CardInput {
  return {
    due: f.fsrsDue,
    stability: f.fsrsStability,
    difficulty: f.fsrsDifficulty,
    elapsed_days: f.fsrsLastReview
      ? Math.max(0, date_diff(now, f.fsrsLastReview, 'days'))
      : f.fsrsElapsedDays,
    scheduled_days: f.fsrsScheduledDays,
    learning_steps: 0, // 步长配置为 ['1d'] 单步，索引恒为 0（schema 未持久化此列）
    reps: f.fsrsReps,
    lapses: f.fsrsLapses,
    state: f.fsrsState as State,
    last_review: f.fsrsLastReview,
  }
}

/** 复习作答 → 四档：答错 Again；答对按用时 ≤3s Easy / 3~8s Good / ≥8s Hard */
export function gradeFromAnswer(correct: boolean, durationMs: number): ReviewGrade {
  if (!correct) return 'AGAIN'
  if (durationMs <= 3000) return 'EASY'
  if (durationMs >= 8000) return 'HARD'
  return 'GOOD'
}

/** 空卡按 Good 打分（新学完成统一处理），返回调度结果 */
export function scoreNewCard(now: Date = new Date()): RecordLogItem {
  return scheduler.next(createEmptyCard(now), now, Rating.Good as Grade)
}

/** 已有卡片按四档打分，返回调度结果 */
export function scoreReview(f: FsrsFields, grade: ReviewGrade, now: Date = new Date()): RecordLogItem {
  return scheduler.next(fieldsToCard(f, now), now, GRADE_TO_RATING[grade] as Grade)
}

/** 今日结束时刻（自然日收口：due 落在今天内的今天都可复习） */
export function endOfToday(now: Date = new Date()): Date {
  const d = new Date(now)
  d.setHours(23, 59, 59, 999)
  return d
}

/** 明日 0 点（新学词的到期时间，保证"次日复习"） */
export function startOfTomorrow(now: Date = new Date()): Date {
  const d = new Date(now)
  d.setDate(d.getDate() + 1)
  d.setHours(0, 0, 0, 0)
  return d
}

/** 到期判定：due ≤ 今天结束 */
export function isDue(fsrsDue: Date, now: Date = new Date()): boolean {
  return fsrsDue.getTime() <= endOfToday(now).getTime()
}
