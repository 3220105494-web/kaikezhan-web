/**
 * 教师端完成度查询（Phase 4，需求 T4/T5"背了没有"）。
 * 数据口径：
 * - 完成度 = 已学词 / 总词数（未学 = 该课课练下无 WordState 行的词）
 * - 掌握度 = 已斩词 / 总词数
 * - 学生矩阵按「未学/学习中/复习中/已斩」四态分布，低完成度高亮
 * 全部只读查询，无副作用。
 */
import { prisma } from '@/lib/prisma'

const STATUSES = ['NEW', 'LEARNING', 'REVIEWING', 'KNOCKED'] as const

export type StatusCounts = Record<(typeof STATUSES)[number], number>

// ---------- 工作台 ----------

export interface TeacherDashboardStats {
  classCount: number
  studentCount: number
  activeAssignmentCount: number
  totalKnocked: number
}

export async function getTeacherDashboardStats(userId: string): Promise<TeacherDashboardStats> {
  const [classCount, students, activeAssignmentCount, knockedStates] = await Promise.all([
    prisma.class.count({ where: { teacherId: userId } }),
    prisma.classMember.findMany({
      where: { class: { teacherId: userId } },
      select: { studentId: true },
      distinct: ['studentId'],
    }),
    prisma.assignment.count({ where: { teacherId: userId, status: 'ACTIVE' } }),
    prisma.wordState.findMany({
      where: { status: 'KNOCKED', user: { classMembers: { some: { class: { teacherId: userId } } } } },
      select: { id: true },
    }),
  ])
  return {
    classCount,
    studentCount: students.length,
    activeAssignmentCount,
    totalKnocked: knockedStates.length,
  }
}

// ---------- 班级列表 ----------

export interface TeacherClassRow {
  id: string
  name: string
  inviteCode: string
  studentCount: number
  assignmentCount: number
}

export async function getTeacherClasses(userId: string): Promise<TeacherClassRow[]> {
  const classes = await prisma.class.findMany({
    where: { teacherId: userId },
    include: {
      _count: { select: { members: true, assignments: true } },
    },
    orderBy: { createdAt: 'asc' },
  })
  return classes.map((c) => ({
    id: c.id,
    name: c.name,
    inviteCode: c.inviteCode,
    studentCount: c._count.members,
    assignmentCount: c._count.assignments,
  }))
}

export interface RosterRow {
  studentId: string
  name: string
  email: string
  grade: number | null
  joinedAt: Date
}

export async function getClassRoster(classId: string): Promise<RosterRow[]> {
  const members = await prisma.classMember.findMany({
    where: { classId },
    include: { student: { select: { name: true, email: true, grade: true } } },
    orderBy: { joinedAt: 'asc' },
  })
  return members.map((m) => ({
    studentId: m.studentId,
    name: m.student.name,
    email: m.student.email,
    grade: m.student.grade,
    joinedAt: m.joinedAt,
  }))
}

// ---------- 课课练 × 班级 聚合 ----------

export interface AssignmentAggregate {
  id: string
  title: string
  dueDate: Date | null
  status: string
  sourceType: string
  createdAt: Date
  totalWords: number
  studentsStarted: number
  avgLearnedPct: number
  avgKnockedPct: number
}

export async function getClassAssignmentAggregates(
  classId: string,
  teacherId: string,
): Promise<AssignmentAggregate[]> {
  const assignments = await prisma.assignment.findMany({
    where: { classId, teacherId },
    include: {
      _count: { select: { words: true } },
      words: { select: { wordId: true } },
      class: { select: { members: { select: { studentId: true } } } },
    },
    orderBy: { createdAt: 'desc' },
  })

  const out: AssignmentAggregate[] = []
  for (const a of assignments) {
    const wordIds = a.words.map((w) => w.wordId)
    const memberIds = a.class.members.map((m) => m.studentId)
    if (wordIds.length === 0 || memberIds.length === 0) {
      out.push({
        id: a.id,
        title: a.title,
        dueDate: a.dueDate,
        status: a.status,
        sourceType: a.sourceType,
        createdAt: a.createdAt,
        totalWords: wordIds.length,
        studentsStarted: 0,
        avgLearnedPct: 0,
        avgKnockedPct: 0,
      })
      continue
    }
    const states = await prisma.wordState.findMany({
      where: { assignmentId: a.id, userId: { in: memberIds }, wordId: { in: wordIds } },
      select: { userId: true, status: true, wordId: true },
    })
    const learned = new Set<string>()
    const learnedWords = new Map<string, number>()
    const knockedByStudent = new Map<string, number>()
    for (const s of states) {
      learned.add(s.userId)
      learnedWords.set(s.userId, (learnedWords.get(s.userId) ?? 0) + 1)
      if (s.status === 'KNOCKED') {
        knockedByStudent.set(s.userId, (knockedByStudent.get(s.userId) ?? 0) + 1)
      }
    }
    // 平均进度 = 每个学生已学词数/总词数的平均（非"开始即 100%"的二元口径）
    const learnedPcts: number[] = memberIds.map((id) => ((learnedWords.get(id) ?? 0) / wordIds.length) * 100)
    const knockedPcts = memberIds.map(
      (id) => ((knockedByStudent.get(id) ?? 0) / wordIds.length) * 100,
    )
    out.push({
      id: a.id,
      title: a.title,
      dueDate: a.dueDate,
      status: a.status,
      sourceType: a.sourceType,
      createdAt: a.createdAt,
      totalWords: wordIds.length,
      studentsStarted: learned.size,
      avgLearnedPct: learnedPcts.reduce((x, y) => x + y, 0) / learnedPcts.length,
      avgKnockedPct: knockedPcts.reduce((x, y) => x + y, 0) / knockedPcts.length,
    })
  }
  return out
}

// ---------- 学生完成度矩阵（T4 核心） ----------

export interface StudentMatrixRow {
  studentId: string
  name: string
  email: string
  grade: number | null
  counts: StatusCounts
  totalWords: number
  learnedPct: number
  knockedPct: number
  lastLearnedAt: Date | null
}

export interface WordWeaknessRow {
  wordId: string
  word: string
  translation: string
  counts: StatusCounts
  totalWrong: number
  knockedPct: number
}

export interface AssignmentMatrix {
  assignment: { id: string; title: string; dueDate: Date | null; status: string }
  students: StudentMatrixRow[]
  words: WordWeaknessRow[]
}

/** 学生 × 词 状态矩阵：一次取全量 WordState 在内存聚合（单班百人规模足够） */
export async function getAssignmentMatrix(classId: string, assignmentId: string): Promise<AssignmentMatrix | null> {
  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, classId },
    include: {
      words: { include: { word: true }, orderBy: { orderIndex: 'asc' } },
      class: { select: { members: { include: { student: true } } } },
    },
  })
  if (!assignment) return null

  const memberIds = assignment.class.members.map((m) => m.studentId)
  const wordIds = assignment.words.map((w) => w.wordId)
  const [states, logs] = await Promise.all([
    prisma.wordState.findMany({
      where: { assignmentId, userId: { in: memberIds }, wordId: { in: wordIds } },
      select: { userId: true, wordId: true, status: true, lastReviewedAt: true },
    }),
    prisma.reviewLog.findMany({
      where: { assignmentId, userId: { in: memberIds }, correct: false },
      select: { wordId: true },
    }),
  ])

  // 学生维度聚合
  const byStudent = new Map<string, { counts: StatusCounts; last: Date | null }>()
  for (const m of assignment.class.members) {
    byStudent.set(m.studentId, {
      counts: { NEW: 0, LEARNING: 0, REVIEWING: 0, KNOCKED: 0 },
      last: null,
    })
  }
  for (const s of states) {
    const row = byStudent.get(s.userId)
    if (!row) continue
    if (s.status in row.counts) row.counts[s.status as keyof StatusCounts]++
    if (s.lastReviewedAt && (!row.last || s.lastReviewedAt > row.last)) row.last = s.lastReviewedAt
  }
  // 未学 = 总词数 - 已有状态行
  for (const row of byStudent.values()) {
    row.counts.NEW = Math.max(0, wordIds.length - (row.counts.LEARNING + row.counts.REVIEWING + row.counts.KNOCKED))
  }

  const students: StudentMatrixRow[] = assignment.class.members.map((m) => {
    const row = byStudent.get(m.studentId)!
    return {
      studentId: m.studentId,
      name: m.student.name,
      email: m.student.email,
      grade: m.student.grade,
      counts: row.counts,
      totalWords: wordIds.length,
      learnedPct: wordIds.length === 0 ? 0 : ((wordIds.length - row.counts.NEW) / wordIds.length) * 100,
      knockedPct: wordIds.length === 0 ? 0 : (row.counts.KNOCKED / wordIds.length) * 100,
      lastLearnedAt: row.last,
    }
  })

  // 词维度聚合（薄弱词：按已斩率升序）
  const byWord = new Map<string, { counts: StatusCounts; wrong: number }>()
  for (const w of assignment.words) {
    byWord.set(w.wordId, { counts: { NEW: 0, LEARNING: 0, REVIEWING: 0, KNOCKED: 0 }, wrong: 0 })
  }
  for (const s of states) {
    const row = byWord.get(s.wordId)
    if (!row || !(s.status in row.counts)) continue
    row.counts[s.status as keyof StatusCounts]++
  }
  for (const l of logs) {
    const row = byWord.get(l.wordId)
    if (row) row.wrong++
  }
  for (const row of byWord.values()) {
    row.counts.NEW = Math.max(0, memberIds.length - (row.counts.LEARNING + row.counts.REVIEWING + row.counts.KNOCKED))
  }

  const words: WordWeaknessRow[] = assignment.words
    .map((w) => {
      const row = byWord.get(w.wordId)!
      return {
        wordId: w.wordId,
        word: w.word.word,
        translation: w.word.translation,
        counts: row.counts,
        totalWrong: row.wrong,
        knockedPct: memberIds.length === 0 ? 0 : (row.counts.KNOCKED / memberIds.length) * 100,
      }
    })
    .sort((x, y) => x.knockedPct - y.knockedPct || y.totalWrong - x.totalWrong)

  return {
    assignment: {
      id: assignment.id,
      title: assignment.title,
      dueDate: assignment.dueDate,
      status: assignment.status,
    },
    students,
    words,
  }
}

// ---------- 学生详情（T7 单学生视角，简化版） ----------

export interface StudentWordDetail {
  wordId: string
  word: string
  translation: string
  status: string
  correctStreak: number
  wrongCount: number
  lastReviewedAt: Date | null
  inKaogang: boolean
}

export interface StudentDetail {
  student: { name: string; email: string; grade: number | null }
  words: StudentWordDetail[]
  summary: StatusCounts
}

export async function getStudentAssignmentDetail(
  teacherId: string,
  studentId: string,
  assignmentId: string,
): Promise<StudentDetail | null> {
  // 越权防护（单查询）：课课练属于该老师，且学生是其发布班级的成员。
  // 不用先查 membership 再比对 classId——多班级学生会被任意一条成员记录误导而 404
  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, teacherId, class: { members: { some: { studentId } } } },
    include: { words: { include: { word: true }, orderBy: { orderIndex: 'asc' } } },
  })
  if (!assignment) return null

  const student = await prisma.user.findUnique({ where: { id: studentId } })
  const states = await prisma.wordState.findMany({
    where: { assignmentId, userId: studentId },
    select: { wordId: true, status: true, correctStreak: true, wrongCount: true, lastReviewedAt: true },
  })
  const stateByWord = new Map(states.map((s) => [s.wordId, s]))

  const words: StudentWordDetail[] = assignment.words.map((w) => {
    const s = stateByWord.get(w.wordId)
    return {
      wordId: w.wordId,
      word: w.word.word,
      translation: w.word.translation,
      status: s?.status ?? 'NEW',
      correctStreak: s?.correctStreak ?? 0,
      wrongCount: s?.wrongCount ?? 0,
      lastReviewedAt: s?.lastReviewedAt ?? null,
      inKaogang: w.word.inKaogang,
    }
  })
  const summary: StatusCounts = { NEW: 0, LEARNING: 0, REVIEWING: 0, KNOCKED: 0 }
  for (const w of words) summary[w.status as keyof StatusCounts]++

  return {
    student: { name: student?.name ?? '', email: student?.email ?? '', grade: student?.grade ?? null },
    words,
    summary,
  }
}

// ---------- 顽固词池（班级课课练 7 日错误率 > 40%） ----------

export interface StubbornWord {
  wordId: string
  word: string
  translation: string
  totalAttempts: number
  wrongAttempts: number
  /** 错误率 0-1 */
  errorRate: number
}

export async function getStubbornWords(assignmentId: string, days = 7): Promise<StubbornWord[]> {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: {
      words: { include: { word: { select: { word: true, translation: true } } } },
      class: { select: { members: { select: { studentId: true } } } },
    },
  })
  if (!assignment) return []
  const memberIds = assignment.class.members.map((m) => m.studentId)
  const since = new Date(Date.now() - days * 86400000)
  const logs = await prisma.reviewLog.findMany({
    where: { assignmentId, userId: { in: memberIds }, reviewedAt: { gte: since } },
    select: { wordId: true, correct: true },
  })
  const stat = new Map<string, { total: number; wrong: number }>()
  for (const l of logs) {
    const s = stat.get(l.wordId) ?? { total: 0, wrong: 0 }
    s.total++
    if (!l.correct) s.wrong++
    stat.set(l.wordId, s)
  }
  return assignment.words
    .map((w) => {
      const s = stat.get(w.wordId)
      if (!s || s.total === 0) return null
      return {
        wordId: w.wordId,
        word: w.word.word,
        translation: w.word.translation,
        totalAttempts: s.total,
        wrongAttempts: s.wrong,
        errorRate: s.wrong / s.total,
      }
    })
    .filter((w): w is StubbornWord => w !== null && w.errorRate > 0.4)
    .sort((a, b) => b.errorRate - a.errorRate)
}

// ---------- 打卡排名（班级学生：打开天数/打卡单词总数/已斩词数） ----------

export interface RankingRow {
  studentId: string
  name: string
  /** 打开天数：有打卡记录的累计天数 */
  days: number
  /** 打卡单词总数：CheckIn.doneCount 之和 */
  words: number
  /** 完成情况：累计已斩词数（跨课课练去重） */
  knocked: number
}

export async function getClassRanking(classId: string, teacherId: string): Promise<RankingRow[]> {
  const cls = await prisma.class.findFirst({
    where: { id: classId, teacherId },
    include: { members: { include: { student: { select: { id: true, name: true } } } } },
  })
  if (!cls) return []
  const memberIds = cls.members.map((m) => m.studentId)

  const [checkIns, knockedStates] = await Promise.all([
    prisma.checkIn.findMany({ where: { userId: { in: memberIds } }, select: { userId: true, doneCount: true } }),
    prisma.wordState.findMany({ where: { userId: { in: memberIds }, status: 'KNOCKED' }, select: { userId: true, wordId: true } }),
  ])

  const daysBy = new Map<string, number>()
  const wordsBy = new Map<string, number>()
  for (const c of checkIns) {
    daysBy.set(c.userId, (daysBy.get(c.userId) ?? 0) + 1)
    wordsBy.set(c.userId, (wordsBy.get(c.userId) ?? 0) + c.doneCount)
  }
  const knockedBy = new Map<string, Set<string>>()
  for (const s of knockedStates) {
    const set = knockedBy.get(s.userId) ?? new Set()
    set.add(s.wordId)
    knockedBy.set(s.userId, set)
  }

  return cls.members.map((m) => ({
    studentId: m.studentId,
    name: m.student.name,
    days: daysBy.get(m.studentId) ?? 0,
    words: wordsBy.get(m.studentId) ?? 0,
    knocked: knockedBy.get(m.studentId)?.size ?? 0,
  }))
}

// ---------- 词库目录（发布页/选词页共用） ----------

export interface WordlistCatalog {
  listId: string
  name: string
  type: string
  grade: number | null
  volume: string | null
  edition: string | null
  unit: string | null
  wordCount: number
}

// ---------- 老师全部课课练（发布页管理列表） ----------

export interface TeacherAssignmentRow {
  id: string
  title: string
  className: string
  classId: string
  dueDate: Date | null
  status: string
  sourceType: string
  createdAt: Date
  totalWords: number
  studentsStarted: number
  studentCount: number
  avgLearnedPct: number
  avgKnockedPct: number
}

/** 老师名下课课练列表（跨班级），含学生完成度聚合 */
export async function getTeacherAssignmentList(userId: string): Promise<TeacherAssignmentRow[]> {
  const assignments = await prisma.assignment.findMany({
    where: { teacherId: userId },
    include: {
      class: {
        select: { name: true, members: { select: { studentId: true } } },
      },
      _count: { select: { words: true } },
      words: { select: { wordId: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  const out: TeacherAssignmentRow[] = []
  for (const a of assignments) {
    const memberIds = a.class.members.map((m) => m.studentId)
    const wordIds = a.words.map((w) => w.wordId)
    let studentsStarted = 0
    let learnedSum = 0
    let knockedSum = 0
    if (memberIds.length > 0 && wordIds.length > 0) {
      const states = await prisma.wordState.findMany({
        where: { assignmentId: a.id, userId: { in: memberIds }, wordId: { in: wordIds } },
        select: { userId: true, status: true, wordId: true },
      })
      const learned = new Set<string>()
      const learnedWords = new Map<string, number>()
      const knockedByStudent = new Map<string, number>()
      for (const s of states) {
        learned.add(s.userId)
        learnedWords.set(s.userId, (learnedWords.get(s.userId) ?? 0) + 1)
        if (s.status === 'KNOCKED') knockedByStudent.set(s.userId, (knockedByStudent.get(s.userId) ?? 0) + 1)
      }
      studentsStarted = learned.size
      for (const id of memberIds) {
        learnedSum += ((learnedWords.get(id) ?? 0) / wordIds.length) * 100
        knockedSum += ((knockedByStudent.get(id) ?? 0) / wordIds.length) * 100
      }
    }
    out.push({
      id: a.id,
      title: a.title,
      className: a.class.name,
      classId: a.classId,
      dueDate: a.dueDate,
      status: a.status,
      sourceType: a.sourceType,
      createdAt: a.createdAt,
      totalWords: wordIds.length,
      studentsStarted,
      studentCount: memberIds.length,
      avgLearnedPct: memberIds.length === 0 ? 0 : learnedSum / memberIds.length,
      avgKnockedPct: memberIds.length === 0 ? 0 : knockedSum / memberIds.length,
    })
  }
  return out
}

// ---------- 词库页分页词表 ----------

export interface WordlistWordRow {
  wordId: string
  word: string
  phoneticUs: string | null
  pos: string | null
  translation: string
  inKaogang: boolean
  isPhrase: boolean
}

/** 词库分页词表（含关键词过滤），词库页服务端直查用 */
export async function getWordlistWords(
  listId: string,
  page: number,
  pageSize: number,
  keyword: string,
): Promise<{ total: number; words: WordlistWordRow[] } | null> {
  const list = await prisma.wordList.findUnique({ where: { listId } })
  if (!list) return null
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

export async function getWordlistCatalog(): Promise<WordlistCatalog[]> {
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
    edition: l.edition,
    unit: l.unit,
    wordCount: l._count.words,
  }))
}
