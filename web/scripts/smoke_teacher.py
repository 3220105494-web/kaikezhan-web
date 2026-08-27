# -*- coding: utf-8 -*-
"""Phase 4 老师端全流程验收（HANDOFF §10）：班级管理 → 词库选词 → 发布课课练 → 学生过关 → 完成度矩阵 → 关闭/重开。

前置条件：
- web 目录 `npm run dev` 已在运行（脚本会自检 http://localhost:3000）
- 脚本自动重置 seed（`npx prisma db seed`，幂等清空重灌），可重复跑

流程与断言：
1. 重置 seed → 老师登录 → /teacher 工作台（侧边导航 + KPI + 最近课课练）
2. /teacher/classes 创建班级"验收测试班" → 邀请码生成；批量创建 张三/李四 → 名单可见
3. /teacher/wordlists 七年级上 → Starter Unit 1 → 勾选 2 词 → 悬浮条计数 2 → 去发布
4. /teacher/assignments 发布表单自动带入 2 词 → 填标题/班级/截止 → 发布 → 列表出现
5. 学生 张三 登录 → 学习 2 词 → /words 手动斩 2 词 → 登出
6. 老师登录 → 完成度矩阵：张三"全部已斩"、李四"未开始"高亮、薄弱词表 2 行、逐词详情页
7. /teacher/assignments 关闭（两步确认）→ 已关闭；重新开放 → 进行中；延长期限
8. DB 终态断言：班级/成员/课课练词集快照/张三 2 词 KNOCKED/状态 ACTIVE
"""
import os
import sqlite3
import subprocess
import sys
import time
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BASE = os.environ.get("SMOKE_BASE", "http://localhost:3000")
WEB_DIR = Path(__file__).resolve().parent.parent
DB_PATH = WEB_DIR / "dev.db"
RESULTS = []
PAGE_ERRORS = []

# 等下一词：h2（text-3xl 词头）变化，或出现完成页（同 smoke_learn.py）
JS_NEXT_WORD = """(old) => {
  const h = document.querySelector('h2.text-3xl');
  if (h && h.textContent.trim() !== old) return true;
  return document.body.innerText.includes('学习完成');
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


def login(page, email: str, password: str, expect_url: str) -> None:
    page.goto(f"{BASE}/login")
    page.wait_for_load_state("networkidle")
    form = page.locator("form").nth(0)
    form.locator('input[name="email"]').fill(email)
    form.locator('input[name="password"]').fill(password)
    form.locator('button[type="submit"]').click()
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(600)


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

# ---------- Playwright 全流程 ----------

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    ctx = browser.new_context()
    page = ctx.new_page()
    page.set_default_timeout(30000)
    page.on("pageerror", lambda e: PAGE_ERRORS.append(str(e)))

    # ---- 1. 老师登录 → 工作台 ----
    login(page, "teacher@demo.com", "demo1234", "/teacher")
    check("老师登录跳转 /teacher", page.url.endswith("/teacher"), page.url)
    page.wait_for_selector('a[href="/teacher/classes"]', state="visible")
    check("侧边导航渲染（班级管理入口）", page.locator('a[href="/teacher/classes"]').count() >= 1)
    body = page.content()
    check("工作台 KPI 显示班级/学生/课课练", "我的班级" in body and "进行中课课练" in body)
    check("最近课课练显示演示任务", 'Starter Unit 1 课课练（演示）' in body)
    page.screenshot(path=str(Path(__file__).parent / "smoke_teacher_01_dashboard.png"), full_page=True)

    # ---- 2. 班级管理：创建班级 + 批量建学生 ----
    page.goto(f"{BASE}/teacher/classes")
    page.wait_for_load_state("networkidle")
    page.locator('[data-testid="class-name-input"]').fill("验收测试班")
    page.locator('[data-testid="create-class-btn"]').click()
    page.wait_for_selector('[data-testid="new-invite-code"]', state="visible")
    invite_code = page.locator('[data-testid="new-invite-code"]').inner_text().strip()
    check(f"创建班级成功，邀请码 {invite_code}", len(invite_code) == 6, invite_code)
    page.wait_for_selector('[data-testid="class-card-验收测试班"]', state="visible")
    check("班级卡片出现", True)

    page.locator('[data-testid="class-card-验收测试班"] button:has-text("学生名单")').click()
    page.wait_for_selector('[data-testid="student-rows"]', state="visible")
    page.locator('[data-testid="student-rows"]').fill("张三, zhangsan@test.com\n李四, lisi@test.com")
    page.locator('[data-testid="student-password"]').fill("test1234")
    page.locator('[data-testid="batch-create-btn"]').click()
    page.wait_for_selector('[data-testid="batch-result"]', state="visible")
    result_text = page.locator('[data-testid="batch-result"]').inner_text()
    check("批量创建 2 名学生", "新增 2 人" in result_text, result_text)
    page.wait_for_selector('td:has-text("zhangsan@test.com")', state="visible")
    check("名单显示张三/李四", page.locator('td:has-text("lisi@test.com")').count() == 1)

    # ---- 3. 词库选词：七年级上 → Starter Unit 1 → 勾选 2 词 ----
    page.goto(f"{BASE}/teacher/wordlists")
    page.wait_for_load_state("networkidle")
    page.locator('[data-testid="volume-7a"]').click()
    page.wait_for_load_state("networkidle")
    page.wait_for_selector('[data-testid="unit-7a_u_starter-unit-1"]', state="visible")
    page.locator('[data-testid="unit-7a_u_starter-unit-1"]').click()
    page.wait_for_load_state("networkidle")
    page.wait_for_selector('[data-testid="word-table"] input[type="checkbox"]', state="visible")
    word_checkboxes = page.locator('[data-testid="word-table"] input[type="checkbox"]')
    n_words = word_checkboxes.count()
    check("Starter Unit 1 词表渲染", n_words > 0, f"{n_words} 词/页")
    word_checkboxes.nth(0).click()
    word_checkboxes.nth(1).click()
    page.wait_for_selector('[data-testid="selection-count"]', state="visible")
    count = page.locator('[data-testid="selection-count"]').inner_text().strip()
    check("悬浮选词条计数 = 2", count == "2", count)
    page.screenshot(path=str(Path(__file__).parent / "smoke_teacher_02_wordlists.png"), full_page=True)
    page.locator('[data-testid="go-publish"]').click()
    page.wait_for_load_state("networkidle")

    # ---- 4. 发布课课练 ----
    page.wait_for_selector('[data-testid="publish-form"]', state="visible")
    page.wait_for_selector('[data-testid="publish-selected-count"]', state="visible")
    page.wait_for_function(
        "() => document.querySelector('[data-testid=\"publish-selected-count\"]').textContent.trim() === '2'",
        timeout=10000,
    )
    check("发布表单自动带入词库页勾选的 2 词", True)
    page.locator('[data-testid="assign-title"]').fill("验收课课练")
    page.locator('[data-testid="assign-class"]').select_option(label="验收测试班")
    page.locator('[data-testid="assign-due"]').fill("2026-09-10T20:00")
    page.locator('[data-testid="publish-btn"]').click()
    page.wait_for_selector('a[data-testid="go-progress"]', state="visible")
    check("发布成功，出现完成度入口", True)
    page.wait_for_selector('[data-testid="assignment-验收课课练"]', state="visible")
    check("已发布列表出现新课课练", True)
    page.screenshot(path=str(Path(__file__).parent / "smoke_teacher_03_published.png"), full_page=True)

    # 从 DB 取新班级/课课练 id（后续导航与终态断言共用）
    cls_id, = db_query("SELECT id FROM classes WHERE name = '验收测试班'")[0]
    assign_id, = db_query("SELECT id FROM assignments WHERE title = '验收课课练'")[0]

    # ---- 5. 学生 张三 过关 + 手动斩 ----
    login(page, "zhangsan@test.com", "test1234", "/dashboard")
    check("张三登录跳转 /dashboard", page.url.endswith("/dashboard"), page.url)
    page.goto(f"{BASE}/learn/{assign_id}")
    page.wait_for_selector('[data-correct="true"]', state="visible", timeout=60000)

    # 学习轮：四选一答对过关（2 词）
    for i in range(2):
        word = page.locator("h2.text-3xl").first.evaluate("el => el.textContent.trim()")
        page.locator('[data-correct="true"]').click()
        page.wait_for_function(JS_NEXT_WORD, arg=word)
    # 拼写轮：2 词全拼写
    for i in range(2):
        word = page.locator("h2.text-3xl").first.evaluate("el => el.textContent.trim()")
        page.wait_for_selector('[data-spell-letter]', state="visible", timeout=10000)
        for ch in word.lower():
            page.locator(f'[data-spell-letter="{ch}"]').first.click()
            page.wait_for_timeout(100)
        page.wait_for_function(JS_NEXT_WORD, arg=word)
    page.wait_for_selector('h2:has-text("学习完成")', state="visible")
    check("张三完成 2 词学习", True)

    page.goto(f"{BASE}/words")
    page.wait_for_load_state("networkidle")
    for _ in range(2):
        row = page.locator('li:has(button:has-text("手动斩"))').first
        row.locator('button:has-text("手动斩")').click()
        page.wait_for_selector('li:has(button:has-text("恢复复习"))', state="visible")
    check("张三手动斩 2 词", True)

    # ---- 6. 完成度矩阵 ----
    login(page, "teacher@demo.com", "demo1234", "/teacher")
    page.goto(f"{BASE}/teacher/progress?classId={cls_id}&assignmentId={assign_id}")
    page.wait_for_selector('[data-testid="student-matrix"]', state="visible")
    zs_row = page.locator('[data-testid="matrix-张三"]')
    ls_row = page.locator('[data-testid="matrix-李四"]')
    check("矩阵包含张三/李四", zs_row.count() == 1 and ls_row.count() == 1)
    check("张三显示全部已斩", "全部已斩" in zs_row.inner_text())
    check("李四显示未开始高亮", "未开始" in ls_row.inner_text())
    weak_rows = page.locator('[data-testid="weak-words"] tbody tr')
    check("薄弱词表 2 行（李四未学）", weak_rows.count() == 2, f"{weak_rows.count()} 行")
    page.screenshot(path=str(Path(__file__).parent / "smoke_teacher_04_matrix.png"), full_page=True)

    page.locator('[data-testid="student-detail-张三"]').click()
    page.wait_for_selector('[data-testid="student-word-table"]', state="visible")
    detail_body = page.locator('[data-testid="student-word-table"]').inner_text()
    check("张三逐词详情 2 词均为已斩", detail_body.count("已斩") == 2, detail_body[:80])
    page.goto(f"{BASE}/teacher/assignments")
    page.wait_for_load_state("networkidle")

    # ---- 7. 关闭 → 重开 → 延长期限 ----
    assign_row = page.locator('[data-testid="assignment-验收课课练"]')
    toggle = assign_row.locator('[data-testid^="toggle-"]')
    toggle.click()
    page.wait_for_selector('button:has-text("确认关闭？")', state="visible")
    check("关闭课课练两步确认", True)
    toggle.click()
    page.wait_for_selector('text=已关闭', state="visible")
    check("课课练状态变为已关闭", True)

    reopen = assign_row.locator('button:has-text("重新开放")')
    reopen.click()
    page.wait_for_selector('text=进行中', state="visible")
    check("重新开放成功", True)

    assign_row.locator('button:has-text("延长期限")').click()
    ext_input = assign_row.locator('[data-testid^="extend-input-"]')
    ext_input.wait_for(state="visible")
    ext_input.fill("2026-09-20T20:00")
    assign_row.locator('button:has-text("保存")').click()
    page.wait_for_selector('text=9/20 20:00', state="visible", timeout=15000)
    check("延长期限生效（9/20 20:00）", True)

    check("页面无 JS 运行时错误", len(PAGE_ERRORS) == 0, "; ".join(PAGE_ERRORS[:3]))

    ctx.close()
    browser.close()

# ---------- DB 层终态断言 ----------

row = db_query("SELECT inviteCode FROM classes WHERE name = '验收测试班'")
check("DB：班级邀请码已写入", bool(row) and len(row[0][0]) == 6, str(row))

n_members = db_query("SELECT COUNT(*) FROM class_members cm JOIN classes c ON c.id = cm.classId WHERE c.name = '验收测试班'")[0][0]
check("DB：班级 2 名成员", n_members == 2, f"{n_members} 人")

n_words = db_query("SELECT COUNT(*) FROM assignment_words aw JOIN assignments a ON a.id = aw.assignmentId WHERE a.title = '验收课课练'")[0][0]
check("DB：课课练词集快照 2 词", n_words == 2, f"{n_words} 词")

zs = db_query(
    "SELECT COUNT(*) FROM word_states ws JOIN users u ON u.id = ws.userId"
    " JOIN assignments a ON a.id = ws.assignmentId"
    " WHERE u.email = 'zhangsan@test.com' AND a.title = '验收课课练' AND ws.status = 'KNOCKED'",
)[0][0]
check("DB：张三 2 词 KNOCKED", zs == 2, f"{zs} 词")

ls = db_query(
    "SELECT COUNT(*) FROM word_states ws JOIN users u ON u.id = ws.userId WHERE u.email = 'lisi@test.com'",
)[0][0]
check("DB：李四无学习记录（未开始）", ls == 0, f"{ls} 行")

status = db_query("SELECT status, dueDate FROM assignments WHERE title = '验收课课练'")[0]
check("DB：课课练终态 ACTIVE 且截止延至 9月20日", status[0] == "ACTIVE" and "09-20" in str(status[1]), str(status))

logs = db_query("SELECT COUNT(*) FROM review_logs rl JOIN users u ON u.id = rl.userId WHERE u.email = 'zhangsan@test.com'")[0][0]
check("DB：张三作答流水已记录", logs > 0, f"{logs} 条")

failed = [r for r in RESULTS if not r[1]]
print(f"\n===== 结果: {len(RESULTS) - len(failed)}/{len(RESULTS)} 通过 =====")
if failed:
    for label, _, detail in failed:
        print("失败:", label, detail)
    raise SystemExit(1)
