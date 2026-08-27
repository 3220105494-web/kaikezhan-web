/**
 * 领域联合类型（SQLite 不支持 enum，数据库层用 String，应用层收敛类型）
 * 状态机设计见项目根 docs/05-architecture.md §4
 */

export type Role = 'TEACHER' | 'STUDENT'

/** 单词状态机：NEW 新学 → LEARNING 过(暂记) → REVIEWING 复习中 → KNOCKED 已斩 */
export type WordStatus = 'NEW' | 'LEARNING' | 'REVIEWING' | 'KNOCKED'

export type WordListType = 'KAOGANG' | 'TEXTBOOK'

export type AssignmentStatus = 'ACTIVE' | 'CLOSED'

/** WORDLIST = 整单元/整库发布；CUSTOM = 自由选词 */
export type SourceType = 'WORDLIST' | 'CUSTOM'

export type PlanStatus = 'ACTIVE' | 'COMPLETED' | 'PAUSED'

/** 题型：释义四选一 / 拼写 / 听音辨义 / 看图选词 */
export type QuestionType = 'DEFINITION' | 'SPELL' | 'SOUND' | 'IMAGE'

/** 会话载荷（最小化，不存 PII） */
export interface SessionPayload {
  userId: string
  role: Role
  /** 过期时间（秒） */
  expiresAt: number
}
