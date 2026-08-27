# -*- coding: utf-8 -*-
"""手机端截图（iPhone 13 设备模拟）：登录 → 学生各页面截图。

用法：先启动 dev server（npm run dev），再 `python scripts/shot_mobile.py`。
产物：项目根目录 mobile-screenshots/ 下 01~09.png。
"""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BASE = "http://localhost:3001"
OUT = Path(__file__).resolve().parent.parent.parent / "mobile-screenshots"
OUT.mkdir(parents=True, exist_ok=True)

EMAIL = "student@demo.com"
PASSWORD = "demo1234"


def shot(page, name):
    path = OUT / name
    page.screenshot(path=str(path))
    print("saved", path, flush=True)


with sync_playwright() as p:
    iphone = p.devices["iPhone 13"]
    browser = p.chromium.launch(headless=True)
    ctx = browser.new_context(**iphone)
    page = ctx.new_page()
    page.set_default_timeout(30000)

    # 1. 登录页
    page.goto(f"{BASE}/login")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(600)
    shot(page, "01_login.png")

    # 学生登录
    form = page.locator("form").nth(0)
    form.locator('input[name="email"]').fill(EMAIL)
    form.locator('input[name="password"]').fill(PASSWORD)
    form.locator('button[type="submit"]').click()
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(1000)
    shot(page, "02_dashboard.png")

    # 3. 学习卡片（初始 CARD 态）
    link = page.locator('a[href^="/learn/"]').first
    if link.count() > 0:
        link.click()
        page.wait_for_load_state("networkidle")
        page.wait_for_selector('[data-correct="true"]', state="visible", timeout=60000)
        page.wait_for_timeout(600)
        shot(page, "03_learn_card.png")
        # 4. 点「提示」→ 揭晓答案
        page.locator('button[aria-label="提示"]').click()
        page.wait_for_timeout(700)
        shot(page, "04_learn_hint.png")
    else:
        print("!! dashboard 上没有 /learn/ 入口", flush=True)

    # 5. 复习卡片（四选一）
    page.goto(f"{BASE}/review")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(1000)
    shot(page, "05_review.png")

    # 6. 我的词库
    page.goto(f"{BASE}/words")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(1000)
    shot(page, "06_words.png")

    # 7. 打卡统计
    page.goto(f"{BASE}/stats")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(1000)
    shot(page, "07_stats.png")

    # 8. 自学目录
    page.goto(f"{BASE}/self-study")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(1000)
    shot(page, "08_selfstudy.png")

    # 9. 底部导航「更多」抽屉
    page.goto(f"{BASE}/dashboard")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(1000)
    more = page.locator('button:has-text("更多")').first
    if more.count() > 0:
        # force：绕过 dev 模式 Next.js 空 overlay portal 的指针拦截
        more.click(force=True, timeout=5000)
        page.wait_for_timeout(700)
        shot(page, "09_more_drawer.png")

    browser.close()

print("DONE", flush=True)
