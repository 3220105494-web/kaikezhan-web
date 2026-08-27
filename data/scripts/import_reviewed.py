# -*- coding: utf-8 -*-
"""导入辅导老师审核完成的 Excel 数据包，回写 words.json。

匹配规则：按 id 列匹配（id 缺失时退回按 word 小写匹配）。
更新规则：
- 只更新 音标(美)/音标(英)/词性/中文释义/例句(英)/例句(中)/英释 列（非空才覆盖）
- 例句(英) 非空 → exampleReviewed=true；为空 → 保持 false 且跳过例句字段
- 词条未找到的行记入报告，不中断

输出：
- data/seed/words.json（原地更新，导入后请运行 npx prisma db seed 重新灌库）
- data/seed/import_report.txt（导入统计 + 未匹配/跳过明细）

用法：python import_reviewed.py <审核完成的.xlsx>
"""
import json
import os
import sys
from datetime import datetime

from openpyxl import load_workbook

SEED = os.path.join(os.path.dirname(__file__), "..", "seed")

# 列名 → words.json 字段（只有这些列参与导入）
COLUMN_FIELD = {
    "音标(美)": "phoneticUs",
    "音标(英)": "phoneticUk",
    "词性": "pos",
    "中文释义": "translation",
    "例句(英)": "exampleEn",
    "例句(中)": "exampleCn",
    "英释": "enDefinition",
}


def load_words() -> list[dict]:
    with open(os.path.join(SEED, "words.json"), encoding="utf-8") as f:
        return json.load(f)


def parse_sheet(ws) -> list[dict]:
    """解析工作表：首行为表头，返回 [{字段: 值}]（仅 COLUMN_FIELD 中的列 + id/word）。"""
    headers: list[str] = []
    rows: list[dict] = []
    for i, row in enumerate(ws.iter_rows(values_only=True)):
        if i == 0:
            headers = [str(h).strip() if h is not None else "" for h in row]
            continue
        if row is None or all(c is None or str(c).strip() == "" for c in row):
            continue
        record = {"_row": i + 1}
        for h, v in zip(headers, row):
            if h in ("id", "word"):
                record[h] = str(v).strip() if v is not None else ""
            elif h in COLUMN_FIELD:
                record[h] = str(v).strip() if v is not None else ""
        if record.get("word"):
            rows.append(record)
    return rows


def main() -> None:
    if len(sys.argv) < 2:
        print("用法：python import_reviewed.py <审核完成的.xlsx>")
        sys.exit(1)

    wb = load_workbook(sys.argv[1], data_only=True)
    words = load_words()
    by_id = {w["id"]: w for w in words}
    by_word = {w["word"]: w for w in words}

    stats = {"updated": 0, "skipped_no_example": 0, "not_found": 0, "no_change": 0}
    report: list[str] = [f"导入报告 {datetime.now():%Y-%m-%d %H:%M}", "=" * 40]
    unmatched: list[str] = []

    for sheet_name in wb.sheetnames:
        if sheet_name == "说明":
            continue
        for row in parse_sheet(wb[sheet_name]):
            target = by_id.get(row.get("id", "")) or by_word.get(row.get("word", "").lower())
            if target is None:
                stats["not_found"] += 1
                unmatched.append(f'  [{sheet_name}] 行{row["_row"]} {row.get("word")} (id={row.get("id")})')
                continue

            changed = []
            for col, field in COLUMN_FIELD.items():
                val = row.get(col, "")
                if not val:
                    continue
                if target.get(field) != val:
                    target[field] = val
                    changed.append(field)
            if "exampleEn" in changed or target.get("exampleEn"):
                target["exampleReviewed"] = True

            if changed:
                stats["updated"] += 1
                report.append(f'  ✔ {target["word"]}: 更新 {", ".join(changed)}')
            elif target.get("exampleEn"):
                stats["no_change"] += 1
            else:
                stats["skipped_no_example"] += 1
                report.append(f'  - {target["word"]}: 例句为空，跳过')

    with open(os.path.join(SEED, "words.json"), "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False, indent=2)

    report.append("")
    report.append(f"更新 {stats['updated']} 词 / 未变化(已有例句) {stats['no_change']} 词")
    report.append(f"例句为空跳过 {stats['skipped_no_example']} 词 / 未找到 {stats['not_found']} 行")
    if unmatched:
        report.append("")
        report.append("未匹配明细（词条不在词库中）：")
        report.extend(unmatched)
    report_path = os.path.join(SEED, "import_report.txt")
    with open(report_path, "w", encoding="utf-8") as f:
        f.write("\n".join(report))

    print(f"导入完成：更新 {stats['updated']}，跳过 {stats['skipped_no_example']}，未找到 {stats['not_found']}")
    print(f"报告：{report_path}")
    print("下一步：cd web && npx prisma db seed 重新灌库")


if __name__ == "__main__":
    main()
