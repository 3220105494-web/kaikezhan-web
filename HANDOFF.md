# 交接文档（Handoff）

> 新会话从此文档开始。项目全貌见 ASSETS.md（资产总索引），需求/调研/架构/数据报告见 docs/01~06。

**项目**：开课斩 —— 面向浙江初中英语老师的课课练背单词系统（第一版 Web）。
**核心价值**：老师把当堂课要背的单词（课课练）发给学生，学生按百词斩式流程过关；老师实时可见每个学生每词的掌握状态（"背了没有"）。

---

## 1. 进度总览

| 阶段 | 状态 | 说明 |
|---|---|---|
| Phase 0 调研 | ✅ | 需求确认、百词斩机制拆解（docs/02）、开源项目清单（docs/04） |
| Phase 1 数据工程 | ✅ | 双词库 seed：3287 词 / 49 词库，质量报告 docs/06 |
| Phase 2 脚手架 | ✅ | Next.js 16 + Prisma 7(SQLite) + jose 认证，登录全链路 10/10 冒烟通过 |
| **Phase 3 核心学习流** | **✅ 验收通过（2026-08-16）** | 学习页/复习页/词库页/dashboard 全部实现，Playwright 全流程验收 **47/47 通过**（web/scripts/smoke_learn.py，含 code-reviewer 复审修复）；验收发现并修复多个真 bug（见 §5 踩坑 9~14）；剩余低优先级已知问题见 §10 |
| **Phase 4 老师端** | **✅ 验收通过（2026-08-16）** | 班级管理（邀请码/批量建号）、词库选词（册→单元→勾选跨页传递）、发布课课练（整词库/自由选词两种模式+截止时间）、完成度矩阵（学生四态+薄弱词+逐词下钻）、关闭/重开/延长期限。**Playwright 验收 35/35 通过**（web/scripts/smoke_teacher.py）+ code-reviewer 复审（4 Major 已修复，见 §5 踩坑 15~20）。UI 按用户拍板的大厂后台风格重做（见 §2 决策 8） |
| **Phase 5 学生扩展** | **✅ 验收通过（2026-08-16）** | S5 自学选词、S6 学习计划（目标滑块）、S7 掌握状态视图、S9 打卡统计（热力/连续天数/补签）、S10 错题本 + 学生端视觉统一（侧边壳）。**Playwright 21/21 通过**（scripts/smoke_phase5.py）；S8 个人资料库、C3 纯文字模式顺延 Phase 6 |
| Phase 6 打磨 | ⬜ | 纯文字模式、薄弱词诊断（7日错误率>40%）、演示数据扩充、部署说明 |

## 2. 关键设计决策（勿推翻）

1. **双词库**：考纲库（2219 词）+ 教材单元库（48 单元 2053 词），共享 `Word` 实体，一词可双属。教材结构 7a-8b=2024新版、9=2012旧版（恰好符合 2026 浙江现状）
2. **单词状态机**（百词斩式，见 docs/02 §2 与 docs/05 §4）：
   `NEW → LEARNING(过/暂记) → REVIEWING(复习中) → KNOCKED(已斩)`；连续 3 轮间隔复习全对=自动斩；答错重置 streak；连续 3 次答错入错题本
3. **SRS 用 ts-fsrs**（**实际安装 v5.4.1，非 v6**——早前记录有误，见 §5 踩坑），FSRS 管调度、`status` 管业务语义，两者并存于 WordState
4. **学习形态**：简化图词联想——释义四选一（错误提示阶梯：例句→英释→中释）+ 例句 + 发音 + 拼写检测 + "我认识"跳过；必须有纯文字模式（对抗百词斩"认图不认词"）
5. **`WordState.assignmentId` 用 `""` 哨兵表示自主学习**（SQLite 可空列唯一约束陷阱），已去掉与 Assignment 的 FK 关系
6. **发音**：edge-tts 批量合成，**美音 `us-aria`(en-US-AriaNeural) + 英音 `uk-sonia`(en-GB-SoniaNeural) 两套**（用户拍板）。mp3 存 `web/public/audio/{us-aria,uk-sonia}/{sanitize(word)}.mp3`——文件名由单词文本推导（小写+非字母数字转下划线），**不落库**，由 `data/scripts/generate_audio.py` 断点续跑生成。**已全量生成：3287 词 × 2 声线 = 6574 个 mp3（54.6 MB，100% 覆盖已验证）**。前端 `SpeakButton` 优先播 mp3、缺失/失败自动回退浏览器 TTS；学生端侧边栏「美音/英音」切换（`PronunciationProvider` Context + `AccentToggle`，偏好存 localStorage，不进库）
7. **数据录入走数据包流转，不做 Web 审核界面**：DeepSeek AI 预生成例句/英释 → 导出 Excel 数据包 → 辅导老师线下审核 → 交回导入。脚本见 §8
8. **UI 风格（用户拍板 2026-08-16）**：大厂后台产品风、不要"AI 味儿"——参考飞书/钉钉：侧边导航壳、发丝线分隔表格、状态徽章、tabular-nums 数字对齐、单一品牌蓝 `#2b54e8`（globals.css @theme）、无渐变无 emoji。老师端已按此重做（components/teacher/ 设计系统），学生端 Phase 5 统一到同一套设计

## 3. 技术栈与运行

```bash
cd web && npm run dev    # http://localhost:3000
npm run build            # 构建验证
npx prisma db seed       # 重置数据（幂等，清空后重灌）
npx prisma migrate dev   # schema 变更后迁移
python scripts/smoke_auth.py    # Playwright 冒烟测试（需 dev server 运行中）
python scripts/smoke_learn.py   # Phase 3 学生端全流程验收（自动重置 seed，需 dev server 运行中）
python scripts/smoke_teacher.py # Phase 4 老师端全流程验收（自动重置 seed，需 dev server 运行中）
```

- Next.js 16.3.1（App Router）+ TypeScript + Tailwind v4
- Prisma 7.9.1 + SQLite（`web/dev.db`，已在 .gitignore）
- 认证：jose 无状态 JWT + HttpOnly Cookie + bcryptjs + zod（官方指南模式，未用 next-auth）
- 演示账号：`teacher@demo.com` / `student@demo.com`（密码 demo1234），班级邀请码 `DEMO7A01`
- 数据重建：词库源在 `data/raw/`，构建脚本 `data/scripts/build_seed.py`（Python）

## 4. 关键文件地图

| 文件 | 作用 |
|---|---|
| `web/prisma/schema.prisma` | 13 张表（users/classes/class_members/words/word_lists/word_list_words/assignments/assignment_words/word_states/review_logs/student_plans/check_ins） |
| `web/prisma/seed.ts` | 幂等 seed（先清空再灌词库+演示数据） |
| `web/src/lib/prisma.ts` | PrismaClient 单例 + better-sqlite3 适配器 |
| `web/src/lib/session.ts` | createSession/getSession/deleteSession（JWT 7 天） |
| `web/src/lib/auth.ts` | DAL：getCurrentUser / requireUser / requireRole / requireOwnClass |
| `web/src/app/actions/auth.ts` | Server Actions：login / register / logout（zod 校验） |
| `web/src/types/domain.ts` | 联合类型：Role/WordStatus/QuestionType 等 |
| `web/src/app/login/page.tsx` | 登录+注册页（useActionState） |
| `web/src/app/dashboard/page.tsx` | 学生首页（今日新词/待复习/已斩 + 课课练进度，已真实化） |
| `web/src/app/teacher/page.tsx` | **Phase 4**：老师工作台（KPI/最近课课练/班级一览/快捷入口，见下方 Phase 4 条目） |
| `web/src/lib/fsrs.ts` | **Phase 3**：ts-fsrs 封装（卡片序列化/四档/自然日到期，`['1d']` 步长） |
| `web/src/server/word-state.ts` | **Phase 3**：状态机纯逻辑（completeNewWord/reviewWord/knock/restore，KNOCK_STREAK=3） |
| `web/src/server/queue.ts` | **Phase 3**：队列查询 getLearnQueue/getDueReviews/getTodaySummary + 确定性干扰项 buildOptions |
| `web/src/app/actions/learn.ts` | **Phase 3**：logAttempt/completeLearnWord/submitReview/knockWord/restoreWord；**Phase 4** 加 ACTIVE+班级成员服务端兜底（踩坑 19） |
| `web/src/components/learn-flow.tsx` | **Phase 3**：学习流（四选一+提示阶梯→例句→拼写重输，我认识跳过） |
| `web/src/components/review-flow.tsx` | **Phase 3**：复习流（四选一一次定档，自动斩提示） |
| `web/src/components/speak-button.tsx` | **Phase 3**：发音按钮（speechSynthesis 起步） |
| `web/src/components/word-row-actions.tsx` | **Phase 3**：词库页手动斩/恢复按钮（文案由 refresh 后 status 驱动） |
| `web/src/components/wordlist-select.tsx` | **Phase 3**：词库选择下拉（客户端组件，RSC 不能带事件处理器） |
| `web/src/app/learn/[assignmentId]/page.tsx` | **Phase 3**：学习页（越权校验：课课练必须属学生所在班级） |
| `web/src/app/review/page.tsx` | **Phase 3**：复习页 |
| `web/src/app/words/page.tsx` | **Phase 3**：词库页（状态筛选/词库浏览/分页） |
| `web/src/generated/prisma/` | Prisma 生成客户端（勿手改，改 schema 后 `npx prisma generate`） |
| `web/src/app/actions/teacher.ts` | **Phase 4**：班级/批量建号/发布/关闭重开延长期限 + queryWordlist 选词面板取词 |
| `web/src/server/progress.ts` | **Phase 4**：工作台 KPI/班级名单/课课练聚合/学生×词矩阵/薄弱词/学生详情查询 |
| `web/src/app/teacher/**` | **Phase 4**：layout（侧边壳+角色拦截）、工作台、classes、wordlists、assignments、progress、students/[studentId] |
| `web/src/components/teacher/**` | **Phase 4**：设计系统（ui.tsx 徽章/进度条/表格样式）、shell/nav、创建班级、批量建号、选词（localStorage 跨页传递 selection-store）、发布表单、行操作 |
| `web/scripts/smoke_teacher.py` | **Phase 4**：老师端全流程验收 35/35（自动重置 seed） |
| `web/src/app/(student)/layout.tsx` | **Phase 5**：学生端路由组布局（requireRole('STUDENT') + StudentShell 侧边壳），dashboard/review/words/learn 已移入此组（URL 不变） |
| `web/src/components/student/**` | **Phase 5**：学生端壳（nav-items/student-nav/student-shell，镜像老师端） |
| `web/src/components/ui.tsx` | **Phase 5**：共享 UI 原语重导出（转发 components/teacher/ui，避免学生端 import 语义含 teacher） |
| `web/src/server/student.ts` | **Phase 5**：学生端只读查询（S5 自学队列/S7 掌握总览/S9 统计/S10 错题本/S6 计划 + bumpCheckIn 自动打卡） |
| `web/src/app/actions/student.ts` | **Phase 5**：savePlan/makeupCheckIn/reReviewWrong |
| `web/src/app/(student)/self-study/**` | **Phase 5 S5**：自学目录 + 自学学习流（复用 LearnFlow，assignmentId=""） |
| `web/src/app/(student)/plan/page.tsx` | **Phase 5 S6**：学习计划（每日目标滑块 + 词库选择） |
| `web/src/app/(student)/stats/page.tsx` | **Phase 5 S9**：打卡统计（KPI/12 周热力/补签） |
| `web/src/app/(student)/wrong-book/page.tsx` | **Phase 5 S10**：错题本（累计答错≥3 且未斩，重新复习） |
| `web/src/components/{wrong-word-actions,plan-form,makeup-panel}.tsx` | **Phase 5**：错题本行操作 / 计划表单 / 补签面板（客户端组件） |
| `web/scripts/smoke_phase5.py` | **Phase 5**：学生扩展全流程验收 21/21（自动重置 seed） |
| `web/src/components/pronunciation.tsx` | **发音**：口音 Context/Provider + `sanitizeWord`/`audioUrl`（与 generate_audio.py 规则一致） |
| `web/src/components/accent-toggle.tsx` | **发音**：美音/英音分段开关（`data-testid=accent-toggle`） |
| `web/src/components/speak-button.tsx` | **发音**：mp3 优先 + 浏览器 TTS 回退（读口音 Context） |
| `data/scripts/generate_audio.py` | **发音**：edge-tts 批量生成两套 mp3（`--limit N` 试跑，断点续跑） |
| `web/scripts/smoke_pronunciation.py` | **发音**：切换+播放 URL 验收 7/7（自动重置 seed） |

## 5. 踩坑记录（务必遵守，详见 ASSETS.md §六）

1. **Next 16 `cookies()` 是 async**：`const store = await cookies()`
2. **Next 16 自动加密 Server Actions 写入的 Cookie**：手造 JWT 会被拒——任何登录态测试必须走真实浏览器（Playwright 脚本在 web/scripts/），不要用 curl 伪造 Cookie
3. **Prisma 7**：prisma.config.ts 管连接与 seed；`file:./dev.db` 相对 prisma.config.ts（web/）解析；SQLite 必须走 `@prisma/adapter-better-sqlite3`；schema 变更后 `npx prisma generate`
4. **SQLite 无 enum**：全部 String + TS 联合类型（domain.ts）
5. **SQLite 可空列唯一约束**：`""` 哨兵，勿用 null
6. 官方文档在 `web/node_modules/next/dist/docs/`（Next 16 自带），写不熟悉的 API 前先查
7. **ts-fsrs 装的是 v5.4.1**：`CardInput` 必须带 `learning_steps` 字段（5.4 新增，传 0 即可，schema 未持久化）；`Rating`/`State` 是环境枚举，成员类型是枚举本身——传给 `scheduler.next(..., grade)` 需 `as Grade` 转型；`state` 字段转 `as State`；`elapsed_days` 需按 `date_diff(now, lastReview, 'days')` 刷新；`fsrs()` 配置 `learning_steps:['1d'], relearning_steps:['1d'], enable_fuzz:false`
8. **Next 16 动态路由**：`params`/`searchParams` 都是 `Promise`，须 `await`（见 learn/review/words 页）
9. **Server Action 里调 revalidatePath 会刷新当前路由的 props**（Next 16 实测，smoke_learn 踩出）：每完成一词 refresh 就带回"剩余队列"，与 LearnFlow/ReviewFlow 本地 `index` 错位——隔一词取一词、最终越界渲染 null 整页挂起，完成页也会被父组件空状态替换。**学习/复习动作（completeLearnWord/submitReview）一律不 revalidate**（这些页动态渲染，导航即重新取数）；仅 knock/restoreWord revalidate `/words`（行更新需要）
10. **流程组件必须快照队列**：`const [queue] = useState(() => words)`，只认挂载时队列（重新进页面会重挂载取新队列）。防御第 9 条及任何 props 刷新
11. **路由刷新保留组件实例**：WordRowActions 若用 `done` 本地状态（"已斩/已恢复"确认文案），刷新后按钮永远停在确认文案、无法再点"恢复复习"——按钮文案由 refresh 后的 status 驱动，不要 done
12. **RSC 不能渲染带事件处理器的元素**：words 页内联 `<select onChange>` 直接 500（"Event handlers cannot be passed to Client Component props."）——已抽 `wordlist-select.tsx` 客户端组件；getDueReviews 并列 due 需加 `{id:'asc'}` tiebreak（SQLite 并列返回顺序不稳定）
13. **带本地状态的流程组件要防 props 刷新 + 同帧双击**：LearnFlow/ReviewFlow 挂载后只读队列快照（勿再读 words，含计数/进度条/完成页总数）；completeWord 与复习 answerQuiz 用 `useRef` 同步加锁（`pending`/`answer` 是渲染闭包，双击第二下仍读到旧值）；复习 `!res.ok` 要显示错误但保留"下一词"（不死锁）
14. **手动斩/恢复是整词语义**：knockWord/restoreWord 用 `updateMany` 作用于该词全部 WordState 行（knock 无行则创建自主学习行；restore 只恢复 KNOCKED 行）——修复词库浏览模式下"恢复复习"死胡同与"已斩"却仍在复习队列的假象
15. **函数组件不能跨服务器/客户端边界**：icon 函数作 props 传给客户端组件 → "Functions cannot be passed directly to Client Components"；'use client' 模块的导出（如数组）被服务器组件 import → Turbopack 报 `NAV_ITEMS.map is not a function`。解法：导航数据放无指令的纯数据模块 nav-items.ts，客户端按 key 映射图标
16. **嵌套 `<form>` 会破坏水合**：发布表单外层 form 内再放搜索 form，浏览器解析时自动闭合外层 → hydration mismatch 整树重建。内层改 div + 受控 input
17. **本地化日期文案不稳定**：Node 与浏览器对同一 `toLocaleString('zh-CN', …)` 输出可能不同（本机渲染 "9/20 20:00" 而非 "9月20日"），Playwright 断言按实际渲染文案写；服务器组件里的日期格式化不会水合报错（不参与客户端渲染），客户端组件里要避免
18. **词库页册/单元 key 不是一回事**：教材册的 tab key 是 `volume` 字段（'7a'），单元 key 才是 `listId`（'7a_u_starter-unit-1'）——用同一个 Map 存会全过滤掉；搜索表单必须带隐藏 volume/unit 字段，否则回车搜索丢上下文掉回考纲库
19. **关闭课课练必须服务端兜底**：/learn 页面的 ACTIVE 检查只在页面加载时生效，completeLearnWord/logAttempt 必须再查一次 `status:'ACTIVE'` + 班级成员，否则老师关闭后学生仍能继续提交
20. **平均进度不能按"开始即 100%"二元口径**：progress.ts 聚合用每学生已学词数/总词数取平均（1/12 学完的学生显示 8% 而非 100%）；状态查询要带 `wordId: { in: wordIds }` 防孤儿行污染聚合
21. **一词可有多行 WordState（每份课课练/自学各一行）**：Phase 5 的掌握总览/薄弱词/错题本都要按 wordId 跨行聚合——wrongCount 求和、status 取最高（KNOCKED>REVIEWING>LEARNING>NEW）；错题本还要排除已斩词（斩=已掌握，不再是"错题"）
22. **Prisma `include: { relation: false }` 非法**：include 只接受 true 或嵌套 select，不能传 false；要查关联子表就写独立查询
23. **Playwright 设置 React 受控 `<input type=range>`**：直接 `el.value=...` + dispatch input 不触发 onChange（React value tracker 拦截），需用原生 setter：`Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v)` 再 dispatch `input`
24. **自动打卡走学习动作副作用**：completeLearnWord/submitReview 成功后调 `bumpCheckIn`（upsert 当天 CheckIn，done+1/knocked+1，复用 `userId_date` 复合唯一键）；补签额度按月计（`isMakeup` + 当月 `date startsWith 'YYYY-MM'` 计数，上限 3），只允许补近 7 天且早于今天
25. **学生端壳用路由组而非逐页包裹**：`(student)/layout.tsx` 一次性做角色拦截 + StudentShell；把 dashboard/review/words/learn 移入 `(student)/` 时 URL 不变，但旧页面里自带的 `<main>`+header 要删掉（否则与壳的 `<main>` 嵌套）
26. **Playwright 读词头用 `textContent` 而非 `inner_text`**：听音辨义模式词头 `visibility:hidden`（对学生隐藏），`inner_text()` 对隐藏元素返回空串 → 测试 `fill('')` 导致拼写提交按钮 disabled。用 `el.textContent.trim()`（smoke_teacher 已修；smoke_learn 的 JS_NEXT_WORD 一直用 textContent 所以没踩）
27. **Secure cookie 在 HTTP 下丢登录态（Safari/WebKit 无 localhost 豁免）**：`session.ts` 曾用 `secure: NODE_ENV==='production'`——生产模式跑在 HTTP（局域网 `npm run start`）时，Chromium 有 localhost 豁免能发 cookie，**Safari/WebKit 不发 → 登录后打开课课练被弹回 /login**（手机端"点不动"的真凶）。已改为显式 `process.env.COOKIE_SECURE === 'true'`：HTTP 环境默认 false；部署 HTTPS 后再置 true。**生产服务器跑 HTTP 时务必保持 COOKIE_SECURE 未设/非 true**

## 6. Phase 3 实施清单与验收记录（已完成，归档）

**Phase 3 已拍板的规则**（2026-08-16，勿推翻）：

- **新学轮不走 FSRS 评分**：新学完成统一按 Good 进明日复习；答错只记 ReviewLog 流水（与"提示阶梯不判死"自洽）
- **复习流只考释义四选一**（+发音），拼写题新学专属；"一轮"=该词一次复习会话答对，连续 3 轮全对自动斩
- **"我认识"=跳过本轮→LEARNING→明日复习**，不直接斩（斩靠复习表现或手动，保证老师侧数据可信）
- **拼写答错→显示正确拼写+要求重输一遍**，重输对=过关记 1 次错
- 队列不做独立错题本插队（错词在 FSRS 短间隔内），错题本视图放 Phase 5；到期判定按自然日

1. **fsrs 封装**（`src/lib/fsrs.ts`）：ts-fsrs `createEmptyCard()` + `scheduler.repeat()`；作答映射 Again(答错)/Hard(慢答对)/Good(答对)/Easy(快答对)；卡片字段读写 WordState 的 fsrs* 列（schema 已备好：state/stability/difficulty/due/reps/lapses/scheduledDays/elapsedDays/lastReview）
2. **答题接口**（`src/app/actions/learn.ts`）：`submitAnswer({wordId, assignmentId, questionType, correct, durationMs})` → 写 ReviewLog → 更新 FSRS 卡片 → 状态机推进（NEW→LEARNING→REVIEWING→KNOCKED，streak/wrongCount）→ 返回下一题。核心伪代码见 docs/05 §8
3. **今日任务队列**：课课练新词（按截止时间排序）+ FSRS 到期复习词 + 错题本词，配比复习≈新词×1.5
4. **学习页**（`/learn/[assignmentId]`）：释义四选一卡片（错误提示阶梯：错→例句→英释→中释，不判死）、例句展示、拼写检测（输入框）、"我认识/跳过"按钮、发音按钮（`speechSynthesis`）
5. **复习页**（`/review`）：FSRS 到期词队列，四档作答
6. **手动斩/恢复**：`POST /api/words/[id]/knock`（或 Server Action）
7. **我的词库页**（`/words`）：按状态筛选（未掌握/已斩/全部）、词库浏览（考纲/教材单元）
8. 验收：Playwright 全流程——学生登录 → 完成 Starter Unit 1 演示课课练 12 词 → 已斩/待复习数字变化 → 老师端可见状态

**Phase 3 实施状态**（2026-08-16）：清单 1~7 全部实现，**Playwright 全流程验收 `web/scripts/smoke_learn.py` 47/47 通过**（自动重置 seed，可重复跑；`npm run build` 通过）。验收发现并修复的真 bug（revalidatePath 刷新竞态打乱词序+挂起、/words 页 RSC 事件处理器 500、WordRowActions done 状态卡死按钮、复习答对错位、手动斩/恢复整词语义等），详见 §5 踩坑 9~14。剩余低优先级已知问题见 §10。

验收流程：学生登录 → dashboard（新词 12/待复习 3/已斩 0）→ 12 词学习（每词点错一次验证提示阶梯、拼写先错再重输、1 词"我认识"跳过）→ 完成页 → dashboard（0/3/0，12/12 词）→ /review 按词头分发（a 答对→自动斩、ability 答错→回退、able 答对不斩）→ dashboard（0/0/1）→ /words 手动斩+恢复 → dashboard（0/1/1）→ DB 终态断言（a=KNOCKED streak3 / ability=LEARNING wrongCount1 / able=REVIEWING streak1 / 11 新学词明日 0 点到期 / ReviewLog 流水 / 无 JS 错误）。

注：早先记录"复习后 dashboard 待复习 2"与实现不符——答对复习词按 FSRS 排到 9~14 天后、答错按 relearning '1d' 排到明天，均离开今日队列，实际待复习 0。

关键 DOM 锚点（已埋）：选项按钮 `data-correct="true|false"`、提示区 `data-hint="example|en-definition"`、拼写揭示 `data-correct-spelling`、复习结果 `data-result="correct|wrong|error"`

---

## 7. Phase 4 验收记录（2026-08-16）

**验收流程**（`web/scripts/smoke_teacher.py`，35/35 通过，自动重置 seed 可重复跑）：

老师登录 → 工作台（侧边导航/KPI/最近课课练）→ 建班"验收测试班"（6 位邀请码）→ 批量建号 张三/李四 → 词库页 7a Starter Unit 1 勾选 2 词 → 悬浮条计数 → 去发布自动带入 → 发布（截止 9/10）→ 张三登录学习 2 词 + /words 手动斩 → 老师看完成度矩阵（张三"全部已斩"、李四"未开始"红色高亮、薄弱词 2 行、逐词下钻详情）→ 关闭（两步确认）→ 重开 → 延期至 9/20 → DB 终态断言（班级/成员 2/词集快照 2 词/张三 2 词 KNOCKED/李四 0 记录/状态 ACTIVE）。

code-reviewer 复审发现并修复 4 Major：平均进度二元口径、关闭后服务端兜底、批量建号越权拉人、搜索丢上下文（详见 §5 踩坑 15~20）。

**Phase 4 关键 DOM 锚点**：`data-testid` 系列——class-name-input/new-invite-code/student-rows/batch-result/volume-7a/unit-*/selection-count/go-publish/assign-title/assign-class/assign-due/publish-btn/publish-selected-count/assignment-table/student-matrix/matrix-*/weak-words/student-word-table/toggle-*/extend-input-*。

## 8. 数据包流转（考纲库数据录入）

**流程**：`ai_generate.py`（DeepSeek 批量生成例句/英释草案）→ `export_review_package.py`（导出 Excel 数据包）→ 辅导老师线下审核（只改 音标/词性/释义/例句/英释/备注 列）→ `import_reviewed.py`（回导 words.json）→ `npx prisma db seed` 重新灌库。

- 三个脚本在 `data/scripts/`（Python，stdlib + openpyxl），用法见各自 docstring
- ai_generate 需要环境变量 `DEEPSEEK_API_KEY`（DeepSeek 已定，未配 key）；每批 20 词落盘断点续跑；生成只填 exampleEn/Cn/enDefinition，过审标志保持 false
- 数据包：`data/exports/review_package_<日期>.xlsx`，三表（说明/考纲库 2219 词/教材库非考纲词 745 行，一词只出现一次）；已有 12 演示词例句（Starter Unit 1）并标记过审
- 回导规则：非空才覆盖；例句非空 → exampleReviewed=true；按 id/word 匹配
- Word 表 2026-08-16 新增 `enDefinition`（英释）+ `exampleReviewed` 字段（migration: add_en_definition）

## 9. 词条字段现状（Word 表已灌库）

`word / phoneticUs / phoneticUk / translation / pos / exampleEn / exampleCn / enDefinition / exampleReviewed / frequency / isPhrase / inKaogang / inTextbook`
多词短语 `isPhrase=true`（不做拼写检测）。75 词待人工补全清单在 `data/seed/manual_fill.txt`。

**例句/英释填充情况（2026-08-16，方案①）**：
- **考纲词 2219/2219 已有例句+英释（100%）**，用子代理分片并行 AI 生成（`data/seed/gen/output/chunk_*.jsonl`，15 片 × 150 词，合并脚本 `data/scripts/merge_examples.py`），严格初中水平（例句 6-12 词、校园/生活场景、英释用更简单英语），`exampleReviewed=false`（AI 草案，待人工审核，可走 export_review_package 流转）
- **非考纲词（教材专有名词/书名/低频词）不生成例句**（用户拍板，避免初中生被生僻词淹没；其例句字段为空，提示阶梯自动降级）
- 12 个演示词例句保持原有（未在生成范围）
- 生成记录：15 个输入分片 + 15 个输出 JSONL 保留在 `data/seed/gen/`（可复跑/审计）

## 10. 已知问题（低优先级，待后续会话处理）

1. **/words 词库浏览模式的分页与筛选顺序错误**（words/page.tsx 浏览分支）：先 `take/skip` 分页再按状态筛选，第 51+ 位置的匹配词永远翻不到（"该筛选下没有单词"）。修法：按 tab 在查询里过滤（join wordStates）或分页后再过滤
2. **复习干扰池非确定性**（queue.ts getDueReviews）：考纲干扰池查询无 `orderBy`，`buildOptions` 的"确定性选取"依赖 SQLite rowid 顺序。加 `orderBy: { word: 'asc' }` 即稳
3. **restoreWord 只更新 fsrsDue 不更新 nextReviewAt**：nextReviewAt 目前无人读取，要么同步要么考虑删列
4. **smoke_learn.py 跨午夜边界**：学习段跑过 0 点后复习队列会多出 12 个词（due=明日 0 点），脚本第 3 词循环会 fail——罕见，脚本 docstring 已注明
5. **复习流数据竞态**：复习页加载后若词在别处被斩/状态变更，submitReview 返回错误横幅（已不锁死，见踩坑 13）；多标签页同时学习同一词仅靠 upsert update:{} 幂等，无并发冲突检测
6. **学生端视觉未升级**：Phase 4 只重做了老师端（侧边壳+设计系统在 components/teacher/），学生端仍是 Phase 3 的居中卡片风。设计 tokens（brand 蓝）已在 globals.css 全局可用，Phase 5 可顺手统一
7. **老师端选词面板每次进页查 50 词**：queryWordlist 分页无本地缓存，翻页有少量抖动；考纲库 2219 词全选靠"整词库发布"模式。勾选状态翻页保留（组件内 Set 按 wordId 存），但刷新发布页会丢失（词库页勾选走 localStorage，发布页挂载时一次性带入，属预期）

## 11. 下一步（Phase 6 打磨）

剩余需求：S8 个人资料库（按学期查看课课练完成度/斩词数/正确率）、C3 纯文字模式（对抗认图不认词，全局开关）、薄弱词诊断（7 日错误率>40%）、演示数据扩充、部署说明。

待决策：①考纲词例句已 AI 生成（子代理分片，无需 DEEPSEEK key，见 §9），是否走 `export_review_package.py` 导出数据包给辅导老师人工审核 ②edge-tts 全量音频已生成完毕（6574 mp3，见 §2-6），可在此基础上做「听音辨义」题型

## 12. Phase 5 验收记录（2026-08-16）

**验收流程**（`web/scripts/smoke_phase5.py`，21/21 通过，自动重置 seed 可重复跑）：

学生登录 → S5 `/self-study` 目录（考纲库+教材分册）→ `/self-study/7a_u_starter-unit-1` 学 1 词（我认识跳过）→ 写自学 WordState（assignmentId=""）→ S6 `/plan` 滑块调 25 → 保存 → dashboard 显示"每日目标 25 词" → S7 `/words` 掌握总览条 + 薄弱词 tab → S9 `/stats` KPI/热力/今日已打卡/补签 → S10 `/wrong-book` 列出 wrongCount≥3 词 → 重新复习 → DB 终态 REVIEWING。

已交付：
- **S5 自学选词**：`/self-study` + `/self-study/[listId]`，复用 LearnFlow（assignmentId=""=自主学习域）
- **S6 学习计划**：`/plan`（每日目标滑块 5-50 + 可选词库），单活动计划 upsert
- **S7 掌握状态视图**：`/words` 掌握总览条 + 薄弱词 tab；dashboard 掌握状态卡片
- **S9 打卡统计**：`/stats`，学习动作自动打卡 + 12 周热力 + 连续天数 + 有限补签（3/月）
- **S10 错题本**：`/wrong-book`，累计答错≥3 且未斩，重新复习置回 REVIEWING 立即到期
- **视觉统一**：StudentShell 侧边壳 + 品牌蓝，学生页全部移入 `(student)/` 路由组

Schema 变更：CheckIn 加 `isMakeup`（迁移 `add_checkin_makeup`）。既有验收复跑：smoke_learn 47/47、smoke_teacher 35/35 全通过（无回归）。

## 13. 学习体验增强（2026-08-16）

- **P0 自学计划跳转入口**：dashboard 计划区固定「开始自学」（计划选了词库→跳该词库 `/self-study/[listId]`，没选→跳 `/self-study` 目录）；`/plan` 页加「去学习」按钮（`data-testid=plan-learn-entry / plan-goto-learn`）
- **P1 词典模式（考纲库）**：A-Z 字母索引 + 搜索框（`wordlist-search.tsx`，保留 listId/status 上下文）+ **每字母「已斩/总数」进度**（点字母一眼看哪些没学，如 `A 80/123`）+ 考纲库**严格字母序**（词典序，先比第 2 个字母；教材库保持册→单元序）。搜索/字母筛选时按 `word asc`，分页保留 q/letter
- **P1 听音辨义题型**：学习流隔一词（奇数下标）用听音辨义——词头 `visibility:hidden`（防认字）、自动尝试播放 mp3（被拦截则点 🔊 播放发音）、答错后显示单词再走提示阶梯；`questionType=SOUND` 记流水
- 回归：smoke_learn 47/47、smoke_teacher 35/35、smoke_phase5 21/21

## 14. 学习体验增强·第二批（2026-08-16）

- **纯文字模式（C3）**：侧边栏「纯文字」开关（`components/text-only-toggle.tsx`，localStorage `textOnly`），开启后学习/复习流强制释义四选一（关闭听音辨义）、emoji 换文字（发音/✓）；对抗"认图不认词"
- **复习时间可视化（遗忘曲线显性化）**：`/words` 每行显示「下次复习：今天/明天/N天后/日期」（`lib/due.ts formatDue`）；新增 `/review-plan` 复习计划页——FSRS 到期词按「今天/明天/3天内/本周/更久」分桶（`server/student.ts getReviewPlan`）
- **三色熟练度**：`/words` 与 `/wordbook` 每词圆点（绿=已斩或 REVIEWING>3天、黄=复习中、红=错题本 wrongCount≥3、灰=未学），点开显示近 3 次作答 + 下次复习 + 加推复习（`components/proficiency-dot.tsx`，数据 `getRecentAttempts`）
- **生词本**：新表 `WordbookItem`（人×词唯一，迁移 `add_wordbook`）；`toggleFavorite` 星标收藏（☆/★，`components/favorite-star.tsx`）；`/wordbook` 页列收藏词+熟练度+下次复习+去复习；与错题本（自动收录）分开
- 导航新增「复习计划」「生词本」
- 回归：smoke_learn 47/47、smoke_teacher 35/35、smoke_phase5 21/21、smoke_pronunciation 7/7
- 新坑：①`formatDue` 不能定义在 'use client' 组件里被服务端组件调用（Next 报错），抽到 `lib/due.ts` ②seed 清理需加 `wordbookItem.deleteMany()`（外键约束）③smoke_learn 词头读取改 textContent（同踩坑 26）

## 15. 手机端：PWA + 老师输入单词发布（2026-08-16）

- **PWA（路线 B，学生端手机为主）**：`app/manifest.ts`（name/图标/standalone/主题色 #2b54e8）、`public/sw.js`（缓存 _next/ 静态 + 图标 + 发音 mp3，页面/API 走网络保新鲜）、`components/pwa-register.tsx`（根布局注册）；图标 `public/icons/icon-{192,512}.png`（`data/scripts/make_icons.py` 生成，品牌蓝圆角+斩痕）。手机浏览器"添加到主屏幕"即可全屏使用
- **老师端输入单词发布（T3 增强）**：发布表单（自由选词模式）新增"输入单词添加"面板（`components/teacher/word-input-add.tsx`）——输入词精确命中直接加入；不在词库则提示 + **相近词建议**（`searchWordsForPublish`：前缀→包含→Levenshtein 编辑距离模糊匹配，SQLite LIKE 天然 ASCII 大小写不敏感）；点建议即换用该词；发布时并入 selected wordIds 一起发布
- 回归：smoke_teacher 35/35、smoke_learn 47/47、smoke_phase5 21/21
- 提醒：WordInputAdd 用 div+受控 input（外层是发布 form，嵌套 form 破坏水合——踩坑 16 实锤再犯）

## 16. 计划直达"今日过关"（/study，2026-08-16）

- **问题**：设置计划后仍要跳转选词，学生多一步。
- **方案**：`/study` 今日过关页——按活动计划自动取词：计划选了词库→该词库未学词；没选→考纲词（字母序）；**上限=每日目标词数**（如 50），直接进百词斩式学习流（释义四选一+提示阶梯+拼写+听音辨义交替+我认识跳过），不再选词。
- 入口：dashboard 计划区「开始今日过关」+ `/plan` 页「开始今日过关」，均指向 `/study`（`getPlanSession` 服务端查询）。学完自动打卡（bumpCheckIn）、新词明日到期。
- 回归：smoke_phase5 21/21、smoke_learn 47/47、smoke_teacher 35/35

## 17. 手机沉浸式 + 斩词音效（2026-08-16）

- **沉浸式全屏（像百词斩）**：学习会话页（`/study`、`/learn/[assignmentId]`、`/self-study/[listId]`）移入 `(student-focus)/` 路由组，独立布局——无侧边导航、无顶栏导航，只有顶部一条细品牌条 + 「退出本次过关」；`/self-study` 目录页、`/review` 等仍在 `(student)/` 壳内
- **斩词音效**：`lib/sound.ts` WebAudio 合成（无需音频文件）——复习斩词瞬间轻快上行音、整组完成祝贺音、手动斩成功音；失败静默不影响功能
- 移动端交互已用 iPhone 视口模拟验证正常（登录/口音切换/选答案/手动斩均响应，无 JS 错误）；用户真机若无法交互优先硬刷新/清缓存（局域网 http 无 PWA 安装，SW 不生效）
- 回归：smoke_learn 47/47、smoke_phase5 21/21、smoke_teacher 35/35

## 18. 剩余功能批（2026-08-16）

- **老师打卡排名** `/teacher/ranking`（导航新增）：班级学生按 打开天数（CheckIn 行数）/ 打卡单词总数（doneCount 和）/ 完成情况（已斩去重词数）三指标升降序，点表头切换；班级下拉用客户端组件（RSC 不能带 onChange，踩坑 12）
- **顽固词池**：完成度三级页新增——班级课课练 7 日错误率 >40% 的词（`getStubbornWords`），**一键转复习任务**（`publishStubbornReview` 把这批词发布成新课课练，已测 6 词创建成功）
- **S8 个人资料库** `/archive`（学生导航新增）：按学期分组看每份课课练 完成度/已斩词数/正确率（ReviewLog 统计）
- **部署说明** `docs/DEPLOY.md`：构建/启动、环境变量（COOKIE_SECURE 仅在 HTTPS 置 true）、Caddy/Nginx + HTTPS、验证清单、备份、局域网体验、常见问题
- **演示数据扩充**：seed 新增演示学生近 5 天打卡（排名/统计有数）+ Starter Unit 1 作答流水 30 条（6 词错误率 67% → 顽固词池有数；普通词 0%）
- 回归：smoke_learn 47/47、smoke_teacher 35/35、smoke_phase5 21/21
## §19 学习流对标百词斩（打乱字母拼写 + 答错读例句 + 我认识直接斩）
- **拼写题交互改版** components/learn-flow.tsx：SPELL 阶段从「输入框打字」改为下方单字母块池，点一下上去一个（data-spell-letter）；填满自动判分（judgeSpell，长度等于单词长度即触发），全对→completeWord，错→playChime(error) + 高亮错误（data-spell-wrong）
- **看答案/重拼**：拼错后点「看答案」揭示正确拼写（data-correct-spelling）并重新打乱字母块要求重拼一遍；重拼期间不提示
- **答错自动朗读例句**：answerQuiz 在 hintLevel===0 答错时 speakTts(word.exampleEn, accent) 自动读例句（美/英音随 accent）
- **我认识直接斩**：选词界面新增「我认识」按钮 → 弹出「跳过本轮 / 我认识，直接斩」；「直接斩」走新 learnKnock（app/actions/learn.ts，upsert WordState=KNOCKED + bumpCheckIn(done:1,knocked:1)），不经过 FSRS 排程
- **音效** lib/sound.ts 新增 error 三角波下滑音（G4→E4）；拼对/斩词仍用 knock/done 音
- 新增 action：learnKnock；数据属性：data-spell-letter / data-spell-slot / data-spell-slot-empty / data-spell-wrong / data-spell-reveal / data-correct-spelling
- 回归：smoke_learn 47/47、smoke_teacher 35/35、smoke_phase5 20/20、smoke_pronunciation 7/7（「我认识直接斩」已验 hello→KNOCKED）
## §20 阿里 OCR 全量审查 + 修复 + 移动端 UI 升级（commit 1f65d4e）
- **审查工具**：本机全局 @alibaba-group/open-code-review（CLI 名 ocr），已配置 provider=deepseek + 用户提供的 api_key（存于 ~/.opencodereview/config.json）；ocr scan --repo web 扫 102 文件，完整报告见根目录 ocr_scan_report.txt（230KB，含 Top Issues / Module Hotspots / Cross-Cutting / Quick Wins）
- **已修安全**：getLearnQueue + submitReview 补 ensureActiveMembership 归属校验（防越权/关闭后作答）；makeupCheckIn 反向校验拒绝 2026-02-31 类非法日期
- **已修正确性**：archive 学期分组（原 semesterOf(r.dueDate ?? r.className ? … : …) 三元恒真，全部词归入当前学期）改 semesterOf(r.dueDate ?? r.createdAt) + 标准学年上下学期；words 词库浏览状态筛选下沉到查询层（原在分页后 filter，翻页总数错乱/跨页漏词）；formatDue + dotLevel 日期 NaN 防护；userName.slice(0,1) 空指针防护；class-roster grade 0 判空
- **已修结构**：schema 补 4 索引（classes.teacherId / class_members.studentId / assignments.classId / assignments.wordListId）→ 迁移 20260816155126；清理 word-state.ts 死代码（completeNewWord/knock/restore 无人调用）；prisma 移入 devDependencies；新增 .env.example 并解 gitignore
- **UI 升级**：学生端移动端底部标签栏（首页/复习/词库/自学 + 「更多」抽屉，10 功能全可达）+ 教师端底部标签栏 6 入口；内容区移动端加 pb-24 防遮挡；保持品牌蓝 #2b54e8 + 白
- **未修（已评估，大改或低风险收益，留待后续）**：全局错误边界/优雅降级、定时器与 AudioContext 清理、PWA 离线导航回退、N+1 查询（progress.ts / batchCreateStudents / teacher 首页）、路由常量化 lib/routes.ts、客户端 action 返回值处理、表单双击竞态、restore 后 FSRS 字段残留
- 回归：smoke_learn 47/47、smoke_teacher 35/35、smoke_phase5 20/20（smoke_pronunciation 本轮未跑——未动发音相关代码）
