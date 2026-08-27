'use server'

/**
 * 教师端 Server Actions（Phase 4，需求 T1-T6）：
 * - createClass / batchCreateStudents / removeStudent   班级管理
 * - publishAssignment / closeAssignment / reopenAssignment / extendDueDate  课课练生命周期
 * - queryWordlist  选词面板分页取词（客户端组件调用的数据 action）
 * 权限：全部经 requireRole('TEACHER') 或 requireOwnClass 校验班级归属。
 */
import { randomInt } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getCurrentUser, requireOwnClass, requireRole } from '@/lib/auth'

export interface TeacherResult {
  ok: boolean
  error?: string
  message?: string
}

// ---------- 邀请码 ----------

/** 去掉易混字符的邀请码字符集（8 位空间，6 位码） */
const INVITE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function genInviteCode(): string {
  let code = ''
  for (let i = 0; i < 6; i++) {
    // 邀请码是唯一入班凭证，用 CSPRNG 而非 Math.random
    code += INVITE_CHARS[randomInt(INVITE_CHARS.length)]
  }
  return code
}

/** 邀请码唯一：撞码重试（本地单校场景概率极低，5 次兜底） */
async function uniqueInviteCode(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = genInviteCode()
    const exists = await prisma.class.findUnique({ where: { inviteCode: code } })
    if (!exists) return code
  }
  throw new Error('邀请码生成失败，请重试')
}

// ---------- T1 班级管理 ----------

const ClassSchema = z.object({
  name: z.string().trim().min(2, { message: '班级名至少 2 个字' }).max(30),
})

/** 创建班级：返回邀请码供老师发给学生 */
export async function createClass(input: { name: string }): Promise<TeacherResult & { inviteCode?: string }> {
  const user = await requireRole('TEACHER')
  const parsed = ClassSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? '输入有误' }

  const cls = await prisma.class.create({
    data: { name: parsed.data.name, inviteCode: await uniqueInviteCode(), teacherId: user.id },
  })
  revalidatePath('/teacher/classes')
  revalidatePath('/teacher')
  return { ok: true, inviteCode: cls.inviteCode, message: `班级「${cls.name}」已创建` }
}

const StudentRowSchema = z.object({
  name: z.string().trim().min(2, { message: '姓名至少 2 个字' }),
  email: z.string().trim().email({ message: '邮箱格式不正确' }),
})

const BatchSchema = z.object({
  classId: z.string().min(1),
  password: z.string().min(6, { message: '初始密码至少 6 位' }).max(40),
  students: z.array(StudentRowSchema).min(1, { message: '至少填写一行学生' }).max(100),
})

export interface BatchResult {
  ok: boolean
  error?: string
  message?: string
  created?: number
  skipped?: string[]
}

/** 批量创建学生账号并入班：每行"姓名,邮箱"，跳过已注册邮箱并汇总返回 */
export async function batchCreateStudents(input: {
  classId: string
  password: string
  students: { name: string; email: string }[]
}): Promise<BatchResult> {
  const cls = await requireOwnClass(input.classId)
  const parsed = BatchSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? '输入有误' }
  const { classId, password, students } = parsed.data

  // 按邮箱去重（同一邮箱出现两次只建一次号，避免"新增 2 人"虚报）
  const unique = [...new Map(students.map((s) => [s.email, s])).values()]

  const passwordHash = await bcrypt.hash(password, 10)
  let created = 0
  const skipped: string[] = []

  for (const s of unique) {
    const exists = await prisma.user.findUnique({ where: { email: s.email } })
    if (exists) {
      if (exists.role !== 'STUDENT') {
        skipped.push(s.email)
        continue
      }
      // 已注册学生仅当属于本老师其他班级时自动并入（同老师跨班复号）；
      // 其他老师的/陌生学生一律不拉人，必须走邀请码入班
      const sameTeacher = await prisma.classMember.findFirst({
        where: { studentId: exists.id, class: { teacherId: cls.teacherId } },
      })
      if (!sameTeacher) {
        skipped.push(s.email)
        continue
      }
      await prisma.classMember.upsert({
        where: { classId_studentId: { classId, studentId: exists.id } },
        create: { classId, studentId: exists.id },
        update: {},
      })
      created++
      continue
    }
    const student = await prisma.user.create({
      data: { role: 'STUDENT', name: s.name, email: s.email, passwordHash },
    })
    await prisma.classMember.create({ data: { classId, studentId: student.id } })
    created++
  }

  revalidatePath('/teacher/classes')
  return {
    // 格式合法即视为操作成功（全部跳过也返回明细，由前端如实展示）
    ok: true,
    created,
    skipped,
    message: `新增 ${created} 人${skipped.length ? `，跳过 ${skipped.length} 个邮箱` : ''}`,
  }
}

/** 移出班级（保留学生账号与历史学习数据） */
export async function removeStudent(input: { classId: string; studentId: string }): Promise<TeacherResult> {
  await requireOwnClass(input.classId)
  await prisma.classMember.deleteMany({ where: { classId: input.classId, studentId: input.studentId } })
  revalidatePath('/teacher/classes')
  return { ok: true, message: '已移出班级' }
}

// ---------- T3 发布课课练 ----------

const PublishSchema = z
  .object({
    title: z.string().trim().min(2, { message: '标题至少 2 个字' }).max(40),
    classId: z.string().min(1),
    dueDate: z.string().trim().optional(),
    wordListId: z.string().trim().optional(), // 整词库发布（WORDLIST 模式）
    wordIds: z.array(z.string().min(1)).optional(), // 自由选词（CUSTOM 模式）
  })
  .refine((v) => v.wordListId || (v.wordIds && v.wordIds.length > 0), {
    message: '请选择要发布的单词',
  })

/**
 * 发布课课练：AssignmentWord 固化词集快照（词库后续修改不影响已发布任务）。
 * wordListId 提供 → WORDLIST 整词库快照；否则 → CUSTOM 按 wordIds 快照。
 */
export async function publishAssignment(input: {
  title: string
  classId: string
  dueDate?: string
  wordListId?: string
  wordIds?: string[]
}): Promise<TeacherResult & { assignmentId?: string }> {
  await requireOwnClass(input.classId)
  const parsed = PublishSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? '输入有误' }
  const { title, classId, dueDate, wordListId, wordIds } = parsed.data

  let due: Date | null = null
  if (dueDate) {
    const d = new Date(dueDate)
    if (Number.isNaN(d.getTime())) return { ok: false, error: '截止时间格式不正确' }
    due = d
  }

  // 确定快照词集（保持词库内原始顺序）
  let snapshot: { wordId: string; orderIndex: number }[]
  if (wordListId) {
    const entries = await prisma.wordListWord.findMany({
      where: { wordList: { listId: wordListId } },
      orderBy: { orderIndex: 'asc' },
      select: { wordId: true },
    })
    if (entries.length === 0) return { ok: false, error: '该词库没有单词' }
    snapshot = entries.map((e, i) => ({ wordId: e.wordId, orderIndex: i }))
  } else {
    const count = await prisma.word.count({ where: { id: { in: wordIds! } } })
    if (count !== wordIds!.length) return { ok: false, error: '所选单词中存在无效词条，请重新选择' }
    snapshot = wordIds!.map((wordId, i) => ({ wordId, orderIndex: i }))
  }

  const assignment = await prisma.assignment.create({
    data: {
      title,
      teacherId: (await getCurrentUser())!.id,
      classId,
      dueDate: due,
      sourceType: wordListId ? 'WORDLIST' : 'CUSTOM',
      wordListId: wordListId ?? null,
      words: { create: snapshot },
    },
  })

  revalidatePath('/teacher/assignments')
  revalidatePath('/teacher')
  return { ok: true, assignmentId: assignment.id, message: `课课练「${title}」已发布` }
}

// ---------- T6 课课练管理（关闭/重开/延长截止） ----------

async function requireOwnAssignment(assignmentId: string) {
  const user = await requireRole('TEACHER')
  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, teacherId: user.id },
  })
  if (!assignment) throw new Error('无权操作该课课练')
  return assignment
}

export async function closeAssignment(input: { assignmentId: string }): Promise<TeacherResult> {
  await requireOwnAssignment(input.assignmentId)
  await prisma.assignment.update({ where: { id: input.assignmentId }, data: { status: 'CLOSED' } })
  revalidatePath('/teacher/assignments')
  revalidatePath('/teacher')
  return { ok: true, message: '已关闭' }
}

export async function reopenAssignment(input: { assignmentId: string }): Promise<TeacherResult> {
  await requireOwnAssignment(input.assignmentId)
  await prisma.assignment.update({ where: { id: input.assignmentId }, data: { status: 'ACTIVE' } })
  revalidatePath('/teacher/assignments')
  revalidatePath('/teacher')
  return { ok: true, message: '已重新开放' }
}

export async function extendDueDate(input: {
  assignmentId: string
  dueDate: string
}): Promise<TeacherResult> {
  await requireOwnAssignment(input.assignmentId)
  const d = new Date(input.dueDate)
  if (Number.isNaN(d.getTime())) return { ok: false, error: '截止时间格式不正确' }
  await prisma.assignment.update({ where: { id: input.assignmentId }, data: { dueDate: d } })
  revalidatePath('/teacher/assignments')
  return { ok: true, message: '截止时间已更新' }
}

// ---------- 选词面板取词（数据 action） ----------

const QueryWordlistSchema = z.object({
  listId: z.string().min(1),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
  keyword: z.string().trim().max(40).optional(),
})

export interface QueryWordlistResult {
  ok: boolean
  error?: string
  total?: number
  words?: {
    wordId: string
    word: string
    phoneticUs: string | null
    pos: string | null
    translation: string
    inKaogang: boolean
    isPhrase: boolean
  }[]
}

/** 分页取词库词表（客户端选词面板调用；未登录返回 error 而非 redirect） */
// ---------- 输入单词添加（T3 增强：不在题库给相近词建议） ----------

export interface WordSuggestion {
  wordId: string
  word: string
  translation: string
}

/** 编辑距离（小词库模糊匹配用，Levenshtein DP） */
function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (m === 0) return n
  if (n === 0) return m
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    let prev = dp[0]
    dp[0] = i
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j]
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return dp[n]
}

/**
 * 搜索/输入单词：精确命中直接返回；否则给相近词建议（前缀→包含→编辑距离）。
 * SQLite 的 LIKE（contains/startsWith）对 ASCII 大小写不敏感，无需 mode:'insensitive'。
 */
export async function searchWordsForPublish(input: {
  keyword: string
}): Promise<{ ok: boolean; exact?: WordSuggestion; suggestions: WordSuggestion[] }> {
  const user = await getCurrentUser()
  if (!user || user.role !== 'TEACHER') return { ok: false, suggestions: [] }
  const raw = input.keyword.trim()
  const kw = raw.toLowerCase()
  if (!kw) return { ok: false, suggestions: [] }

  // 精确：覆盖小写与原样两种输入（库中词多为小写）
  const exact = await prisma.word.findFirst({
    where: { word: { in: [kw, raw] } },
    select: { id: true, word: true, translation: true },
  })

  const [prefix, contains, fuzzyPool] = await Promise.all([
    prisma.word.findMany({
      where: { word: { startsWith: kw } },
      select: { id: true, word: true, translation: true },
      orderBy: { word: 'asc' },
      take: 5,
    }),
    prisma.word.findMany({
      where: { word: { contains: kw } },
      select: { id: true, word: true, translation: true },
      orderBy: { word: 'asc' },
      take: 5,
    }),
    prisma.word.findMany({
      where: { word: { startsWith: kw.slice(0, 2) } },
      select: { id: true, word: true, translation: true },
      take: 300,
    }),
  ])

  const seen = new Set<string>()
  const out: WordSuggestion[] = []
  const push = (w: { id: string; word: string; translation: string }) => {
    if (exact && w.id === exact.id) return
    if (seen.has(w.id)) return
    seen.add(w.id)
    out.push({ wordId: w.id, word: w.word, translation: w.translation })
  }
  prefix.forEach(push)
  contains.forEach(push)
  fuzzyPool
    .map((w) => ({ w, d: levenshtein(kw, w.word.toLowerCase()) }))
    .filter((x) => x.d <= Math.max(2, Math.floor(kw.length / 3)))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .forEach((x) => push(x.w))

  return {
    ok: true,
    exact: exact ? { wordId: exact.id, word: exact.word, translation: exact.translation } : undefined,
    suggestions: out.slice(0, 8),
  }
}

/** 顽固词池一键转复习任务：把 7 日错误率>40% 的词发布成新的课课练给全班 */
export async function publishStubbornReview(input: {
  assignmentId: string
}): Promise<TeacherResult & { assignmentId?: string }> {
  const assignment = await requireOwnAssignment(input.assignmentId)
  const { getStubbornWords } = await import('@/server/progress')
  const stubborn = await getStubbornWords(input.assignmentId)
  if (stubborn.length === 0) return { ok: false, error: '没有顽固词' }
  const created = await prisma.assignment.create({
    data: {
      title: assignment.title + '·顽固词复习',
      teacherId: assignment.teacherId,
      classId: assignment.classId,
      sourceType: 'CUSTOM',
      words: { create: stubborn.map((w, i) => ({ wordId: w.wordId, orderIndex: i })) },
    },
  })
  revalidatePath('/teacher/assignments')
  revalidatePath('/teacher/progress')
  return { ok: true, assignmentId: created.id, message: `已创建顽固词复习任务（${stubborn.length} 词）` }
}

export async function queryWordlist(input: {
  listId: string
  page?: number
  pageSize?: number
  keyword?: string
}): Promise<QueryWordlistResult> {
  const user = await getCurrentUser()
  if (!user || user.role !== 'TEACHER') return { ok: false, error: '未登录或无权访问' }
  const parsed = QueryWordlistSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: '参数错误' }
  const { listId, page, pageSize, keyword } = parsed.data

  const list = await prisma.wordList.findUnique({ where: { listId } })
  if (!list) return { ok: false, error: '词库不存在' }

  const where = keyword
    ? {
        wordListId: list.id,
        word: { OR: [{ word: { contains: keyword } }, { translation: { contains: keyword } }] },
      }
    : { wordListId: list.id }
  const [total, entries] = await Promise.all([
    prisma.wordListWord.count({ where }),
    prisma.wordListWord.findMany({
      where,
      include: {
        word: {
          select: { word: true, phoneticUs: true, pos: true, translation: true, inKaogang: true, isPhrase: true },
        },
      },
      orderBy: { orderIndex: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ])
  return {
    ok: true,
    total,
    words: entries.map((e) => ({
      wordId: e.wordId,
      word: e.word.word,
      phoneticUs: e.word.phoneticUs,
      pos: e.word.pos,
      translation: e.word.translation,
      inKaogang: e.word.inKaogang,
      isPhrase: e.word.isPhrase,
    })),
  }
}
