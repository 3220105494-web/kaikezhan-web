# -*- coding: utf-8 -*-
"""导出词条审核数据包（Excel），交给辅导老师线下审核。

输入（data/seed/）：
- words.json       统一词条表（含 AI 生成的例句/英释草案）
- wordlists.json   双词库定义

输出（data/exports/）：
- review_package_<日期>.xlsx
  工作表：
  - 说明：填写规范（可改哪些列、例句要求、回传方式）
  - 考纲库：inKaogang=true 的词条（按字母序）
  - 教材库：按册→单元→词序排列，含"所属单元"列

列约定（A-L）：id / word / 短语? / 音标(美) / 音标(英) / 词性 / 中文释义 /
例句(英) / 例句(中) / 英释 / 所属单元 / 备注
审核只改 音标/词性/释义/例句/英释/备注 列；id 与 word 用于回导匹配，勿改。

用法：python export_review_package.py
"""
import json
import os
from datetime import datetime

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

SEED = os.path.join(os.path.dirname(__file__), "..", "seed")
EXPORTS = os.path.join(os.path.dirname(__file__), "..", "exports")

HEADERS = ["id", "word", "短语?", "音标(美)", "音标(英)", "词性", "中文释义",
           "例句(英)", "例句(中)", "英释", "所属单元", "备注"]
EDITABLE = {"音标(美)", "音标(英)", "词性", "中文释义", "例句(英)", "例句(中)", "英释", "备注"}
COL_WIDTHS = [10, 20, 6, 16, 16, 8, 34, 42, 34, 30, 20, 20]


def load_json(name: str) -> list | dict:
    """加载 data/seed/ 下的 JSON。"""
    path = os.path.join(SEED, name)
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def write_sheet(ws, rows: list[dict]) -> None:
    """写入表头 + 数据行，样式：表头加粗填色、冻结首行、自动筛选。"""
    header_fill = PatternFill("solid", fgColor="4472C4")
    header_font = Font(bold=True, color="FFFFFF")
    editable_fill = PatternFill("solid", fgColor="FFF2CC")  # 可编辑列淡黄提示

    ws.append(HEADERS)
    for col, h in enumerate(HEADERS, start=1):
        cell = ws.cell(row=1, column=col)
        cell.font = header_font
        cell.fill = header_fill if h not in EDITABLE else PatternFill("solid", fgColor="2E75B6")
        cell.alignment = Alignment(horizontal="center")
        ws.column_dimensions[get_column_letter(col)].width = COL_WIDTHS[col - 1]
    # 可编辑列在说明页声明即可，这里统一表头样式
    for r in rows:
        ws.append(r)

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(HEADERS))}{ws.max_row}"


def main() -> None:
    words: list[dict] = load_json("words.json")
    lists: list[dict] = load_json("wordlists.json")

    by_word = {w["word"]: w for w in words}
    kaogang_rows: list[dict] = []
    for w in sorted(words, key=lambda x: x["word"]):
        if not w.get("inKaogang"):
            continue
        kaogang_rows.append([
            w["id"], w["word"], "是" if w.get("isPhrase") else "",
            w.get("phoneticUs") or "", w.get("phoneticUk") or "",
            w.get("pos") or "", w.get("translation") or "",
            w.get("exampleEn") or "", w.get("exampleCn") or "",
            w.get("enDefinition") or "", "", "",
        ])

    # 教材库：非考纲词去重（一词只审一次），所属单元列出全部出处，按册序
    unit_of_word: dict[str, list[str]] = {}
    volume_order: list[str] = []
    for lst in lists:
        if lst.get("type") == "KAOGANG" or lst["listId"] == "kaogang":
            continue
        if lst["volume"] not in volume_order:
            volume_order.append(lst["volume"])
        for word in lst["words"]:
            unit_of_word.setdefault(word, []).append(f'{lst["volume"]} {lst["unit"]}')
    textbook_rows: list[dict] = []
    for word, units in unit_of_word.items():
        w = by_word.get(word)
        if w is None or w.get("inKaogang"):
            continue  # 考纲词已在"考纲库"表
        textbook_rows.append([
            w["id"], w["word"], "是" if w.get("isPhrase") else "",
            w.get("phoneticUs") or "", w.get("phoneticUk") or "",
            w.get("pos") or "", w.get("translation") or "",
            w.get("exampleEn") or "", w.get("exampleCn") or "",
            w.get("enDefinition") or "", "; ".join(units), "",
        ])
    textbook_rows.sort(key=lambda r: (volume_order.index(r[10].split()[0]) if r[10].split() and r[10].split()[0] in volume_order else 99, r[1]))

    wb = Workbook()
    # 说明页
    intro = wb.active
    intro.title = "说明"
    notes = [
        ["词条审核数据包使用说明"],
        [],
        ["1. 本表数据来自系统词库（考纲库 + 人教版教材单元库），审核后交回即可导入系统。"],
        ["2. 可修改的列：音标(美) / 音标(英) / 词性 / 中文释义 / 例句(英) / 例句(中) / 英释 / 备注。"],
        ["3. 请勿修改 id、word、短语?、所属单元 列——它们是回导时匹配词条的凭据。"],
        ["4. 例句(英) 要求：完整句子，6-12 个单词，词汇不超出初中（中考约1600词）范围，场景贴近校园/日常。"],
        ["5. 例句(中) 是对应的中文翻译；英释 用比原词更简单的英语解释（5-15 词）。"],
        ["6. 例句留空的行视为\"未完成\"，导入时跳过且不标记过审；填了例句即视为该词过审。"],
        ["7. 一词同时属考纲库和教材单元的，只在\"考纲库\"表出现一次（例句按词存储，两库共享）；"],
        ["   教材库表仅含非考纲词，\"所属单元\"列出该词出现的全部单元。"],
        ["8. 可整列拖拽复制、用筛选功能只看缺例句的行（筛选：例句(英) 为空）。"],
        ["9. 完成后请保持原文件名回传（或另存时保持 xlsx 格式），交给系统管理员导入。"],
    ]
    for row in notes:
        intro.append(row)
    intro.column_dimensions["A"].width = 100
    for i, row in enumerate(intro.iter_rows(), start=1):
        if i == 1:
            row[0].font = Font(bold=True, size=14)

    ws_kg = wb.create_sheet("考纲库")
    write_sheet(ws_kg, kaogang_rows)
    ws_tb = wb.create_sheet("教材库")
    write_sheet(ws_tb, textbook_rows)

    os.makedirs(EXPORTS, exist_ok=True)
    out = os.path.join(EXPORTS, f"review_package_{datetime.now():%Y%m%d}.xlsx")
    wb.save(out)
    print(f"导出完成：{out}")
    print(f"考纲库 {len(kaogang_rows)} 词，教材库 {len(textbook_rows)} 行")
    done = sum(1 for r in kaogang_rows if r[7])
    print(f"考纲库已有例句 {done} 词，缺例句 {len(kaogang_rows) - done} 词")


if __name__ == "__main__":
    main()
