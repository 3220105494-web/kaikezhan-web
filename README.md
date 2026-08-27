# 开课斩 · 初中英语课课练背单词

面向浙江初中英语老师的课课练背单词系统：老师把当堂课要背的单词（课课练）发给学生，学生按百词斩式流程过关；老师实时可见每个学生每词的掌握状态（"背了没有"）。

## 功能

- **老师端**：班级管理（邀请码/批量建号）、词库选词、发布课课练、完成度矩阵（学生×词四态）、薄弱词/顽固词池、打卡排名
- **学生端**：百词斩式学习卡（释义四选一 + 例句自动朗读 + 斩/提示/再读）、答错即时重播（30%/60% 位置）、统一拼写轮、FSRS 间隔复习、错题本、生词本、打卡/补签、PWA 可装到主屏幕
- **发音**：edge-tts 神经网络（美音 Aria / 英音 Sonia），单词与例句均预生成 mp3

## 技术栈

Next.js 16（App Router + Turbopack）+ TypeScript + Tailwind v4 + Prisma 7 + SQLite + ts-fsrs（FSRS 间隔重复）+ jose（JWT 会话）

## 本地运行

```bash
cd web
npm install
npx prisma db seed        # 灌词库（3287 词）+ 演示账号
npm run dev               # http://localhost:3000
```

演示账号：`teacher@demo.com` / `student@demo.com`（密码 `demo1234`），班级邀请码 `DEMO7A01`

生成发音音频（可选，本地无 mp3 时会静音）：

```bash
python data/scripts/generate_audio.py               # 3287 单词 × 2 声线
python data/scripts/generate_sentence_audio.py      # 2219 例句 × 2 声线（1~2 小时）
```

## 部署（数据库存哪？）

| 方式 | 数据库 | 成本 | 说明 |
|---|---|---|---|
| **VPS + SQLite** | SQLite 文件在你的服务器 | ¥40+/月 | 最简单，零改动；数据 = 一个文件，备份即复制 |
| **Vercel + Turso** | Turso 云 SQLite（免费 500MB） | 免费 | 需把 Prisma 适配器换成 libsql（小改） |
| **Vercel + Neon** | PostgreSQL 云 | 免费 | 需切 Prisma provider + 迁移数据（中改） |

详见 [`docs/DEPLOY.md`](docs/DEPLOY.md) 与 [`docs/手机上线指南.md`](docs/手机上线指南.md)（Cloudflare Tunnel 本机 HTTPS 方案）。

> 注意：SQLite 数据都在**服务器侧**；部署到 Vercel 等 serverless 平台时必须换托管数据库（Turso/Postgres）。

## 文档

- [`docs/`](docs/)：需求 / 百词斩拆解 / 架构 / 数据报告 / 部署
- [`HANDOFF.md`](HANDOFF.md)：进度、设计决策、踩坑记录
