# 资产目录（Assets Catalog）

面向英语老师的初中英语课课练背单词系统 — 调研资产与项目文档总索引。
更新日期：2026-08-16

---

## 一、项目一句话

老师按课堂（课课练）从词库选词发给学生，学生参考百词斩的图词联想流程背单词、过关、复习；系统记录每个学生每学期每个单词的掌握状态，老师实时可见"背了没有、掌握度多少"。

> **新会话请先读 [HANDOFF.md](HANDOFF.md)** —— 进度、决策、踩坑、下一步清单都在里面。

## 二、已确认的关键决策

| 决策项 | 结论 |
|---|---|
| 词汇库组织 | **双词库**：①浙江中考考纲库（约1600-1800词）②人教版《新目标》教材单元词库（5册、按 Unit 组织），两库共享词条实体、多对多关联 |
| 学习形态 | 简化图词联想：释义四选一 + 发音 + 例句 + 拼写检测 + 轻量图示；提供"纯文字/裸背"模式对抗认图不认词 |
| 技术栈 | Next.js 全栈（App Router + TypeScript + Prisma + SQLite，演示期单文件数据库） |
| 部署 | 先本地跑通演示版，账号体系按正式设计（老师注册 + 班级邀请码） |
| 间隔重复 | 直接用 ts-fsrs（FSRS v6 官方 TypeScript 实现），不手写 SM-2 |
| 发音 | 演示期浏览器 Web Speech API；正式化用 edge-tts 批量预生成 mp3 |

## 三、文档索引

| 文档 | 内容 | 状态 |
|---|---|---|
| [docs/01-requirements.md](docs/01-requirements.md) | 需求规格：用户角色、功能清单（P0/P1/P2）、双词库需求、开课斩.txt 补充需求 | ✅ 已建 |
| [docs/02-baicizhan-analysis.md](docs/02-baicizhan-analysis.md) | 百词斩产品功能拆解：斩/过/复习机制、计划、统计、激励，Top 10 可借鉴机制，避坑清单 | ✅ 已建 |
| [docs/03-vocabulary-data.md](docs/03-vocabulary-data.md) | 词汇数据资源：考纲库与单元库的数据来源、格式、版权评估、获取路径、发音方案 | ✅ 已建 |
| [docs/04-open-source-projects.md](docs/04-open-source-projects.md) | GitHub 开源项目清单：背单词应用、SRS 算法实现、词库数据、测验题库，Top 5 推荐 | ✅ 已建 |
| [docs/05-architecture.md](docs/05-architecture.md) | 架构设计：技术栈、目录结构、数据模型、单词状态机、页面路由、分阶段实施计划 | ✅ 已建 |
| [docs/06-data-verification.md](docs/06-data-verification.md) | Phase 1 数据工程报告：双词库 seed 产物、质量校验、关键发现（PDF扫描版/2024新版教材结构） | ✅ 已建 |

## 四、关键外部资源速览（详见各文档）

### 数据源（构建双词库用）
- **考纲库骨架**：教育部《义务教育英语课程标准（2022年版）》附录词汇表（1600词，官方PDF，无版权障碍）→ [PDF](http://zy.gdedu.gov.cn/studio/uploads/course/2022/12/17/16712833875223.pdf)
- **考纲标签+释义+音标**：[ECDICT](https://github.com/skywind3000/ECDICT)（76万词条，MIT 可商用，tag 含 zk 中考标签）
- **单元词库基座**：[qwerty-learner 人教初中词库](https://github.com/RealKai42/qwerty-learner)（5册含音标，无单元字段）+ [english-test 按单元组织数据](https://github.com/henry1786580051-lang/english-test)（2200+词，grade→unit 结构，需纠词性补音标）
- **发音**：[edge-tts](https://github.com/rany2/edge-tts)（免费批量生成美音mp3）

### 代码参考（Top 5）
1. [English_Word_Helper](https://github.com/YYDYPL/English_Word_Helper) — Next.js+Prisma+SQLite+SM-2，架构与目标项目90%重合
2. [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) — FSRS v6 官方 TS 实现，SRS 引擎直接复用
3. [qwerty-learner](https://github.com/RealKai42/qwerty-learner) — 22.8k★，中文背单词标杆，词库体系与目标一致
4. [ECDICT](https://github.com/skywind3000/ECDICT) — 数据层基石，MIT
5. [baicizhan-word-meaning-API](https://github.com/lyc8503/baicizhan-word-meaning-API) — 百词斩同款词条字段样本（仅参考字段设计，版权受限）

## 五、项目目录规划

```
初中英语学习项目/
├── ASSETS.md                 # 本文件（总索引）
├── docs/                     # 需求/调研/架构文档
│   ├── 01-requirements.md
│   ├── 02-baicizhan-analysis.md
│   ├── 03-vocabulary-data.md
│   ├── 04-open-source-projects.md
│   └── 05-architecture.md
├── data/
│   ├── raw/                  # 原始数据（课标词表PDF、开源词库JSON）
│   └── seed/                 # 处理后生成的种子数据（SQL/JSON）
└── web/                      # Next.js 应用（Phase 2 开始搭建）
    ├── prisma/
    ├── src/
    └── ...
```

## 六、下一步

1. ✅（Phase 1）数据工程：双词库 seed 已生成（3287 词，质量报告见 docs/06）
2. ✅（Phase 2）脚手架：Next.js 16 + Prisma 7(SQLite) + jose 会话认证，双词库已灌库，登录流程 10/10 冒烟通过（见 web/scripts/smoke_auth.py）
3. （Phase 3）核心学习流：图词联想答题 + 斩/过状态机 + FSRS 复习
4. （Phase 4）老师端：班级管理、发布课课练、完成度查看
5. （Phase 5）自学计划、统计日历、打卡激励

### Phase 2 技术要点（Next.js 16 + Prisma 7 新变化，已踩坑记录）

- **Next.js 16**：`cookies()` 变为 async（`await cookies()`）；认证按官方指南用 jose 无状态 JWT + HttpOnly Cookie（Server Actions 写入的 Cookie 会被框架自动加密，外部伪造 Cookie 无效——冒烟测试必须走真实登录）
- **Prisma 7**：客户端生成到 `src/generated/prisma`（`prisma-client` 生成器）；SQLite 需 `@prisma/adapter-better-sqlite3` 驱动适配器；`file:./dev.db` 相对 prisma.config.ts（web/）解析
- 认证：bcrypt 密码哈希、zod 表单校验、Server Actions（login/register/logout）、DAL 模式（getCurrentUser/requireUser/requireRole）
- 演示账号：teacher@demo.com / student@demo.com（密码 demo1234），班级邀请码 DEMO7A01
- 启动：`cd web && npm run dev` → http://localhost:3000

详细计划见 [docs/05-architecture.md](docs/05-architecture.md)。
