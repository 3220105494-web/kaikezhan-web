# 数据工程报告（Phase 1）

构建时间：2026-08-16。脚本：`data/scripts/build_seed.py`，输入源在 `data/raw/`，输出在 `data/seed/`。

## 1. 产物清单

| 文件 | 内容 | 规模 |
|---|---|---|
| `data/seed/words.json` | 统一词条表 | **3287 词**（含短语词条 553） |
| `data/seed/wordlists.json` | 双词库定义 | 48 个教材单元 + 1 个考纲库 |
| `data/seed/phrases.json` | 教材词组表（sb's / ... 等条目，仅显示用） | 14 条 |
| `data/seed/build_report.txt` | 构建统计 + 抽样核验样本 | - |
| `data/seed/manual_fill.txt` | 待人工补全清单（53 无音标 + 22 无词性） | 75 词 |

## 2. 词库规模

| 词库 | 词数 | 来源构成 |
|---|---|---|
| **考纲库** | 2219 | ECDICT zk 标签 1601 ∪ qwerty-learner 中考核心 2133（并集去重） |
| **教材库** | 2053 | english-test 48 单元（7a-8b=2024新版，9=2012旧版） |
| 教材∩考纲 | 1308 | 一词双属（支持"该单元的考纲词"交叉筛选） |
| 教材词中非考纲 | 745 | 专有名词、超纲词（如 accordion、adventure） |

## 3. 数据质量（构建时自动校验）

| 指标 | 结果 |
|---|---|
| 无释义词 | **0**（100% 覆盖） |
| 无音标单字词 | 53（主要为 qwerty-learner 脏数据/缩写词，见 manual_fill.txt） |
| 无词性单字词 | 22（复数形式 children、缩写 cm/cola 等，见 manual_fill.txt） |

### 抽样核验（20 词，音标/词性/释义）

| 词 | 音标(US) | 词性 | 释义 | 核验 |
|---|---|---|---|---|
| complete | kəm'plit | adj. | 完成 | ✓ |
| pronunciation | prə,nʌnsɪ'eʃən | n. | 发音；读音 | ✓ |
| appear | ə'pɪr | vi. | 似乎；显得；出现 | ✓ |
| hello | həˈlo | interj. | 你好；喂 | ✓ |

### 单元归属核验（对照 2024 新版教材事实）

| 词 | 归属 | 核验结论 |
|---|---|---|
| hello | 7a Starter Unit 1 | ✓ 正确 |
| textbook | 9 Unit 1 | ✓ 正确 |
| volunteer | 8b Unit 5（自然灾害主题单元） | ✓ 正确（新版教材调整） |
| exchange | 8a Unit 3 | ✓ 正确（新版教材调整） |
| guitar | 无教材单元，**考纲库有** | ✓ 正确——新版七下 U1 已不是 "Can you play the guitar" |
| matter | 无教材单元，**考纲库有** | ✓ 正确——新版八下 U1 已不是 "What's the matter" |

## 4. 关键发现（影响后续决策）

1. **课标 PDF 是扫描版**（无文本层，无法直接提取）→ 考纲词集改用 ECDICT zk 标签 + 中考核心词库交叉构建；PDF 保留在 raw/ 作二期 OCR 核验素材
2. **english-test 词库实为 2024 新版教材结构**（七上 Starter U1-3 + U1-7、七下/八上/八下各 8 单元），九年级 14 单元为旧版 —— **恰好符合 2026 年浙江现状**（初一初二用新版、初三用旧版），wordlists.json 已按册标注 edition 字段
3. **qwerty-learner 词库含少量脏数据**：`badal`（应为 OCR 错误）、`dickon`（人名）等，已列入 manual_fill.txt 待人工清理
4. 词组类条目（`take sb.'s temperature` 等）单独存 phrases.json，不进入单词实体（无法拼写检测），供未来词组学习功能使用

## 5. 遗留事项（不影响 Phase 2 脚手架）

- [ ] manual_fill.txt 的 75 词人工补全（或二期用 dictionaryapi.dev 自动补缺）
- [ ] 课标 PDF OCR 核验（确认考纲集与法定 1600 词表无出入）
- [ ] 例句字段（exampleEn/exampleCn）全空——Phase 2 后按需用开源词典库/手工补充
- [ ] 发音音频：Phase 3 用浏览器 TTS 起步，正式化 edge-tts 批量生成
