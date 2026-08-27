/**
 * 单词状态机纯逻辑（无 DB/框架依赖，可单测）。
 * 状态图见 docs/05-architecture.md §4 与 HANDOFF §6（Phase 3 已拍板）：
 *   NEW → LEARNING(过/暂记) → REVIEWING(复习中) → KNOCKED(已斩)
 * - 连续 3 轮复习全对自动斩（"一轮"=该词一次复习会话答对）
 * - 答错回退 LEARNING、streak 清零
 * - 新学过关 / "我认识"跳过 → LEARNING，不直接斩
 */
import type { WordStatus } from '@/types/domain'

/** 自动斩所需连续复习全对轮数 */
export const KNOCK_STREAK = 3

/** 状态机输入：WordState 的业务字段子集 */
export interface WordStateLike {
  status: WordStatus
  correctStreak: number
  wrongCount: number
}

export interface TransitionResult {
  status: WordStatus
  correctStreak: number
  wrongCount: number
  /** 本次是否触发自动斩 */
  knockedNow: boolean
}

/**
 * 复习作答：
 * - 答对：streak+1，LEARNING → REVIEWING；满 KNOCK_STREAK 轮自动斩
 * - 答错：回退 LEARNING（已斩词抽测答错则回 REVIEWING）、streak 清零、wrongCount+1
 */
export function reviewWord(state: WordStateLike, correct: boolean): TransitionResult {
  if (!correct) {
    const status = state.status === 'KNOCKED' ? 'REVIEWING' : 'LEARNING'
    return { status, correctStreak: 0, wrongCount: state.wrongCount + 1, knockedNow: false }
  }
  const correctStreak = state.correctStreak + 1
  const knockedNow = correctStreak >= KNOCK_STREAK
  return {
    status: knockedNow ? 'KNOCKED' : 'REVIEWING',
    correctStreak,
    wrongCount: state.wrongCount,
    knockedNow,
  }
}
