# -*- coding: utf-8 -*-
# Phase 5 全流程验收：S5 自学选词 / S6 学习计划 / S7 掌握状态 / S9 打卡统计 / S10 错题本
import os
import sqlite3
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BASE = os.environ.get("SMOKE_BASE", "http://localhost:3000")
WEB_DIR = Path(__file__).resolve().parent.parent
DB_PATH = WEB_DIR / "dev.db"
RESULTS = []
PAGE_ERRORS = []


def check(label, ok, detail=""):
    RESULTS.append((label, ok, detail))
    print(("PASS" if ok else "FAIL"), label, detail, flush=True)


def db_query(sql, params=()):
    con = sqlite3.connect("file:" + str(DB_PATH) + "?mode=ro", uri=True, timeout=5)
    try:
        return con.execute(sql, params).fetchall()
    finally:
        con.close()


def db_write(sql, params=()):
    con = sqlite3.connect(str(DB_PATH), timeout=5)
    try:
        con.execute(sql, params)
        con.commit()
    finally:
        con.close()


try:
    with urlopen(BASE + "/login", timeout=3) as resp:
        assert resp.status == 200
    check("dev server 运行中", True, BASE)
except Exception:
    check("dev server 运行中", False, "请先在 web 目录执行 npm run dev")
    raise SystemExit(1)

proc = subprocess.run(["cmd", "/c", "npx", "prisma", "db", "seed"], cwd=str(WEB_DIR), capture_output=True, text=True, encoding="utf-8", errors="replace")
check("seed 重置", proc.returncode == 0, "幂等清空重灌" if proc.returncode == 0 else proc.stderr[-300:])
if proc.returncode != 0:
    raise SystemExit(1)

student_id = db_query("SELECT id FROM users WHERE email='student@demo.com'")[0][0]
row = db_query("SELECT id, word FROM words WHERE inKaogang=1 AND isPhrase=0 AND word NOT IN ('a','ability','able') ORDER BY word LIMIT 1")[0]
wrong_word_id, wrong_word_text = row
future = (datetime.now(timezone.utc) + timedelta(days=1)).strftime("%Y-%m-%dT%H:%M:%S.000+00:00")
now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000+00:00")
db_write(
    "INSERT INTO word_states (id, userId, wordId, assignmentId, status, fsrsState, fsrsStability, fsrsDifficulty, fsrsDue, fsrsReps, fsrsLapses, fsrsScheduledDays, fsrsElapsedDays, correctStreak, wrongCount, createdAt) "
    "VALUES ('phase5_wrongbook', ?, ?, '', 'LEARNING', 1, 2.5, 5.0, ?, 2, 0, 1, 0, 0, 3, ?)",
    (student_id, wrong_word_id, future, now_iso),
)
check("错题本测试数据已写入", True, wrong_word_text + " wrongCount=3")

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    ctx = browser.new_context()
    page = ctx.new_page()
    page.on("pageerror", lambda e: PAGE_ERRORS.append(str(e)))

    page.goto(BASE + "/login")
    page.wait_for_load_state("networkidle")
    form = page.locator("form").nth(0)
    form.locator('input[name="email"]').fill("student@demo.com")
    form.locator('input[name="password"]').fill("demo1234")
    form.locator('button[type="submit"]').click()
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(800)
    check("学生登录跳转 /dashboard", page.url.endswith("/dashboard"), page.url)

    page.goto(BASE + "/self-study")
    page.wait_for_load_state("networkidle")
    content = page.content()
    check("S5 自学目录渲染", "考纲库" in content and "教材" in content)

    page.goto(BASE + "/self-study/7a_u_starter-unit-1")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(600)
    head = page.locator("h2.text-3xl").first
    check("S5 自学学习流渲染词头", head.count() > 0, head.inner_text() if head.count() else "")
    # 新学习流：斩词直接过关（写入 WordState KNOCKED）
    page.locator('button[aria-label="斩词"]').click()
    page.wait_for_timeout(1200)
    selfstudy_rows = db_query("SELECT COUNT(*) FROM word_states WHERE assignmentId='' AND userId=?", (student_id,))[0][0]
    check("S5 自学过关写入 WordState", selfstudy_rows >= 2, str(selfstudy_rows) + " 行")

    page.goto(BASE + "/plan")
    page.wait_for_load_state("networkidle")
    slider = page.locator('input[type="range"]')
    check("S6 计划页滑块渲染", slider.count() > 0)
    slider.evaluate("""el => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, '25');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }""")
    page.wait_for_timeout(300)
    target_label = page.locator("[data-daily-target]")
    check("S6 滑块即时显示 25 词", target_label.count() > 0 and target_label.inner_text().strip() == "25 词", target_label.inner_text().strip() if target_label.count() else "")
    page.get_by_role("button", name="保存计划").click()
    page.wait_for_timeout(1000)
    check("S6 计划保存提示", "计划已保存" in page.content())

    page.goto(BASE + "/dashboard")
    page.wait_for_load_state("networkidle")
    dash = page.content()
    check("S6 dashboard 显示每日目标 25 词", "每日目标" in dash and "25" in dash)

    page.goto(BASE + "/words")
    page.wait_for_load_state("networkidle")
    words_content = page.content()
    check("S7 掌握总览条", all(k in words_content for k in ["已斩", "复习中", "学习中", "薄弱词"]))
    page.get_by_role("link", name="薄弱词").first.click()
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(400)
    check("S7 薄弱词 tab 出现错题本词", wrong_word_text in page.content(), wrong_word_text)

    page.goto(BASE + "/stats")
    page.wait_for_load_state("networkidle")
    stats_content = page.content()
    check("S9 统计 KPI", "连续打卡" in stats_content and "累计斩词" in stats_content)
    check("S9 今日已打卡", "今日已打卡" in stats_content)
    makeup_btns = page.locator("[data-makeup-date]")
    if makeup_btns.count() > 0:
        makeup_btns.first.click()
        page.wait_for_timeout(1000)
        check("S9 补签成功", "补签" in page.content())
    else:
        check("S9 补签候选（近 7 天无空缺）", True, "跳过")

    page.goto(BASE + "/wrong-book")
    page.wait_for_load_state("networkidle")
    wrong_content = page.content()
    check("S10 错题本列出词", wrong_word_text in wrong_content, wrong_word_text)
    re_btn = page.get_by_role("button", name="重新复习").first
    check("S10 出现重新复习按钮", re_btn.count() > 0)
    re_btn.click()
    page.wait_for_timeout(1000)
    status_after = db_query("SELECT status FROM word_states WHERE id='phase5_wrongbook'")[0][0]
    check("S10 重新复习后 REVIEWING", status_after == "REVIEWING", status_after)

    check("页面无 JS 运行时错误", len(PAGE_ERRORS) == 0, "; ".join(PAGE_ERRORS[:3]))
    browser.close()

failed = [r for r in RESULTS if not r[1]]
print("")
print("===== 结果: " + str(len(RESULTS) - len(failed)) + "/" + str(len(RESULTS)) + " 通过 =====")
if failed:
    for label, _, detail in failed:
        print("失败:", label, detail)
    raise SystemExit(1)
