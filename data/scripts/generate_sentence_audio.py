# -*- coding: utf-8 -*-
"""edge-tts 批量生成例句发音：美音(us-aria) + 英音(uk-sonia)。

用法（在项目根目录）：
    python data/scripts/generate_sentence_audio.py --limit 10    # 试跑前 10 条例句
    python data/scripts/generate_sentence_audio.py               # 全量（断点续跑，已存在跳过）

输出：web/public/audio/sent/<voice>/<sanitized_word>.mp3
  文件名 = 单词转小写、非字母数字替换为下划线（与单词 mp3 同名，只是放在 sent/ 子目录）
  即：例句音频按「它属于哪个词」命名，前端由单词文本直接推导路径，不落库。
"""
import asyncio
import json
import re
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent.parent
SEED = ROOT / "data" / "seed" / "words.json"
OUT_BASE = ROOT / "web" / "public" / "audio" / "sent"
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


async def main(limit=None, concurrency=6):
    words = json.loads(SEED.read_text(encoding="utf-8"))
    words = [w for w in words if w.get("exampleEn")]
    if limit:
        words = words[:limit]

    # 收集所有待生成任务（已存在跳过，实现断点续跑）
    tasks = []
    skipped = 0
    for w in words:
        name = sanitize(w["word"])
        for dir_name, voice in VOICES.items():
            out_dir = OUT_BASE / dir_name
            out_dir.mkdir(parents=True, exist_ok=True)
            out = out_dir / f"{name}.mp3"
            if out.exists() and out.stat().st_size > 0:
                skipped += 1
                continue
            tasks.append((w["word"], w["exampleEn"], voice, dir_name, out))

    total = len(tasks)
    done = failed = 0
    sem = asyncio.Semaphore(concurrency)

    async def worker(word, text, voice, dir_name, out):
        nonlocal done, failed
        async with sem:
            try:
                await synth_one(voice, text, out)
                done += 1
            except Exception as e:
                failed += 1
                print(f"[失败] {word} ({dir_name}): {e}", flush=True)
        if (done + failed) % 50 == 0:
            print(f"进度：完成 {done} / 失败 {failed} / 剩余 {total - done - failed}（跳过 {skipped}）", flush=True)

    await asyncio.gather(*(worker(*t) for t in tasks))
    print(f"完成：生成 {done}，跳过 {skipped}，失败 {failed}，目标 {total}", flush=True)


if __name__ == "__main__":
    limit = None
    concurrency = 6
    if "--limit" in sys.argv:
        limit = int(sys.argv[sys.argv.index("--limit") + 1])
    if "--concurrency" in sys.argv:
        concurrency = int(sys.argv[sys.argv.index("--concurrency") + 1])
    asyncio.run(main(limit, concurrency))
