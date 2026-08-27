# -*- coding: utf-8 -*-
"""合并子代理生成的例句 JSONL → 回写 words.json。

用法（项目根目录）：
    python data/scripts/merge_examples.py

读取 data/seed/gen/output/chunk_*.jsonl（每行一个 JSON），按 word 精确匹配
回填 words.json 的 exampleEn/exampleCn/enDefinition，exampleReviewed 保持 false。
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
WORDS = ROOT / "data" / "seed" / "words.json"
OUT_DIR = ROOT / "data" / "seed" / "gen" / "output"


def main() -> None:
    words = json.loads(WORDS.read_text(encoding="utf-8"))
    by_word = {w["word"]: w for w in words}

    files = sorted(OUT_DIR.glob("chunk_*.jsonl"))
    if not files:
        print("没有找到输出文件:", OUT_DIR)
        return

    merged = unmatched = bad = 0
    for f in files:
        for line in f.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                it = json.loads(line)
            except Exception:
                bad += 1
                print(f"[坏行] {f.name}: {line[:60]}")
                continue
            w = by_word.get(it.get("word"))
            if not w:
                unmatched += 1
                print(f"[未匹配] {f.name}: {it.get('word')}")
                continue
            # 方案①：只给考纲词回填，教材常用词/专有名词跳过
            if not w.get("inKaogang"):
                continue
            if not it.get("exampleEn"):
                continue
            w["exampleEn"] = it["exampleEn"]
            w["exampleCn"] = it.get("exampleCn", "")
            w["enDefinition"] = it.get("enDefinition", "")
            w["exampleReviewed"] = False
            merged += 1

    WORDS.write_text(json.dumps(words, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"合并 {merged} 词（未匹配 {unmatched}，坏行 {bad}）→ words.json")


if __name__ == "__main__":
    main()
