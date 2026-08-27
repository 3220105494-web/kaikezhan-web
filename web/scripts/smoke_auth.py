# -*- coding: utf-8 -*-
"""冒烟测试：真实登录流程（学生 + 老师）"""
from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
RESULTS = []


def check(label: str, ok: bool, detail: str = "") -> None:
    RESULTS.append((label, ok, detail))
    print(("✓" if ok else "✗"), label, detail)


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)

    # ---- 学生登录 ----
    ctx = browser.new_context()
    page = ctx.new_page()
    page.goto(f"{BASE}/login")
    page.wait_for_load_state("networkidle")
    check("登录页加载", "登录" in page.content())

    # 登录表单第一个 form（登录），第二个是注册
    login_form = page.locator("form").nth(0)
    login_form.locator('input[name="email"]').fill("student@demo.com")
    login_form.locator('input[name="password"]').fill("demo1234")
    login_form.locator('button[type="submit"]').click()
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(1000)

    url = page.url
    content = page.content()
    check("学生登录后跳转 /dashboard", url.endswith("/dashboard"), url)
    check("dashboard 显示学生姓名", "演示学生" in content)
    check("dashboard 显示已斩单词卡片", "已斩单词" in content)
    check("dashboard 显示课课练", "Starter Unit 1 课课练" in content)
    page.screenshot(path="smoke_student.png", full_page=True)
    ctx.close()

    # ---- 老师登录 ----
    ctx = browser.new_context()
    page = ctx.new_page()
    page.goto(f"{BASE}/login")
    page.wait_for_load_state("networkidle")
    login_form = page.locator("form").nth(0)
    login_form.locator('input[name="email"]').fill("teacher@demo.com")
    login_form.locator('input[name="password"]').fill("demo1234")
    login_form.locator('button[type="submit"]').click()
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(1000)

    url = page.url
    content = page.content()
    check("老师登录后跳转 /teacher", url.endswith("/teacher"), url)
    check("工作台显示老师姓名", "演示老师" in content)
    check("工作台显示班级与邀请码", "初一(1)班" in content and "DEMO7A01" in content)
    check("工作台显示词库统计", "考纲词 2219" in content)
    page.screenshot(path="smoke_teacher.png", full_page=True)
    ctx.close()

    # ---- 错误密码 ----
    ctx = browser.new_context()
    page = ctx.new_page()
    page.goto(f"{BASE}/login")
    page.wait_for_load_state("networkidle")
    login_form = page.locator("form").nth(0)
    login_form.locator('input[name="email"]').fill("student@demo.com")
    login_form.locator('input[name="password"]').fill("wrongpass")
    login_form.locator('button[type="submit"]').click()
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(800)
    check("错误密码显示提示", "密码错误" in page.content())
    ctx.close()

    browser.close()

failed = [r for r in RESULTS if not r[1]]
print(f"\n===== 结果: {len(RESULTS) - len(failed)}/{len(RESULTS)} 通过 =====")
if failed:
    for label, _, detail in failed:
        print("失败:", label, detail)
    raise SystemExit(1)
