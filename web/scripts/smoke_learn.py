# -*- coding: utf-8 -*-
"""Phase 3 全流程验收（学生端学习流，四选一答题卡版）：
学生登录 → 学习 12 词（四选一 + 拼写 + 斩词 + 答错即时重播）→ 复习 3 词 → 手动斩/恢复。

前置条件：
- web 目录 `npm run dev` 已在运行（默认 http://localhost:3000，可用 SMOKE_BASE 覆盖）
- 脚本自动重置 seed（`npx prisma db seed`，幂等清空重灌），可重复跑

流程与断言：
1. 重置 seed → 学生登录 → dashboard：今日新词 12 / 待复习 3 / 已斩 0
2. 学习流逐词过关（百词斩式卡片：四选一释义 + 提示/斩词/再读 + 答对进拼写）：
   第 1 词答错→揭示→下一词（本会话末尾重播）；第 12 词斩词；其余答对→拼写
3. 重播词再次出现 → 答对 → 拼写 → 完成页（共 12 词 · 斩 1 词）
4. 复习流 3 词：streak=2 词答对→自动斩；一词答错→回退 LEARNING；其余答对不触发斩
5. /words 手动斩一个词再恢复
6. DB 层终态断言：a=KNOCKED/streak3、ability=LEARNING/wrongCount+1、able=REVIEWING/streak1、
   11 个新学词 LEARNING 且到期=明日 0 点、1 词 KNOCKED（斩）
"""
import os
import sqlite3
import subprocess
import sys
import time
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BASE = os.environ.get("SMOKE_BASE", "http://localhost:3000")
WEB_DIR = Path(__file__).resolve().parent.parent
DB_PATH = WEB_DIR / "dev.db"
RESULTS = []
PAGE_ERRORS = []
CONSOLE_MSGS = []

# 等下一词：h2（text-3xl 词头）变化，或出现完成页
JS_NEXT_WORD = """(old) => {
  const h = document.querySelector('h2.text-3xl');
  if (h && h.textContent.trim() !== old) return true;
  return document.body.innerText.includes('学习完成');
}"""
JS_NEXT_REVIEW = """(old) => {
  const h = document.querySelector('h2.text-3xl');
  if (h && h.textContent.trim() !== old) return true;
  return document.body.innerText.includes('今日复习完成');
}"""


def check(label: str, ok: bool, detail: str = "") -> None:
    RESULTS.append((label, ok, detail))
    print(("✓" if ok else "✗"), label, detail, flush=True)


def db_query(sql: str, params=()):
    con = sqlite3.connect(f"file:{DB_PATH}?mode=ro", uri=True, timeout=5)
    try:
        return con.execute(sql, params).fetchall()
    finally:
        con.close()


def parse_dt(v):
    if isinstance(v, datetime):
        return v
    try:
        return datetime.fromisoformat(str(v).replace("Z", "+00:00"))
    except ValueError:
        return None


# ---------- 前置：服务器自检 + 重置 seed ----------

try:
    with urlopen(BASE + "/login", timeout=3) as resp:
        assert resp.status == 200
    check("dev server 运行中", True, BASE)
except Exception:
    check("dev server 运行中", False, f"请先在 web 目录执行 npm run dev（{BASE}/login 不通）")
    raise SystemExit(1)

proc = None
for attempt in (1, 2):
    proc = subprocess.run(
        ["cmd", "/c", "npx", "prisma", "db", "seed"],
        cwd=WEB_DIR, capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    if proc.returncode == 0:
        break
    time.sleep(3)
tail = (proc.stdout or "").strip().splitlines()
check("seed 重置（幂等清空重灌）", proc.returncode == 0, tail[-1] if tail else proc.stderr[-200:])
if proc.returncode != 0:
    raise SystemExit(1)

# ---------- 从 DB 读取期望数据（与 seed 保持自洽） ----------

review_rows = db_query(
    "SELECT w.word, ws.status, ws.correctStreak FROM word_states ws"
    " JOIN words w ON w.id = ws.wordId WHERE ws.assignmentId = ''"
)
knock_word = next((r[0] for r in review_rows if r[2] == 2), None)
wrong_word = next((r[0] for r in review_rows if r[2] == 0 and r[1] == "LEARNING"), None)
other_words = [r[0] for r in review_rows if r[0] not in (knock_word, wrong_word)]
n_review = len(review_rows)
check("seed 复习数据（3 词 / 1 词 streak=2）", n_review == 3 and knock_word and wrong_word,
      f"复习词={[r[0] for r in review_rows]}")
if n_review != 3 or not knock_word or not wrong_word:
    raise SystemExit(1)

assign = db_query(
    "SELECT a.id, COUNT(aw.wordId) FROM assignments a"
    " JOIN assignment_words aw ON aw.assignmentId = a.id"
    " WHERE a.title LIKE 'Starter%' GROUP BY a.id"
)
if not assign:
    check("seed 课课练数据", False, "未找到 Starter Unit 1 课课练")
    raise SystemExit(1)
assign_id, n_new = assign[0][0], assign[0][1]

missing_example = db_query(
    "SELECT COUNT(*) FROM assignment_words aw JOIN words w ON w.id = aw.wordId"
    " WHERE aw.assignmentId = ? AND (w.exampleEn IS NULL OR w.exampleEn = '')",
    (assign_id,),
)[0][0]
check(f"课课练 {n_new} 词均带例句", missing_example == 0)

# ---------- Playwright 全流程 ----------

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    ctx = browser.new_context()
    page = ctx.new_page()
    page.set_default_timeout(30000)
    page.on("pageerror", lambda e: PAGE_ERRORS.append(str(e)))
    page.on("console", lambda m: CONSOLE_MSGS.append(f"{m.type}: {m.text}"))

    # ---- 学生登录 ----
    page.goto(f"{BASE}/login")
    page.wait_for_load_state("networkidle")
    login_form = page.locator("form").nth(0)
    login_form.locator('input[name="email"]').fill("student@demo.com")
    login_form.locator('input[name="password"]').fill("demo1234")
    login_form.locator('button[type="submit"]').click()
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(800)
    check("学生登录跳转 /dashboard", page.url.endswith("/dashboard"), page.url)

    def dash_numbers():
        return [t.strip() for t in page.locator("p.text-3xl").all_inner_texts()]

    nums = dash_numbers()
    check(f"dashboard 初始数字（新词 {n_new} / 待复习 {n_review} / 已斩 0）",
          nums == [str(n_new), str(n_review), "0"], str(nums))
    check("课课练卡片显示继续学习入口", page.locator(f'a[href^="/learn/"]').count() >= 1)

    # ---- 学习流：学习轮（四选一）+ 拼写轮 ----
    page.goto(f"{BASE}/learn/{assign_id}")
    page.wait_for_selector('[data-correct="true"]', state="visible", timeout=60000)

    try:
        # 学习轮：直到进入拼写轮（四选一选项消失）
        seen = set()
        knocked = 0
        while page.locator('[data-correct]').count() > 0:
            word = page.locator("h2.text-3xl").first.evaluate("el => el.textContent.trim()")
            first_time = word not in seen
            if first_time:
                seen.add(word)
                if len(seen) == 1:
                    # 第 1 词：先答错（验证选项标红禁用、不直接给答案），再答对
                    page.locator('[data-correct="false"]').first.click()
                    page.wait_for_timeout(400)
                    wrong_btn = page.locator('[data-correct="false"]').first
                    check(f"第 1 词 {word} 答错后选项禁用（不直接给答案）",
                          wrong_btn.is_disabled(), "错误选项应禁用")
                    page.locator('[data-correct="true"]').click()
                elif len(seen) == n_new:
                    # 最后一个新词：斩词
                    page.locator('button[aria-label="斩词"]').click()
                    knocked += 1
                else:
                    page.locator('[data-correct="true"]').click()
            else:
                # 重播词（30% 位置）：答对
                page.locator('[data-correct="true"]').click()
            page.wait_for_function(JS_NEXT_WORD, arg=word)

        check("学习轮全部过关（斩 1 词、重播词出现）",
              len(seen) == n_new and knocked == 1, f"seen={len(seen)} knocked={knocked}")

        # 拼写轮：全部词拼写一遍（等"学习完成"做出口；每词等字母块渲染，防 useEffect 竞态）
        spelled = 0
        while page.locator('h2:has-text("学习完成")').count() == 0:
            word = page.locator("h2.text-3xl").first.evaluate("el => el.textContent.trim()")
            page.wait_for_selector('[data-spell-letter]', state="visible", timeout=10000)
            wl = word.lower()
            for ch in wl:
                page.locator(f'[data-spell-letter="{ch}"]').first.click()
                page.wait_for_timeout(100)
            spelled += 1
            page.wait_for_function(JS_NEXT_WORD, arg=word)
        check("拼写轮覆盖全部词", spelled == n_new, str(spelled))
    except Exception:
        page.screenshot(path=str(Path(__file__).parent / "smoke_learn_fail.png"), full_page=True)
        (Path(__file__).parent / "smoke_learn_fail.html").write_text(page.content(), encoding="utf-8")
        print("DEBUG: 失败时 URL =", page.url, flush=True)
        print("DEBUG: PAGE_ERRORS =", PAGE_ERRORS[-5:], flush=True)
        for m in CONSOLE_MSGS:
            if "debug" in m or "error" in m.lower():
                print("DEBUG CONSOLE:", m, flush=True)
        raise

    page.wait_for_selector('h2:has-text("学习完成")', state="visible")
    content = page.content()
    check("完成页显示 共 12 词 · 拼写 12 · 斩 1",
          "共 12 词" in content and "拼写 12" in content and "斩 1" in content)
    page.locator('a:has-text("返回首页")').first.click()
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(500)

    nums = dash_numbers()
    check(f"学习完成 dashboard（新词 0 / 待复习 {n_review} / 已斩 1）",
          nums == ["0", str(n_review), "1"], str(nums))

    # ---- 复习流：streak=2 词答对→自动斩；一词答错→回退并 30% 位置重播 ----
    page.goto(f"{BASE}/review")
    page.wait_for_selector('button[data-correct="true"]', state="visible", timeout=60000)

    behavior = {
        knock_word: (False, True),   # streak=2：答对即自动斩
        wrong_word: (True, False),   # 首次答错：验证回退 + 触发重播
        other_words[0]: (False, False),  # 答对：不触发斩
    }
    seen_counts = {}
    while page.locator('h2:has-text("今日复习完成")').count() == 0:
        word = page.locator("h2.text-3xl").first.evaluate("el => el.textContent.trim()")
        if word not in behavior:
            check(f"复习词 {word} 在预期集合内", False, f"预期 {sorted(behavior)}")
            raise SystemExit(1)
        seen_counts[word] = seen_counts.get(word, 0) + 1
        answer_wrong, expect_knock = behavior[word]
        if seen_counts[word] > 1:
            # 重播词（30% 位置，小队列下可能是紧邻下一张）：答对，不再斩
            answer_wrong = False
            expect_knock = False
        if answer_wrong:
            page.locator('button[data-correct="false"]').first.click()
        else:
            page.locator('button[data-correct="true"]').click()
        page.wait_for_selector('[data-result]', state="visible")
        result = page.locator('[data-result]').first
        attr = result.get_attribute("data-result")
        text = result.inner_text()
        if answer_wrong:
            check(f"{word} 首次答错判定", attr == "wrong", text)
        elif expect_knock:
            check(f"{word} 连续 3 轮全对自动斩提示", attr == "correct" and "已斩" in text, text)
        else:
            check(f"{word} 答对不触发斩", attr == "correct" and "已斩" not in text, text)
        page.locator('button:has-text("下一词")').click()
        # 等结果面板消失（重播词可能紧邻下一张，词头不变，不能等词头）
        page.wait_for_selector('[data-result]', state="detached", timeout=10000)
        page.wait_for_timeout(150)
    check("复习覆盖 3 个种子词（答错词重播 1 次）",
          sorted(seen_counts) == sorted(behavior) and seen_counts[wrong_word] >= 2, str(seen_counts))
    page.screenshot(path=str(Path(__file__).parent / "smoke_learn_02_review_done.png"), full_page=True)

    page.goto(f"{BASE}/dashboard")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(500)
    nums = dash_numbers()
    check("复习后 dashboard（待复习 0 / 已斩 2）", nums == ["0", "0", "2"], str(nums))

    # ---- /words 手动斩 → 恢复 ----
    page.goto(f"{BASE}/words")
    page.wait_for_load_state("networkidle")
    row = page.locator('li:has(button:has-text("手动斩"))').first
    word_text = row.locator("span.font-medium").first.inner_text().strip()
    row.locator('button:has-text("手动斩")').click()
    page.wait_for_selector(
        f'li:has(span.font-medium:text-is("{word_text}")) button:has-text("恢复复习")', state="visible")
    check(f"手动斩 {word_text} 成功（按钮变恢复复习）", True)
    row2 = page.locator(f'li:has(span.font-medium:text-is("{word_text}"))').first
    row2.locator('button:has-text("恢复复习")').click()
    page.wait_for_selector(
        f'li:has(span.font-medium:text-is("{word_text}")) button:has-text("手动斩")', state="visible")
    check(f"恢复复习 {word_text} 成功（按钮变手动斩）", True)

    page.goto(f"{BASE}/dashboard")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(500)
    nums = dash_numbers()
    check("恢复后 dashboard（待复习 1 / 已斩 2）", nums == ["0", "1", "2"], str(nums))
    page.screenshot(path=str(Path(__file__).parent / "smoke_learn_03_final.png"), full_page=True)

    ctx.close()
    browser.close()

# ---------- DB 层终态断言 ----------

row = db_query(
    "SELECT status, correctStreak FROM word_states ws JOIN words w ON w.id = ws.wordId"
    " WHERE ws.assignmentId = '' AND w.word = ?", (knock_word,))
check(f"{knock_word} 终态 KNOCKED streak=3", bool(row) and row[0][0] == "KNOCKED" and row[0][1] == 3, str(row))

row = db_query(
    "SELECT status, correctStreak, wrongCount FROM word_states ws JOIN words w ON w.id = ws.wordId"
    " WHERE ws.assignmentId = '' AND w.word = ?", (wrong_word,))
check(f"{wrong_word} 终态 REVIEWING streak=2 wrongCount+1（答错重播 2 次均答对）",
      bool(row) and row[0][0] == "REVIEWING" and row[0][1] == 2, str(row))

row = db_query(
    "SELECT status, correctStreak FROM word_states ws JOIN words w ON w.id = ws.wordId"
    " WHERE ws.assignmentId = '' AND w.word = ?", (other_words[0],))
check(f"{other_words[0]} 终态 REVIEWING streak=1", bool(row) and row[0][0] == "REVIEWING" and row[0][1] == 1, str(row))

learned = db_query(
    "SELECT w.word, ws.status, ws.fsrsDue FROM word_states ws"
    " JOIN words w ON w.id = ws.wordId WHERE ws.assignmentId != ''"
)
tomorrow = date.today() + timedelta(days=1)
learning_ok = True
knocked_count = 0
due_ok = True
for word, status, due in learned:
    if word == word_text:
        continue  # 手动恢复词：终态 REVIEWING，due=现在（下方单独断言）
    if status == "KNOCKED":
        knocked_count += 1
        continue
    if status != "LEARNING":
        learning_ok = False
    d = parse_dt(due)
    local = d.astimezone() if d else None
    if local is None or local.date() != tomorrow or local.hour != 0:
        due_ok = False
check(f"新学词：{n_new - 1} 词 LEARNING 且到期明日 0 点 + 1 词 KNOCKED（斩）",
      len(learned) == n_new and learning_ok and due_ok and knocked_count == 1,
      f"共 {len(learned)} 行，knocked={knocked_count}")

row = db_query(
    "SELECT status, correctStreak FROM word_states ws JOIN words w ON w.id = ws.wordId"
    " WHERE ws.assignmentId = ? AND w.word = ?", (assign_id, word_text))
check(f"手动恢复词 {word_text} 终态 REVIEWING streak=0",
      bool(row) and row[0][0] == "REVIEWING" and row[0][1] == 0, str(row))

log_count = db_query("SELECT COUNT(*) FROM review_logs")[0][0]
check("ReviewLog 流水已记录", log_count > 0, f"{log_count} 条")

check("页面无 JS 运行时错误", len(PAGE_ERRORS) == 0, "; ".join(PAGE_ERRORS[:3]))

failed = [r for r in RESULTS if not r[1]]
print(f"\n===== 结果: {len(RESULTS) - len(failed)}/{len(RESULTS)} 通过 =====")
if failed:
    for label, _, detail in failed:
        print("失败:", label, detail)
    raise SystemExit(1)
