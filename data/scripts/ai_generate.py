# -*- coding: utf-8 -*-
"""DeepSeek 批量生成例句/英释，回填 words.json。

只处理 exampleEn 为空的词（可断点续跑：每批成功后立即写回 words.json）。

API key：环境变量 DEEPSEEK_API_KEY（.env 或命令行前缀设置，勿提交到仓库）。

用法：
  python ai_generate.py                 # 全量（所有空例句词，约 165 批 × 20 词）
  python ai_generate.py --limit 60      # 先试 3 批 60 词，检查质量
  python ai_generate.py --words hello,good   # 指定词调试

质量约束（写入 prompt）：例句 6-12 词、中考词范围、校园/生活场景；英释用更简单的英语。
生成后仍需人工审核（见 export_review_package.py / import_reviewed.py 流转）。
"""
import argparse
import json
import os
import sys
import time
import urllib.request

SEED = os.path.join(os.path.dirname(__file__), "..", "seed")
API_URL = "https://api.deepseek.com/chat/completions"
BATCH_SIZE = 20
MAX_RETRY = 3

PROMPT = """你是初中英语教研编辑，为英语单词/短语编写学习卡片字段。
对下面 JSON 数组中的每个词条，输出：
- exampleEn：完整英文例句，6-12 个单词，词汇不超出初中范围（中考约1600词），场景贴近校园/日常生活，句子自然常用；多词短语需在句中自然使用该短语
- exampleCn：例句准确通顺的中文翻译
- enDefinition：用比原词更简单的英语解释该词（5-15 词），避免使用更难的词

只输出一个 JSON 对象：{"items":[{"word":"...","exampleEn":"...","exampleCn":"...","enDefinition":"..."}]}
不要输出任何其他文字、解释或 markdown 代码块。

词条列表：
{words}"""


def load_words() -> list[dict]:
    with open(os.path.join(SEED, "words.json"), encoding="utf-8") as f:
        return json.load(f)


def save_words(words: list[dict]) -> None:
    with open(os.path.join(SEED, "words.json"), "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False, indent=2)


def call_api(prompt: str, api_key: str) -> dict:
    """调用 DeepSeek chat/completions，失败抛异常（由调用方重试）。"""
    body = json.dumps({
        "model": "deepseek-chat",
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.3,
        "max_tokens": 4000,
        "response_format": {"type": "json_object"},
    }).encode("utf-8")
    req = urllib.request.Request(API_URL, data=body, headers={
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    })
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.loads(resp.read().decode("utf-8"))


def generate_batch(batch: list[dict], api_key: str) -> dict[str, dict]:
    """一批词生成，带重试。返回 {word: {exampleEn, exampleCn, enDefinition}}。"""
    word_payload = [{"word": w["word"], "translation": w.get("translation", ""),
                     "pos": w.get("pos", "")} for w in batch]
    prompt = PROMPT.format(words=json.dumps(word_payload, ensure_ascii=False))

    last_err: Exception | None = None
    for attempt in range(1, MAX_RETRY + 1):
        try:
            resp = call_api(prompt, api_key)
            content = resp["choices"][0]["message"]["content"]
            items = json.loads(content).get("items", [])
            result: dict[str, dict] = {}
            for it in items:
                w = str(it.get("word", "")).strip().lower()
                result[w] = {
                    "exampleEn": str(it.get("exampleEn", "")).strip(),
                    "exampleCn": str(it.get("exampleCn", "")).strip(),
                    "enDefinition": str(it.get("enDefinition", "")).strip(),
                }
            return result
        except Exception as e:  # noqa: BLE001 — 网络/解析错误统一重试
            last_err = e
            if attempt < MAX_RETRY:
                print(f"  批处理失败（第{attempt}次）：{e}，{2 ** attempt}s 后重试")
                time.sleep(2 ** attempt)
    raise RuntimeError(f"重试 {MAX_RETRY} 次仍失败：{last_err}")


def main() -> None:
    parser = argparse.ArgumentParser(description="DeepSeek 批量生成例句/英释")
    parser.add_argument("--limit", type=int, help="最多处理 N 词")
    parser.add_argument("--words", help="逗号分隔的指定词（调试用，忽略 exampleEn 是否为空）")
    args = parser.parse_args()

    api_key = os.environ.get("DEEPSEEK_API_KEY", "")
    if not api_key:
        print("缺少 DEEPSEEK_API_KEY 环境变量。示例：DEEPSEEK_API_KEY=sk-... python ai_generate.py")
        sys.exit(1)

    words = load_words()
    by_word = {w["word"]: w for w in words}

    if args.words:
        todo = [by_word[w.strip().lower()] for w in args.words.split(",") if w.strip().lower() in by_word]
    else:
        todo = [w for w in words if not w.get("exampleEn")]
        if args.limit:
            todo = todo[: args.limit]
    print(f"待生成 {len(todo)} 词（库中总 {len(words)} 词）")

    done, failed = 0, 0
    for i in range(0, len(todo), BATCH_SIZE):
        batch = todo[i : i + BATCH_SIZE]
        try:
            result = generate_batch(batch, api_key)
        except RuntimeError as e:
            print(f"跳过本批（{len(batch)} 词）：{e}")
            failed += len(batch)
            continue
        for w in batch:
            item = result.get(w["word"])
            if not item or not item["exampleEn"]:
                failed += 1
                print(f"  ✗ {w['word']}: 生成结果缺失")
                continue
            w["exampleEn"] = item["exampleEn"]
            w["exampleCn"] = item["exampleCn"]
            w["enDefinition"] = item["enDefinition"]
            # AI 生成仅作草案，过审标志保持 false，待人工审核
            w["exampleReviewed"] = False
            done += 1
        save_words(words)  # 每批落盘，断点续跑
        print(f"  批次 {i // BATCH_SIZE + 1}: +{len(batch)} 词，累计完成 {done}/{len(todo)}")
        time.sleep(1)

    print(f"完成：成功 {done}，失败 {failed}。已写回 words.json")
    print("下一步：python export_review_package.py 导出数据包 → 人工审核 → import_reviewed.py 回导")


if __name__ == "__main__":
    main()
