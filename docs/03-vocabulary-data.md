# 词汇数据资源与获取路径

目标：构建**双词库**（①浙江中考考纲库 ②人教版《新目标》单元库），共享词条实体。
调研日期：2026-08-16

---

## 1. 考纲词汇量与依据核实

| 年份 | 词汇量 | 依据 |
|---|---|---|
| 2015 前后 | 约 1600 词 | 浙江省中考英语词汇表（考试说明） |
| 2018 | 1626 词 + 204 词组 | 浙江省初中毕业生学业考试说明 |
| 2022 起 | 全国课标三级 1600 词（初中基本词 1095）+ 允许增加 100~300 词 ≈ 1800-2000 词 | 《义务教育英语课程标准（2022年版）》附录3 |

结论：考纲库以 **2022 课标 1600 词表为法定骨架**，叠加浙江省考试说明增补词，目标 1600-1800 词。
注意：2024 秋起人教版启用新版教材，考纲词表逐年更新——第一版先支持旧版 5 册 + 考纲 1600 词，新版教材作为二期数据任务。

## 2. 考纲库数据来源

| 资源 | URL | 格式 | 质量 | 版权 | 建议 |
|---|---|---|---|---|---|
| **课标(2022)附录词汇表**（官方，1600词） | [广东教育资源平台 PDF](http://zy.gdedu.gov.cn/studio/uploads/course/2022/12/17/16712833875223.pdf)（[南师大](http://dys.njnu.edu.cn/info/1122/11220.htm)等转载） | PDF | 官方权威；无音标/释义（按课标设计），二级词用 * 标注 | 政府公开文件，无版权障碍 | **直接用作词库骨架** |
| **ECDICT**（英汉词典库） | [github.com/skywind3000/ECDICT](https://github.com/skywind3000/ECDICT) | CSV/SQLite，76万词条 | 字段：phonetic 音标/translation 中文释义/pos 词性/collins/oxford 星级/**tag(zk中考标签)**/bnc/frq 词频/exchange 变位 | **MIT 可商用** | **核心数据层**：按 tag 含 zk 筛中考词，自带音标+释义+词频+星级 |
| ECDICT-ultimate（增强版） | [github.com/skywind3000/ECDICT-ultimate](https://github.com/skywind3000/ECDICT-ultimate) | SQLite | 词条更全 | MIT | 备用 |
| 2015 浙江中考词汇表 | [book118 VIP](https://max.book118.com/html/2023/0701/7131156134005126.shtm) | PDF 11页 | 完整、含词性释义、新增词蓝字 | 付费 | 仅参考，人工核验浙江增补词 |
| 2026 浙江中考词汇背诵默写稿 | [book118](https://m.book118.com/html/2026/0629/8037117021010105.shtm) | docx | 含音标/词性/释义/搭配 | 付费 | 仅参考 |

**考纲库构建路径**：课标 1600 词 PDF 提取词表 → 与 ECDICT `tag=zk` 词集交叉 → 补音标/释义/词频 → 人工抽检。ECDICT 的 zk 标签对应旧考纲体系，需与课标词表交叉核验去重。

## 3. 单元库（人教版《新目标》Go for it）数据来源

**版本注意**：旧版 5 册（七上/七下/八上/八下/九年级全一册，2012版）与 2024 新版（七上 Starter U1-3 + U1-7）并存，浙江处于过渡期。

| 资源 | URL | 格式 | 质量 | 版权 | 建议 |
|---|---|---|---|---|---|
| **qwerty-learner 人教初中词库**（PEPChuZhong7_1_T ~ 9_1_T） | [github.com/RealKai42/qwerty-learner](https://github.com/RealKai42/qwerty-learner)，词库在 `public/dicts/`，[ZhongKaoHeXin.json 中考核心](https://raw.githubusercontent.com/RealKai42/qwerty-learner/master/public/dicts/ZhongKaoHeXin.json) | JSON（name/trans/usphone/ukphone） | 每册约 390 词、音标规范；**无单元字段**（整册一个文件）、有少量重复词条 | MIT | **词表基座**（含音标），单元划分需另补 |
| **english-test 人教版按单元组织** | [github.com/henry1786580051-lang/english-test](https://github.com/henry1786580051-lang/english-test)，数据在 `src/data/grade7a.json` ~ `grade9.json` | JSON：grade→volume→units→words{english,chinese,partOfSpeech} | 2200+ 词、5 册、**已按 Starter/Unit 组织**；无音标无例句、有词性标注错误（sit/speak 标 n.） | MIT（教材内容版权归人教社） | **单元标签结构直接复用**，需人工纠错补音标 |
| 给力英语网 各册各单元单词表+录音 | [bms.geilien.cn/goforit/](https://bms.geilien.cn/goforit/)（例[七上Unit7](https://bms.geilien.cn/goforit/book7a/wenben/unit7c.html)） | 网页+MP3 | 单元级单词表含音标释义、配套录音 | 免费个人使用 | 单元划分与发音的**人工校验参照** |
| beikeyi 默写版单词表 | [beikeyi.cn 七上全册](https://www.beikeyi.cn/beike_r908nAdl9B.html)、[2024新七上U7](https://www.beikeyi.cn/beike_PNObakpGj5.html) | doc | 单元/音标/中文/掌握标记 | 需注册积分 | 人工整理参照 |
| 2025 七~九年级单词表（含音标+课本出处） | [book118](https://max.book118.com/html/2025/0503/8115116055007061.shtm) | docx 105页 | 按册+单元、含音标、出处标注 | VIP 付费 | 仅参考 |

**单元库构建路径**：english-test 的 grade→units 结构为骨架（2200+ 词、单元完整）→ 用 qwerty-learner 词库补音标 → 给力英语网人工校验单元边界 → 修正词性错误、拆分短语词条（take a shower 等）→ 生成 seed JSON。

## 4. 释义/例句增强数据源

| 资源 | URL | 内容 | 许可 | 建议 |
|---|---|---|---|---|
| ECDICT | 见上 | 中文释义/词频/星级 | MIT | 主数据源 |
| vocabulary-corpus | [github.com/ruizer/vocabulary-corpus](https://github.com/ruizer/vocabulary-corpus) | 44k+ 词，英美 IPA/多层释义/词频 | 开源 | 补释义/例句 |
| Open Dictionary（Wiktionary 数据） | [github.com/ahpxex/open-dictionary](https://github.com/ahpxex/open-dictionary) | 84k 词条，US/UK 音标+中文释义+双语例句+变位 | CC BY-SA 4.0（商用需署名同许可） | 补例句（注意许可） |
| isdict-api | [github.com/simp-lee/isdict-api](https://github.com/simp-lee/isdict-api) | 71.5万词，CEFR A1-C2/牛津3000/四六级标签/IPA/双语例句 | 开源 | CEFR 分级筛词备用 |
| english-vocabulary | [github.com/KyleBing/english-vocabulary](https://github.com/KyleBing/english-vocabulary) | 初中 3223 词，json-sentence 版含音标例句 | 无明确许可 | 仅参考 |
| 百词斩同款字段样本 | [github.com/lyc8503/baicizhan-word-meaning-API](https://github.com/lyc8503/baicizhan-word-meaning-API) | 10.9k 条：音标/中英释义/例句+翻译/词源/音节 | 爬取自百词斩，**仅个人学习，不可商用** | 仅参考字段设计 |

## 5. 发音方案

| 方案 | 说明 | 建议 |
|---|---|---|
| **edge-tts** | [github.com/rany2/edge-tts](https://github.com/rany2/edge-tts)，微软免费 TTS，`pip install edge-tts`，无 key，批量生成美音 mp3 | **正式方案**：1600-2000 词全量预生成音频存本地/OSS |
| 浏览器 Web Speech API | `speechSynthesis.speak()` 零依赖 | **演示期方案**，不用预生成音频 |
| Free Dictionary API | [api.dictionaryapi.dev](https://api.dictionaryapi.dev)，免 key，返回 IPA+audio URL | 按需补缺 |
| 词典 MP3 数据集（119k 词） | [github.com/trngan/English-words-pronunciation-mp3-audio-download](https://github.com/trngan/English-words-pronunciation-mp3-audio-download) | 音频版权归原词典，**仅参考** |

## 6. 版权风险提示

- ✅ 可直接商用：ECDICT（MIT）、qwerty-learner（MIT）
- ⚠️ 教材内容版权归人教社：单词表数据仅用于学习功能，勿再分发教材原文
- ⚠️ 百词斩系数据（parseZpk、baicizhan-word-meaning-API）：**仅参考字段结构，不可商用**，图词联想配图需自建（开源/CC0 图库或程序生成）
- ⚠️ book118/文库等付费资源：仅作交叉验证，不进入代码库

## 7. 数据工程执行清单（Phase 1）✅ 已完成 2026-08-16

执行结果与质量报告见 [docs/06-data-verification.md](06-data-verification.md)。产物：
- `data/seed/words.json` 3287 词（考纲 2219 / 教材 2053 / 交集 1308），无释义词 0
- `data/seed/wordlists.json` 48 单元 + 考纲库
- `data/seed/phrases.json` 词组表（14 条）
- 构建脚本：`data/scripts/build_seed.py`（可重复运行）

执行中发现的两个关键事实：
1. **课标 PDF 为扫描版**（无文本层）→ 考纲词集改用 ECDICT zk ∪ 中考核心词库交叉构建，PDF 留作二期 OCR 核验
2. **english-test 数据实为 2024 新版教材结构**（7a Starter U1-3+U1-7、7b/8a/8b 各 8 单元，9 为旧版 14 单元）——恰好符合 2026 年浙江过渡期现状，wordlists 已按册标注 edition
