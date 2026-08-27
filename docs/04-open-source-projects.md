# 开源项目资产清单

GitHub 开源"背单词 / 英语学习"项目调研。用于：架构参考、算法复用、词库数据复用、UI 借鉴。
调研日期：2026-08-16（Star 数为当日实测，约数）

---

## 1. 百词斩风格 / 中文语境背单词应用

| 项目 | Star | 技术栈 | 核心功能 | 可借鉴点 |
|---|---|---|---|---|
| [RealKai42/qwerty-learner](https://github.com/RealKai42/qwerty-learner) | ~22.8k | React+TS+Vite+Tailwind+Tauri | "打字背单词"、音标发音、默写模式、统计；**内置中考/高考/人教 3-9 年级词库** | 词库体系直接对标；React 词库数据结构（ts 文件+社区 PR 扩充）；打字输入式答题交互 |
| [YYDYPL/English_Word_Helper](https://github.com/YYDYPL/English_Word_Helper) | 新 | **Next.js 16+Prisma+SQLite+Tailwind v4+Docker** | 三档自评、SM-2 间隔复习、番茄钟、复习计划（7/14/30/60/90天）、统计与 7 日记忆曲线、打卡 | **与目标项目 90% 重合**：Next.js 全栈+SQLite 单文件+SM-2 纯函数模块+打卡统计闭环，架构可照搬，换词库即可起步 |
| [charlie-cao/WordMaster](https://github.com/charlie-cao/WordMaster) | 新 | Next.js 14+MongoDB+Zustand+NextAuth+shadcn/ui | 艾宾浩斯复习（1/3/7/15/30天+答对延长答错缩短）、游戏化（连击/徽章/每日挑战）、卡片/测验/听力多模式、Recharts 图表 | 游戏化激励体系适合初中生；固定间隔 SRS 实现简单 |
| [Freakz2z/Muse](https://github.com/Freakz2z/Muse) | 8 | Electron+React+Zustand+IndexedDB | AI 生成计划、SM-2、AI 词义/例句/记忆技巧分析 | AI 与 SRS 结合架构参考 |
| [lizliz404/pep-words](https://github.com/lizliz404/pep-words) | 0 | React 19+Vite+Tailwind 4 | **人教 PEP 小学/初中词库学习站**：查词/浏览/收藏/卡片复习/小测验 | `src/data/middle_school.json` 初中词库 + 卡片测验 UI，前端直接可抄 |
| [a1154956809/WeChat-applets](https://github.com/a1154956809/WeChat-applets)（小鸡单词） | 低 | 微信小程序 | 仿墨墨背单词：记忆曲线每日计划、权重调度（忘记降权优先复习）、词汇量排名 | 墨墨风格权重调度算法思路 |

## 2. 间隔重复（SRS）算法与系统实现

| 项目 | Star | 技术栈 | 核心功能 | 可借鉴点 |
|---|---|---|---|---|
| [ankitects/anki](https://github.com/ankitects/anki) | ~29.8k | Rust+Python+TS+Qt | 最知名开源间隔重复软件；FSRS 内建 | 行业标准：卡片/复习数据模型、调度状态机设计参考；不抄代码 |
| [open-spaced-repetition/ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | 757 | **TypeScript** | **FSRS v6 官方 TS 实现**：createEmptyCard/fsrs/scheduler.repeat/next，四档评分（Again/Hard/Good/Easy），支持参数优化 | **直接复用**：npm 安装即用，与 Next.js 同栈，不用手写调度算法 |
| [open-spaced-repetition/free-spaced-repetition-scheduler](https://github.com/open-spaced-repetition/free-spaced-repetition-scheduler) | 文档 | 文档 | FSRS 算法规范（DSR 记忆模型、21 参数、各语言实现目录） | 理解算法原理的第一手资料 |
| [open-spaced-repetition/fsrs-rs](https://github.com/open-spaced-repetition/fsrs-rs) | 高 | Rust | FSRS 官方 Rust 实现 + 优化器 | 算法权威参考 |
| [open-spaced-repetition/py-fsrs](https://github.com/open-spaced-repetition/py-fsrs) | 中 | Python | FSRS Python 实现 | 若后端数据分析用 Python 可用 |
| [Bahm/spaced-learning](https://github.com/Bahm/spaced-learning) | 0 | React 19+Vite+**ts-fsrs v5**+Dexie+PWA | FSRS 驱动闪卡应用 | **ts-fsrs 集成范例 + 分层架构范本**（domain 纯函数层/db 层/UI 薄壳，便于单测） |
| [DavidMiserak/GoCard](https://github.com/DavidMiserak/GoCard) | 中 | Go+Markdown | 文件式 SRS、增强版 SM-2（1-5 分） | SM-2 增强版实现对照 |
| [M-Awwab-Khan/neuropace](https://github.com/M-Awwab-Khan/neuropace) | 3 | **Next.js App Router+Tailwind+shadcn+Postgres+Clerk** | SM2+优先队列调度、卡组闪卡 CRUD、JSON/CSV 批量导入、翻转动画 | Next.js 全栈 SRS 完整参考；**批量导入词库交互设计** |
| [jamezmca/spaced-repetition-in-javascript](https://github.com/jamezmca/spaced-repetition-in-javascript) | 低 | 纯 JS+CSV | 最简 SM-2 教学级实现 | 100 行读懂核心逻辑 |

## 3. 单词卡 / 记忆卡 Web 应用

| 项目 | Star | 技术栈 | 核心功能 | 可借鉴点 |
|---|---|---|---|---|
| [cameronmcginley/ai-srs](https://github.com/cameronmcginley/ai-srs) | 低 | **Next.js 16+Supabase/PostgreSQL** | 9 阶段 SRS（Apprentice→Guru→Burned）、AI 批改、CSV/JSON 导入、**完整 Anki(.apkg) 导出**、活动热力图 | 阶段制分级 SRS+热力图打卡；Anki 导出互操作 |
| [Algoace1403/reactendtermproject](https://github.com/Algoace1403/reactendtermproject)（StudyLoop） | 低 | React 19+Firebase+Gemini | SM-2、AI 从讲义生成卡片、翻转动画、4 档评分、streak 热力图 | 4 档评分交互+streak 展示 |
| [ajktown/wordnote](https://github.com/ajktown/wordnote) | 中 | Next.js+MUI+Recoil | 单词卡创建/管理/复习平台 | Next.js 单词平台工程结构 |
| [zhuangyq008/ai-eword-learning](https://github.com/zhuangyq008/ai-eword-learning) | 低 | Next.js+TS+FastAPI+AWS | AI 生成音标/中文含义/例句+翻译、语音朗读 | AI 生成词条字段的流水线设计 |
| [svlandeg/lexikon](https://github.com/svlandeg/lexikon) | 低 | Python/Kivy | **图片与目标语言词配对匹配** | 图词配对玩法（看图选词变体） |
| [DavidHuji/vocabulary_associator](https://github.com/DavidHuji/vocabulary_associator) | 低 | Python | 声音匹配+GPT-3 生成易可视化例句 | 图词联想理论来源，启发 AI 配图 |

## 4. 词汇学习数据与 API 项目（词库/词典）

| 项目 | Star | 数据规模 | 数据字段 | 可借鉴点 |
|---|---|---|---|---|
| [skywind3000/ECDICT](https://github.com/skywind3000/ECDICT) | 8.1k | 76 万词条 | word/phonetic/translation/pos/collins/oxford/**tag(中考/高考/四级)**/bnc/frq/exchange | **数据层首选**：MIT 可商用，zk 标签筛初中核心词，词频做难度分级 |
| [RealKai42/dict](https://github.com/RealKai42/dict) | 1 | 81 词库（有道爬取），**含人教初高中分册** | headWord/trans/usphone/ukphone/例句+翻译/短语/近义词/同根词/真题 | **按教材分册初中词库+完整字段**，百词斩式卡片数据模型最佳蓝本（个人学习用途） |
| [KyleBing/english-vocabulary](https://github.com/KyleBing/english-vocabulary) | 1.8k | 5.4 万词，初中 3223 | JSON 含音标与例句（json-sentence 版） | 初中通用词库+例句结构；无明确许可需谨慎 |
| [lyc8503/baicizhan-word-meaning-API](https://github.com/lyc8503/baicizhan-word-meaning-API) | 160 | 10.9k 条 | word/accent/mean_cn/mean_en/sentence/例句翻译/词源/音节 | **百词斩同款字段结构样本**，字段模型直接模仿（版权受限，仅个人学习） |
| [suyu610/parseZpk](https://github.com/suyu610/parseZpk) | 中 | 百词斩词包解析 | 提取配图 png/例句图/双解 JSON | 了解百词斩图库组织结构（版权受限） |
| [Tofu-Xx/dictionary](https://github.com/Tofu-Xx/dictionary) | 中 | 10 万词（LLM 生成） | 每词 2 张 **SVG 单词卡**、句式+翻译、45 词本 | LLM 批量生成图形化单词卡思路 |
| [simp-lee/isdict-api](https://github.com/simp-lee/isdict-api) | 低 | 71.5 万词 | CEFR A1-C2/牛津3000/IPA/26万中文翻译/双语例句 | CEFR 分级筛词 |
| [cellgit/dict_en](https://github.com/cellgit/dict_en) | - | RealKai42/dict 同源副本 | 同 RealKai42/dict | 备用源 |

## 5. 在线题库 / 测验类学习项目

| 项目 | Star | 技术栈 | 核心功能 | 可借鉴点 |
|---|---|---|---|---|
| [mindskip/xzs](https://github.com/mindskip/xzs)（学之思） | 3.9k | Java+Vue+小程序+Docker | 题库管理（单选/多选/判断/填空）、试卷、**错题本（答错自动收录）**、考试记录 | 错题本+答题流完整实现；中文教育产品化题库结构 |
| [Refloow/Exam-Quiz-Test](https://github.com/Refloow/Exam-Quiz-Test) | 中 | 单 HTML | 纯前端测验：随机题序答案序、即时错误反馈、百分比计分 | 轻量测验交互直接复刻到单词测验 |
| [ShishirShekhar/OnlineProctoringSystem](https://github.com/ShishirShekhar/OnlineProctoringSystem) | 低 | React/Next.js+Express+MongoDB+JWT | 在线 MCQ 考试、自动批改、cron 评估 | Next.js 全栈考试流程参考 |

## 6. Top 5 最值得参考（推荐阅读顺序）

| # | 项目 | 理由 |
|---|---|---|
| 1 | [YYDYPL/English_Word_Helper](https://github.com/YYDYPL/English_Word_Helper) | 架构与目标项目 90% 重合（Next.js+Prisma+SQLite+SM-2+打卡统计），直接改词库即可起步 |
| 2 | [open-spaced-repetition/ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | FSRS v6 官方 TS 实现，npm 直装、API 极简，免手写调度算法，复习质量优于传统 SM-2 |
| 3 | [RealKai42/qwerty-learner](https://github.com/RealKai42/qwerty-learner) | 22.8k★ 中文背单词标杆，词库体系（中考/人教分册）与目标一致 |
| 4 | [skywind3000/ECDICT](https://github.com/skywind3000/ECDICT) | 数据层基石：MIT 可商用 + 中考标签 + 词频 |
| 5 | [lyc8503/baicizhan-word-meaning-API](https://github.com/lyc8503/baicizhan-word-meaning-API) | 百词斩同款词条字段样本，字段模型最佳蓝本（仅参考，不可商用） |

## 7. 许可红线

- ✅ 可商用：ECDICT（MIT）、qwerty-learner（MIT）
- ⚠️ 仅个人学习研究：RealKai42/dict、baicizhan-word-meaning-API、parseZpk（爬取第三方数据）
- ⚠️ 需署名/同许可：Open Dictionary 等 Wiktionary 衍生数据（CC BY-SA）
- ⚠️ 无明确许可：english-vocabulary 等，商用需确认
