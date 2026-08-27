# -*- coding: utf-8 -*-
"""生成 PWA 图标：品牌蓝圆角方块 + 白色斩痕（与 components/icons.tsx BrandMark 一致）。
输出 web/public/icons/icon-{192,512}.png
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
OUT = Path(__file__).resolve().parent.parent.parent / "web" / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

BLUE = (43, 84, 232, 255)  # #2b54e8
WHITE = (255, 255, 255, 255)


def make_icon(size: int) -> None:
    # viewBox 28 → 比例
    s = size / 28.0
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = 7 * s  # 圆角
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=BLUE)
    w = max(2, int(2.4 * s))  # 线宽
    # 主斩痕 (9.2,18.8)->(18.8,9.2)
    d.line([(9.2 * s, 18.8 * s), (18.8 * s, 9.2 * s)], fill=WHITE, width=w)
    # 副笔 (15.4,9.2)->(18.8,12.6)
    d.line([(15.4 * s, 9.2 * s), (18.8 * s, 12.6 * s)], fill=WHITE, width=w)
    img.save(OUT / f"icon-{size}.png")
    print(f"icon-{size}.png 生成")


make_icon(192)
make_icon(512)


def make_apple_icon() -> None:
    """iOS 主屏图标：180×180，不透明白底（iOS 不自动加圆角，需自带圆角方角）"""
    size = 180
    s = size / 28.0
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = 7 * s
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=BLUE)
    w = max(2, int(2.4 * s))
    d.line([(9.2 * s, 18.8 * s), (18.8 * s, 9.2 * s)], fill=WHITE, width=w)
    d.line([(15.4 * s, 9.2 * s), (18.8 * s, 12.6 * s)], fill=WHITE, width=w)
    img.save(OUT / "apple-touch-icon.png")
    print("apple-touch-icon.png 生成")


make_apple_icon()
print("done")
