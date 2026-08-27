# -*- coding: utf-8 -*-
"""edge-tts 批量生成单词发音：美音(us-aria) + 英音(uk-sonia)。

用法（在项目根目录）：
    python data/scripts/generate_audio.py --limit 10            # 试跑前 10 词
    python data/scripts/generate_audio.py                       # 全量（断点续跑，已存在跳过）

输出：web/public/audio/<voice>/<sanitized_word>.mp3
  文件名 = 单词转小写、非字母数字替换为下划线（如 "Good morning" -> good_morning.mp3）
  已存在的文件跳过，可反复运行补跑失败项。

依赖：pip install edge-tts（本机已装 7.2.8）
"""
import asyncio
import json
import re
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent.parent
SEED = ROOT / "data" / "seed" / "words.json"
OUT_BASE = ROOT / "web" / "public" / "audio"
# 输出目录名 -> edge-tts 实际声线（用户拍板：美音 Aria + 英音 Sonia）
VOICES = {
    "us-aria": "en-US-AriaNeural",
    "uk-sonia": "en-GB-SoniaNeural",
}


def sanitize(word: str) -> str:
    s = word.lower()
    s = re.sub(r"[^a-z0-9]+", "_", s).strip("_")
    return s or "word"


async def synth_one(voice: str, text: str, out: Path) -> None:
    communicate = edge_tts.Communicate(text, voice)
    await communicate.save(str(out))


async def main(limit=None):
    words = json.loads(SEED.read_text(encoding="utf-8"))
    if limit:
        words = words[:limit]

    total = len(words) * len(VOICES)
    done = skipped = failed = 0

    for w in words:
        name = sanitize(w["word"])
        for dir_name, voice in VOICES.items():
            out_dir = OUT_BASE / dir_name
            out_dir.mkdir(parents=True, exist_ok=True)
            out = out_dir / f"{name}.mp3"
            if out.exists():
                skipped += 1
                continue
            try:
                await synth_one(voice, w["word"], out)
                done += 1
            except Exception as e:
                failed += 1
                print(f"[失败] {w['word']} ({dir_name}): {e}", flush=True)
        if (done + skipped) % 200 == 0:
            print(f"进度：生成 {done} / 跳过 {skipped} / 失败 {failed} / 目标 {total}", flush=True)

    print(f"完成：生成 {done}，跳过 {skipped}，失败 {failed}，目标 {total}", flush=True)


if __name__ == "__main__":
    limit = None
    if "--limit" in sys.argv:
        limit = int(sys.argv[sys.argv.index("--limit") + 1])
    asyncio.run(main(limit))
