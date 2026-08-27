/**
 * Prisma seed：灌入双词库 + 演示账号。
 * 数据来自项目根 data/seed/（Phase 1 数据工程产物，见 docs/06-data-verification.md）。
 * 用法：npx prisma db seed
 */
import path from 'node:path'
import fs from 'node:fs'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '../src/generated/prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'

const adapter = new PrismaBetterSqlite3({
  // 与 prisma.config.ts 一致：file:./dev.db 相对 web/ 目录
  url: 'file:' + path.join(process.cwd(), 'dev.db'),
})
const prisma = new PrismaClient({ adapter })

interface WordSeed {
  id: string
  word: string
  phoneticUs: string
  phoneticUk: string
  translation: string
  pos: string
  exampleEn: string
  exampleCn: string
  enDefinition?: string
  exampleReviewed?: boolean
  frequency: number | null
  isPhrase: boolean
  inKaogang: boolean
  inTextbook: boolean
}

interface WordListSeed {
  listId: string
  name: string
  type?: 'KAOGANG' | 'TEXTBOOK' // 教材单元条目无此字段，按 listId 推导
  grade: number | null
  volume: string
  edition: string
  unit: string
  words: string[]
}

function loadJson<T>(name: string): T {
  const p = path.join(process.cwd(), '..', 'data', 'seed', name)
  if (!fs.existsSync(p)) {
    throw new Error(`种子数据不存在: ${p}（请先在项目根运行 data/scripts/build_seed.py）`)
  }
  return JSON.parse(fs.readFileSync(p, 'utf-8')) as T
}

async function main() {
  const words = loadJson<WordSeed[]>('words.json')
  const lists = loadJson<WordListSeed[]>('wordlists.json')

  console.log(`词条 ${words.length}，词库 ${lists.length}`)

  // 幂等：按依赖逆序清空
  await prisma.wordbookItem.deleteMany()
  await prisma.reviewLog.deleteMany()
  await prisma.wordState.deleteMany()
  await prisma.assignmentWord.deleteMany()
  await prisma.assignment.deleteMany()
  await prisma.wordListWord.deleteMany()
  await prisma.wordList.deleteMany()
  await prisma.word.deleteMany()
  await prisma.checkIn.deleteMany()
  await prisma.classMember.deleteMany()
  await prisma.studentPlan.deleteMany()
  await prisma.class.deleteMany()
  await prisma.user.deleteMany()
  console.log('已清空旧数据')

  // 1. 词条（分批，避免单条 INSERT 语句过大）
  const BATCH = 1000
  const wordIndex = new Map<string, string>() // word -> 生成的 DB id
  for (let i = 0; i < words.length; i += BATCH) {
    const batch = words.slice(i, i + BATCH)
    await prisma.word.createMany({
      data: batch.map((w) => ({
        word: w.word,
        phoneticUs: w.phoneticUs || null,
        phoneticUk: w.phoneticUk || null,
        translation: w.translation,
        pos: w.pos || null,
        exampleEn: w.exampleEn || null,
        exampleCn: w.exampleCn || null,
        enDefinition: w.enDefinition || null,
        exampleReviewed: w.exampleReviewed ?? false,
        frequency: w.frequency,
        isPhrase: w.isPhrase,
        inKaogang: w.inKaogang,
        inTextbook: w.inTextbook,
      })),
    })
    console.log(`词条 ${Math.min(i + BATCH, words.length)}/${words.length}`)
  }
  const dbWords = await prisma.word.findMany({ select: { id: true, word: true } })
  for (const w of dbWords) wordIndex.set(w.word, w.id)

  // 2. 词库 + 词归属
  for (const list of lists) {
    const created = await prisma.wordList.create({
      data: {
        listId: list.listId,
        name: list.name,
        type: list.type ?? (list.listId === 'kaogang' ? 'KAOGANG' : 'TEXTBOOK'),
        grade: list.grade,
        volume: list.volume || null,
        edition: list.edition || null,
        unit: list.unit || null,
      },
    })
    let order = 0
    const seen = new Set<string>()
    for (const w of list.words) {
      if (seen.has(w)) continue // 源数据同单元重复词条，去重保留首次出现
      seen.add(w)
      const wordId = wordIndex.get(w)
      if (!wordId) continue
      await prisma.wordListWord.create({
        data: { wordListId: created.id, wordId, orderIndex: order++ },
      })
    }
    console.log(`词库 ${list.listId}: ${order} 词`)
  }

  // 3. 演示账号（密码均为 demo1234）
  const teacher = await prisma.user.create({
    data: {
      role: 'TEACHER',
      name: '演示老师',
      email: 'teacher@demo.com',
      passwordHash: await bcrypt.hash('demo1234', 10),
    },
  })
  await prisma.user.create({
    data: {
      role: 'STUDENT',
      name: '演示学生',
      email: 'student@demo.com',
      passwordHash: await bcrypt.hash('demo1234', 10),
      grade: 7,
    },
  })

  // 4. 演示班级 + 学生入班 + 示例课课练（七年级上册 Starter Unit 1）
  const cls = await prisma.class.create({
    data: { name: '初一(1)班', inviteCode: 'DEMO7A01', teacherId: teacher.id },
  })
  const student = await prisma.user.findUniqueOrThrow({ where: { email: 'student@demo.com' } })
  await prisma.classMember.create({ data: { classId: cls.id, studentId: student.id } })
  const u1 = await prisma.wordList.findUniqueOrThrow({ where: { listId: '7a_u_starter-unit-1' } })
  const u1Words = await prisma.wordListWord.findMany({
    where: { wordListId: u1.id },
    orderBy: { orderIndex: 'asc' },
    take: 12,
  })
  const assignment = await prisma.assignment.create({
    data: {
      title: 'Starter Unit 1 课课练（演示）',
      teacherId: teacher.id,
      classId: cls.id,
      sourceType: 'WORDLIST',
      wordListId: u1.id,
      words: {
        create: u1Words.map((w, i) => ({ wordId: w.wordId, orderIndex: i })),
      },
    },
  })

  // 5. 演示复习数据：3 个到期复习词（自主学习域 assignmentId=""），验收"复习流+自动斩"
  //    其中 1 个 streak=2，复习答对即触发连续 3 轮全对自动斩
  const reviewWords = await prisma.word.findMany({
    where: { inKaogang: true, isPhrase: false, id: { notIn: u1Words.map((w) => w.wordId) } },
    orderBy: { word: 'asc' },
    take: 3,
  })
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  const twoDaysAgo = new Date()
  twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)
  const reviewSeed = [
    { status: 'REVIEWING', correctStreak: 2 }, // 答对即自动斩
    { status: 'LEARNING', correctStreak: 0 },
    { status: 'REVIEWING', correctStreak: 0 },
  ]
  for (let i = 0; i < reviewWords.length; i++) {
    const w = reviewWords[i]
    await prisma.wordState.create({
      data: {
        userId: student.id,
        wordId: w.id,
        assignmentId: '',
        status: reviewSeed[i].status,
        correctStreak: reviewSeed[i].correctStreak,
        fsrsState: 2,
        fsrsStability: 3,
        fsrsDifficulty: 5,
        fsrsDue: yesterday,
        fsrsReps: 2,
        fsrsLapses: 0,
        fsrsScheduledDays: 1,
        fsrsElapsedDays: 1,
        fsrsLastReview: twoDaysAgo,
        lastReviewedAt: twoDaysAgo,
        nextReviewAt: yesterday,
      },
    })
    console.log(`演示复习词: ${w.word}（${reviewSeed[i].status}, streak=${reviewSeed[i].correctStreak}）`)
  }

  // 6. 演示打卡记录（打卡排名/统计有数据）：近 5 天
  for (let i = 5; i >= 1; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    await prisma.checkIn.create({
      data: {
        userId: student.id,
        date: d.toISOString().slice(0, 10),
        doneCount: 10 + (5 - i) * 2,
        knockedCount: 3 + (5 - i),
      },
    })
  }

  // 7. 演示课课练作答流水（顽固词池有数据）：12 词 × 近 7 天
  //    前 6 词 3 次作答 2 错（错误率 66% > 40% → 顽固词池），后 6 词 2 次全对
  const logs: {
    userId: string
    wordId: string
    assignmentId: string
    questionType: string
    correct: boolean
    durationMs: number
    reviewedAt: Date
  }[] = []
  for (let i = 0; i < u1Words.length; i++) {
    const w = u1Words[i]
    const stubborn = i < 6
    const attempts = stubborn ? 3 : 2
    for (let a = 0; a < attempts; a++) {
      const d = new Date()
      d.setDate(d.getDate() - (a + 1) * 2)
      d.setHours(18, 30, 0, 0)
      logs.push({
        userId: student.id,
        wordId: w.wordId,
        assignmentId: assignment.id,
        questionType: 'DEFINITION',
        correct: stubborn ? a === 2 : true, // 顽固词前 2 次错、最后 1 次对（67% 错误率）；普通词全对
        durationMs: 2000 + a * 300,
        reviewedAt: d,
      })
    }
  }
  await prisma.reviewLog.createMany({ data: logs })
  console.log('演示打卡 5 天 + 课课练作答流水 ' + logs.length + ' 条（顽固词池演示数据）')

  console.log('演示账号: teacher@demo.com / student@demo.com（密码 demo1234）')
  console.log('演示班级: 初一(1)班，邀请码 DEMO7A01')
}

main()
  .then(() => console.log('Seed 完成'))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
