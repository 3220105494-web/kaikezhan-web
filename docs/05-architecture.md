# 架构设计文档

初中英语课课练背单词系统 · 第一版（Web）
更新日期：2026-08-16
依据：docs/01-requirements.md（需求）、docs/02-baicizhan-analysis.md（学习机制）、docs/03-vocabulary-data.md（数据）、docs/04-open-source-projects.md（开源参考）

---

## 1. 技术栈决策

| 层 | 选型 | 理由 |
|---|---|---|
| 框架 | Next.js 15+（App Router）+ TypeScript | 用户确认；全栈一体，Server Actions/Route Handlers 简化 API 层 |
| 数据库 | **Prisma ORM + SQLite**（演示期单文件） | 本地跑通零运维；Prisma schema 可平滑迁移 PostgreSQL（生产） |
| 认证 | Auth.js v5（NextAuth）Credentials | 邮箱+密码，角色（老师/学生）；演示期可批量创建学生账号 |
| UI | Tailwind CSS + shadcn/ui | 快速构建答题卡、状态徽章、日历等组件 |
| SRS 引擎 | **ts-fsrs**（FSRS v6 官方 TS 实现） | 与 Next.js 同栈、npm 直装、免手写调度算法（参考 04 文档 Top 2） |
| 发音 | 演示期：浏览器 Web Speech API；正式化：edge-tts 批量预生成 mp3 | 零依赖起步，音频数据量可控（1600-2000 词） |
| 部署 | 本地 `npm run dev` / `next build && next start` | 用户确认先本地演示 |

## 2. 项目目录结构

```
初中英语学习项目/
├── ASSETS.md                  # 资产目录总索引
├── docs/                      # 需求/调研/架构（已建）
├── data/
│   ├── raw/                   # Phase 1：课标PDF、开源词库JSON、ECDICT导出
│   └── seed/                  # Phase 1：合并整理后的 seed JSON
└── web/                       # Phase 2 起脚手架（create-next-app）
    ├── prisma/
    │   ├── schema.prisma
    │   └── seed.ts            # 灌入双词库
    ├── src/
    │   ├── app/
    │   │   ├── (auth)/        # login / register
    │   │   ├── (student)/     # dashboard / learn / review / words / plan / stats / profile
    │   │   ├── (teacher)/     # classes / wordlists / assignments / progress
    │   │   └── api/           # 按需 Route Handlers
    │   ├── lib/               # prisma client、auth 配置、fsrs 封装
    │   ├── server/            # 业务逻辑：word-state 状态机、复习调度、错题归集
    │   ├── components/        # 答题卡、提示阶梯、状态徽章、日历热力、统计图表
    │   └── types/
    └── package.json
```

## 3. 数据模型（Prisma schema 草案）

```prisma
enum Role { TEACHER STUDENT }

model User {
  id           String   @id @default(cuid())
  role         Role
  name         String
  email        String   @unique
  passwordHash String
  grade        Int?                 // 学生年级 7/8/9
  classMembers ClassMember[]
  wordStates   WordState[]
  plans        StudentPlan[]
  checkIns     CheckIn[]
  reviewLogs   ReviewLog[]
}

model Class {
  id          String       @id @default(cuid())
  name        String
  inviteCode  String       @unique
  teacherId   String
  members     ClassMember[]
  assignments Assignment[]
}

model ClassMember {
  classId   String
  studentId String
  joinedAt  DateTime @default(now())
  @@id([classId, studentId])
}

// ---------- 双词库 ----------
model Word {                    // 统一词条实体（两个库共享）
  id          String        @id @default(cuid())
  word        String        @unique
  phoneticUs  String?
  phoneticUk  String?
  translation String        // 中文释义（多义用 / 分隔或 JSON）
  pos         String?       // 词性
  exampleEn   String?
  exampleCn   String?
  frequency   Int?          // ECDICT bnc/frq 词频（难度分级用）
  wordListWords WordListWord[]
  assignmentWords AssignmentWord[]
  wordStates  WordState[]
}

model WordList {                // 词库：考纲库 / 教材单元库
  id     String       @id @default(cuid())
  name   String
  type   WordListType // KAOGANG | TEXTBOOK
  grade  Int?         // 7/8/9（教材库）
  volume String?      // "7a","7b","8a","8b","9"
  unit   String?      // "Starter Unit 1","Unit 2",...（考纲库为 null）
  words  WordListWord[]
}

model WordListWord {
  wordListId String
  wordId     String
  orderIndex Int
  @@id([wordListId, wordId])
}

// ---------- 课课练 ----------
model Assignment {
  id         String          @id @default(cuid())
  title      String
  teacherId  String
  classId    String
  dueDate    DateTime?
  status     AssignmentStatus // ACTIVE | CLOSED
  sourceType SourceType       // WORDLIST(整单元/整库) | CUSTOM(自由选词)
  wordListId String?          // sourceType=WORDLIST 时必填
  words      AssignmentWord[]
  createdAt  DateTime @default(now())
}

model AssignmentWord {
  assignmentId String
  wordId       String
  orderIndex   Int
  @@id([assignmentId, wordId])
}

// ---------- 学生×词 学习状态（核心表） ----------
model WordState {
  id            String     @id @default(cuid())
  userId        String
  wordId        String
  assignmentId  String     @default("")   // "" = 自主学习（自选词/自建词本），非 "" = 某课课练
  planId        String?    // 自学计划来源
  status        WordStatus // NEW | LEARNING | REVIEWING | KNOCKED(斩)
  // FSRS 卡片（ts-fsrs 序列化：state/stability/difficulty/due/reps/lapses）
  fsrsState     Int        @default(0)
  fsrsStability Float      @default(0)
  fsrsDifficulty Float     @default(0)
  fsrsDue       DateTime
  fsrsReps      Int        @default(0)
  fsrsLapses    Int        @default(0)
  correctStreak Int        @default(0)  // 连续答对（自动斩判定）
  wrongCount    Int        @default(0)  // 累计答错（错题本归集）
  lastReviewedAt DateTime?
  nextReviewAt  DateTime
  createdAt     DateTime   @default(now())
  @@unique([userId, wordId, assignmentId])
}

model ReviewLog {               // 每次作答流水
  id           String       @id @default(cuid())
  userId       String
  wordId       String
  assignmentId String?
  questionType QuestionType // DEFINITION(释义四选一) | SPELL(拼写) | SOUND(听音) | IMAGE(看图选词)
  correct      Boolean
  durationMs   Int
  reviewedAt   DateTime     @default(now())
}

model StudentPlan {             // 学生自主学习计划
  id          String     @id @default(cuid())
  userId      String
  title       String
  wordListId  String?    // 自选词库（考纲库/某单元）或自建词本
  dailyTarget Int        // 每日目标词数
  startDate   DateTime
  status      PlanStatus // ACTIVE | COMPLETED | PAUSED
}

model CheckIn {                 // 打卡
  id      String  @id @default(cuid())
  userId  String
  date    DateTime @db.Date
  doneCount Int
  knockedCount Int
  @@unique([userId, date])
}
```

**设计要点**：
- `Word` 单实体 + `WordList`/`WordListWord` 多对多 → 两个库共享词条，一词可同时属考纲库和单元（满足"该单元中的考纲词"交叉筛选）
- `WordState` 是百词斩状态机与 FSRS 的落点：`status` 管业务语义（斩/过/待复习），fsrs 字段管调度
- **SQLite 坑**：可空列参与唯一约束语义不同（NULL≠NULL），故 `assignmentId` 用 `@default("")` 哨兵值表示自主学习而非 null
- 全链路可溯源：ReviewLog 记每次作答（题型/对错/耗时），供统计与"近 3 次作答记录"展示

## 4. 单词状态机（借鉴百词斩，见 02 文档 §2）

```
NEW(新学)
  │ 学习流过关答对
  ▼
LEARNING(过/暂记) ────────── 次日复习答对 ──▶ REVIEWING(FSRS 调度)
  ▲                                              │
  │ 任意环节答错（重置）                          │ 连续3轮间隔复习全对 = 自动斩
  └────────────────────────────────────────────── │ 或 手动"斩"
                                                  ▼
                                          KNOCKED(已斩) ── 抽测答错/手动恢复 ──▶ REVIEWING
```

- **斩** = 确认长期掌握 → 进入【已斩列表】，不再出现在每日学习流（可查/可恢复/可抽测）
- **过** = 暂记 → 次日复习继续出现，直到斩掉
- 答错处理：FSRS lapses +1、correctStreak 清零；连续 3 次答错 → 自动入错题本
- 每个状态都可被老师端看到（老师可见的是：该学生该词的 status）

## 5. 学习流程（简化图词联想）

### 5.1 新学流（每词一轮）
1. **释义四选一**：显示单词+音标+发音按钮，4 个中文释义选项
   - 答错 → **提示阶梯**：例句 → 英文释义 → 中文释义（逐级释放，不判死）
2. **例句呈现**：答对后展示例句+翻译+发音
3. **拼写检测**：听音/看义，输入单词（中考有拼写题，默认开启）
4. 状态更新：LEARNING（过），进入明日复习队列

### 5.2 复习流（FSRS 调度）
- 到期词按 ts-fsrs `due` 聚合，四档评分（Again/Hard/Good/Easy）映射到学生操作：
  - 答对且快 = Good/Easy；答对且慢 = Hard；答错 = Again
- 复习答对 3 轮（跨间隔）→ 自动斩
- 配比：复习词数 ≈ 新词 × 1.5（总量固定，防止堆积，参考 02 文档 §3.5）

### 5.3 题型配置
- 开关式：释义四选一（默认）/ 拼写（默认）/ 听音选义（可选）/ 看图选词（有配图时）
- **纯文字模式**全局开关（对抗"认图不认词"，参考 02 文档 §9）

## 6. 页面路由

```
/login /register

── 学生端 ──
/dashboard            今日任务（课课练新词+复习词）+ 打卡 + 三色概览
/learn/[assignmentId] 课课练学习流（或 /learn 通用学习流）
/review               复习流（FSRS 到期词）
/words                我的词库：按状态筛选（未掌握/已斩/全部）、自建词本、搜索
/plan                 学习计划：每日目标滑块（默认 15-20 词）、选词库/词本、周期
/stats                统计：日历热力、斩词曲线、掌握量（≠斩词数）、错题本
/profile              个人资料库：按学期列出每份课课练（完成度/斩词数/正确率）

── 老师端 ──
/teacher              工作台（班级、最近课课练、完成度总览）
/teacher/classes      班级管理：创建/邀请码/学生名单（可批量创建学生账号）
/teacher/wordlists    词库浏览：考纲库 | 教材单元（册→单元→词表），勾选选词
/teacher/assignments  发布课课练：选词（整单元或自由勾选）→ 选班级 → 截止时间
/teacher/progress     完成度：班级 → 学生 → 课课练 → 每词状态矩阵（绿/黄/红）
```

## 7. 核心 API / Server Actions

| 操作 | 方式 | 说明 |
|---|---|---|
| 提交答题（新学） | `POST /api/learn/answer` | 校验 → 写 ReviewLog → ts-fsrs 更新 card → 更新 WordState（streak/status）→ 返回下一题 |
| 提交答题（复习） | `POST /api/review/answer` | 同上 + 自动斩判定（correctStreak ≥ 3 轮） |
| 今日任务队列 | `GET /api/tasks` | 课课练新词（按截止时间排序）+ FSRS 到期复习词 + 错题本词 |
| 手动斩/恢复 | `POST /api/words/[id]/knock` | 状态切换 + 记录 |
| 发布课课练 | `POST /api/assignments` | 选词快照（AssignmentWord 固化词集，防止词库后续修改影响已发布任务） |
| 完成度查询 | `GET /api/progress?classId=&assignmentId=` | 聚合 status 分布 → 矩阵 |
| 打卡 | `POST /api/checkin` | 当日完成度校验 + 连续天数 + 补签 |
| 计划 CRUD | `/api/plan` | 每日目标/词源/周期 |

## 8. 答题提交核心逻辑（伪代码）

```
async function submitAnswer({ userId, wordId, assignmentId, questionType, correct, durationMs }) {
  // 1. 记录流水
  await prisma.reviewLog.create({...})
  // 2. 取当前 FSRS card（WordState 上序列化的卡片）
  const card = loadCard(wordState)
  // 3. ts-fsrs 调度（Answer 映射：Again=答错, Hard=慢答对, Good=答对, Easy=快答对）
  const { card: newCard, log } = fsrs.scheduler.repeat(card, now)[grade]
  // 4. 更新状态机
  if (correct) { streak++;  status 前移（NEW→LEARNING→REVIEWING）; streak>=3轮且处于REVIEWING → KNOCKED }
  else { streak=0; wrongCount++; 连续3次答错→入错题本; status 回退/重置 }
  // 5. 持久化 WordState（fsrs 字段 + status + nextReviewAt）
}
```

## 9. 分阶段实施计划

| 阶段 | 内容 | 产出 |
|---|---|---|
| **Phase 0**（本次） | 需求确认、三路调研、资产目录、架构设计 | ✅ docs/ 5 份 + ASSETS.md |
| **Phase 1 数据工程** | 下载课标 PDF/ECDICT/qwerty-learner/english-test → 合并脚本 → 双词库 seed JSON → 抽样核验（清单见 03 文档 §7） | data/seed/*.json + 数据校验报告 |
| **Phase 2 脚手架** | create-next-app、Prisma schema+migrate、Auth.js 角色、shadcn/ui 布局、路由骨架 | web/ 可登录演示 |
| **Phase 3 核心学习流** | 词条卡片、释义四选一+提示阶梯、拼写、ts-fsrs 集成、斩/过状态机、复习流 | 学生完成一份课课练全流程 |
| **Phase 4 老师端** | 班级/邀请码、词库浏览选词、发布课课练、完成度矩阵（绿/黄/红） | 老师可见"背了没有" |
| **Phase 5 学生扩展** | 自学计划（额外斩词）、统计日历/打卡/补签、错题本、个人资料库（学期视图） | 完整闭环 |
| **Phase 6 打磨** | 纯文字模式、薄弱词诊断（7日错误率>40%）、演示数据、部署说明 | 可演示交付版 |

## 10. 关键风险与对策

| 风险 | 对策 |
|---|---|
| SQLite 可空列唯一约束陷阱 | `assignmentId` 用 `@default("")` 哨兵，不使用 null |
| FSRS 与"斩/过"语义冲突 | FSRS 管调度，`status` 管业务语义，两者并存于 WordState；自动斩用"连续 3 轮全对"业务规则而非 FSRS 参数 |
| 词库数据质量（音标/词性/单元边界错误） | Phase 1 强制抽样人工核验（≥10% 样本），已发现 english-test 词性错误、qwerty-learner 重复词条等实例 |
| 教材版权 | 只存单词/释义/音标事实数据，不复刻教材原文排版；例句优先用开源词典库 |
| 学生账号获取成本 | 演示期：老师批量创建学生账号（班级管理内）+ 注册邀请码两种方式并存 |
| 任务堆积爆炸 | 每日任务总量固定（新词+复习 ≈ 1:1.5），复用百词斩设计（02 文档 §8-5） |
| 未成年人数据 | 密码哈希（bcrypt）、班级邀请码隔离、不开放公开社交/公开排名 |
