# -*- coding: utf-8 -*-
# 发音接入验收：美音/英音切换 + 播放 URL 正确（mp3 优先，缺失回退 TTS）
import subprocess
import sys
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BASE = "http://localhost:3000"
WEB_DIR = Path(__file__).resolve().parent.parent
RESULTS = []
PAGE_ERRORS = []


def check(label, ok, detail=""):
    RESULTS.append((label, ok, detail))
    print(("PASS" if ok else "FAIL"), label, detail, flush=True)


try:
    with urlopen(BASE + "/login", timeout=3) as r:
        assert r.status == 200
    check("dev server 运行中", True, BASE)
except Exception:
    check("dev server 运行中", False, "先 npm run dev")
    raise SystemExit(1)

subprocess.run(["cmd", "/c", "npx", "prisma", "db", "seed"], cwd=str(WEB_DIR), capture_output=True, text=True, encoding="utf-8", errors="replace")

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    ctx = browser.new_context()
    page = ctx.new_page()
    page.on("pageerror", lambda e: PAGE_ERRORS.append(str(e)))

    page.goto(BASE + "/login")
    page.wait_for_load_state("networkidle")
    f = page.locator("form").nth(0)
    f.locator('input[name="email"]').fill("student@demo.com")
    f.locator('input[name="password"]').fill("demo1234")
    f.locator('button[type="submit"]').click()
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(800)

    toggle = page.locator("[data-testid='accent-toggle']").first
    check("口音开关渲染", toggle.count() > 0)

    uk_btn = page.get_by_role("button", name="英音").first
    uk_btn.click()
    page.wait_for_timeout(300)
    check("英音选中态", uk_btn.get_attribute("aria-pressed") == "true")
    check("localStorage 持久化 uk", page.evaluate("() => localStorage.getItem('accent')") == "uk")

    page.goto(BASE + "/review")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(500)
    audio_urls = []
    page.on("request", lambda req: audio_urls.append(req.url) if "/audio/" in req.url else None)
    page.locator("button[aria-label='播放发音']").first.click()
    page.wait_for_timeout(1500)
    check("英音 mp3 请求 uk-sonia/a.mp3", any("/uk-sonia/a.mp3" in u for u in audio_urls), " | ".join(audio_urls[:3]))

    page.get_by_role("button", name="美音").first.click()
    page.wait_for_timeout(300)
    audio_urls.clear()
    page.locator("button[aria-label='播放发音']").first.click()
    page.wait_for_timeout(1500)
    check("美音 mp3 请求 us-aria/a.mp3", any("/us-aria/a.mp3" in u for u in audio_urls), " | ".join(audio_urls[:3]))

    check("页面无 JS 运行时错误", len(PAGE_ERRORS) == 0, "; ".join(PAGE_ERRORS[:3]))
    browser.close()

failed = [r for r in RESULTS if not r[1]]
print("")
print("===== 结果: " + str(len(RESULTS) - len(failed)) + "/" + str(len(RESULTS)) + " 通过 =====")
if failed:
    for label, _, detail in failed:
        print("失败:", label, detail)
    raise SystemExit(1)
