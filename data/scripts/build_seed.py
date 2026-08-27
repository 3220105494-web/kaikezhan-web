# -*- coding: utf-8 -*-
"""构建双词库 seed 数据。

输入（data/raw/）：
- ecdict.csv                     ECDICT 全量词库（全量查找补音标/释义，zk 标签筛考纲）
- english-test/grade*.json       人教版按单元结构（7a-8b 为2024新版，9 为2012旧版）
- qwerty-learner/PEPChuZhong*.json  人教分册（音标）
- qwerty-learner/ZhongKaoHeXin.json 中考核心词

输出（data/seed/）：
- words.json      统一词条表（教材词 ∪ 考纲词，含 isPhrase 标记）
- wordlists.json  双词库定义（48 个教材单元 + 考纲库，含教材版本标注）
- phrases.json    教材词组表（sb's / ... 等短语条目，仅显示用）
- build_report.txt 校验报告 + 待人工补词清单

用法：python build_seed.py（在 data/scripts 下执行）
"""
import csv
import glob
import json
import os
import random
import re
from collections import OrderedDict

RAW = os.path.join(os.path.dirname(__file__), "..", "raw")
SEED = os.path.join(os.path.dirname(__file__), "..", "seed")

DOT_WHITELIST = {"mr", "mrs", "ms", "dr", "st"}
WORD_RE = re.compile(r"^[a-zA-Z][a-zA-Z' -]*$")
# 从释义文本前缀提取词性："n. 社会；…" / "vt. 完成…" / "a. 好的…" / "interj. 喂"
POS_PREFIX_RE = re.compile(r"^(n\.|v\.|vt\.|vi\.|adj\.|a\.|adv\.|ad\.|prep\.|conj\.|pron\.|interj\.|int\.|num\.|art\.|aux\.|modal\.|det\.|abbr\.)\s")
POS_ALIAS = {"a.": "adj.", "ad.": "adv.", "int.": "interj."}


def clean_word(w: str) -> str | None:
    """清洗词条：去空白、小写归一。非法返回 None。"""
    w = (w or "").strip()
    if not w:
        return None
    if "." in w and w.lower() not in DOT_WHITELIST:
        return None
    if not WORD_RE.match(w):
        return None
    return w.lower()


def is_phrase(word: str) -> bool:
    return " " in word


def load_ecdict(needed: set) -> tuple[dict, dict]:
    """两遍扫描 ECDICT：
    第一遍收集 zk 标签词集（含只在 ECDICT 出现、不在其他源的考纲词）；
    第二遍为 needed ∪ zk 词集取完整字段。

    返回 (lookup, zk_words)。
    """
    path = os.path.join(RAW, "ecdict.csv")
    if not os.path.exists(path):
        print("[warn] 未找到 ecdict.csv，跳过 ECDICT")
        return {}, {}
    zk_words = {}
    with open(path, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            key = clean_word(row["word"])
            if key and "zk" in (row.get("tag") or "").split():
                zk_words[key] = True
    want = set(needed) | set(zk_words)
    lookup = {}
    with open(path, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            key = clean_word(row["word"])
            if key and key in want:
                lookup[key] = {
                    "phonetic": row.get("phonetic") or "",
                    "translation": row.get("translation") or "",
                    "pos": row.get("pos") or "",
                    "frq": row.get("frq") or "",
                    "bnc": row.get("bnc") or "",
                }
    print(f"[ECDICT] zk 标签词: {len(zk_words)}，查找命中: {len(lookup)}/{len(want)}")
    return lookup, zk_words


def load_english_test() -> tuple[dict, list, dict]:
    """english-test → (词条, 单元列表, 词组表)。"""
    words = {}
    units = []
    phrases = {}  # unitId -> [phrases]
    EDITION = {"7a": "2024新版", "7b": "2024新版", "8a": "2024新版", "8b": "2024新版", "9": "2012旧版"}
    for f in sorted(glob.glob(os.path.join(RAW, "english-test", "grade*.json"))):
        data = json.load(open(f, encoding="utf-8"))
        vol = {"上册": "a", "下册": "b", "全一册": ""}.get(data.get("volume", ""), "")
        grade_no = {"七": 7, "八": 8, "九": 9}.get(data.get("grade", "")[0], "?")
        book = f"{grade_no}{vol}"
        for u in data["units"]:
            slug = re.sub(r"[^a-z0-9]+", "-", u["unit"].lower()).strip("-")
            list_id = f"{book}_u_{slug}"
            unit_word_keys = []
            unit_phrases = []
            for w in u["words"]:
                raw = (w.get("english") or "").strip()
                chinese = w.get("chinese") or ""
                # 内嵌词性噪音："namaste interj." → "namaste"
                if re.search(r"\s(interj|n|v|adj|adv)\.?$", raw, re.I):
                    raw = re.sub(r"\s(interj|n|v|adj|adv)\.?$", "", raw, flags=re.I).strip()
                key = clean_word(raw)
                if not key:
                    # 词组类条目（含 sb's / ... 等）→ 词组表
                    if raw and raw.isascii() and re.match(r"^[A-Za-z]", raw):
                        unit_phrases.append({"phrase": raw, "chinese": chinese})
                    continue
                if key not in words:
                    words[key] = {"chinese": chinese, "pos": w.get("partOfSpeech") or "", "refs": []}
                else:
                    if chinese and not words[key]["chinese"]:
                        words[key]["chinese"] = chinese
                words[key]["refs"].append(list_id)
                unit_word_keys.append(key)
            units.append({
                "listId": list_id,
                "name": f"人教版{data['grade']}{data['volume']} {u['unit']}",
                "grade": grade_no,
                "volume": book,
                "edition": EDITION.get(book, ""),
                "unit": u["unit"],
                "words": unit_word_keys,
            })
            if unit_phrases:
                phrases[list_id] = unit_phrases
    total = sum(len(w["refs"]) for w in words.values())
    print(f"[english-test] 词条去重后: {len(words)}，单元引用: {total}，单元数: {len(units)}，词组条目: {sum(len(v) for v in phrases.values())}")
    return words, units, phrases


def load_qwerty_pep() -> dict:
    """qwerty-learner 人教分册 → {word: {usphone, ukphone, trans}}。"""
    words = {}
    for f in sorted(glob.glob(os.path.join(RAW, "qwerty-learner", "PEPChuZhong*.json"))):
        for w in json.load(open(f, encoding="utf-8")):
            key = clean_word(w.get("name", ""))
            if key:
                words[key] = {
                    "usphone": w.get("usphone") or "",
                    "ukphone": w.get("ukphone") or "",
                    "trans": w.get("trans") or [],
                }
    print(f"[qwerty-learner] 人教分册词: {len(words)}")
    return words


def load_zhongkao_hexin() -> dict:
    path = os.path.join(RAW, "qwerty-learner", "ZhongKaoHeXin.json")
    words = {}
    if os.path.exists(path):
        for w in json.load(open(path, encoding="utf-8")):
            key = clean_word(w.get("name", ""))
            if key:
                words[key] = w
    print(f"[ZhongKaoHeXin] 中考核心词: {len(words)}")
    return words


def clean_ecdict_translation(t: str) -> str:
    return re.sub(r"\s+", " ", t.replace("\n", " ")).strip()


def extract_pos_from_trans(trans: str) -> str:
    m = POS_PREFIX_RE.match(trans or "")
    if not m:
        return ""
    pos = m.group(1)
    return POS_ALIAS.get(pos, pos)


def pick_translation(ql_trans: list, ecdict_trans: str, et_chinese: str) -> str:
    """释义优先级：qwerty(简洁贴合教材) > ECDICT(权威清洗) > english-test。"""
    if ql_trans:
        return "；".join(t.strip() for t in ql_trans if t and t.strip())
    if ecdict_trans:
        return clean_ecdict_translation(ecdict_trans)
    return et_chinese


def pick_pos(ql_trans: list, ecdict_trans: str, ecdict_pos: str, et_pos: str) -> str:
    """词性优先级：qwerty释义前缀 > ECDICT释义前缀 > ECDICT pos 字段 > english-test(已知有错)。"""
    p = extract_pos_from_trans(" ".join(ql_trans) if ql_trans else "")
    if p:
        return p
    p = extract_pos_from_trans(ecdict_trans)
    if p:
        return p
    if ecdict_pos:
        return ecdict_pos
    return et_pos


def main():
    os.makedirs(SEED, exist_ok=True)
    et_words, units, phrases = load_english_test()
    ql_words = load_qwerty_pep()
    zk_hexin = load_zhongkao_hexin()

    # 需要 ECDICT 查全量字段的词 = 所有词条
    needed = set(et_words) | set(ql_words) | set(zk_hexin)
    ecdict_lookup, ecdict_zk = load_ecdict(needed)

    # 考纲词集 = ECDICT zk ∪ 中考核心
    kaogang_set = set(ecdict_zk) | set(zk_hexin)
    print(f"[考纲集] 合并后: {len(kaogang_set)}")

    # 构建统一词条表
    all_keys = set(et_words) | set(ql_words) | kaogang_set
    words_out = OrderedDict()
    for i, key in enumerate(sorted(all_keys)):
        et = et_words.get(key, {})
        ql = ql_words.get(key, {})
        ec = ecdict_lookup.get(key, {})
        ql_trans = ql.get("trans", [])
        ecdict_trans = ec.get("translation", "")
        translation = pick_translation(ql_trans, ecdict_trans, et.get("chinese", ""))
        pos = pick_pos(ql_trans, ecdict_trans, ec.get("pos", ""), et.get("pos", ""))
        freq = None
        for fld in ("frq", "bnc"):
            v = ec.get(fld, "")
            if v and v.isdigit():
                freq = int(v)
                break
        words_out[key] = {
            "id": f"w_{i + 1:05d}",
            "word": key,
            "phoneticUs": ql.get("usphone") or ec.get("phonetic") or "",
            "phoneticUk": ql.get("ukphone") or ec.get("phonetic") or "",
            "translation": translation,
            "pos": pos,
            "exampleEn": "",
            "exampleCn": "",
            "frequency": freq,
            "isPhrase": is_phrase(key),
            "inKaogang": key in kaogang_set,
            "inTextbook": key in et_words,
        }

    # 考纲库词表（全部考纲词，按字母序）
    kaogang_list = {
        "listId": "kaogang",
        "name": "浙江中考考纲词汇",
        "type": "KAOGANG",
        "grade": None,
        "volume": "",
        "edition": "",
        "unit": "",
        "words": sorted([k for k in words_out if words_out[k]["inKaogang"]]),
    }
    wordlists = units + [kaogang_list]

    # 输出
    words_path = os.path.join(SEED, "words.json")
    lists_path = os.path.join(SEED, "wordlists.json")
    phrases_path = os.path.join(SEED, "phrases.json")
    with open(words_path, "w", encoding="utf-8") as f:
        json.dump(list(words_out.values()), f, ensure_ascii=False, indent=1)
    with open(lists_path, "w", encoding="utf-8") as f:
        json.dump(wordlists, f, ensure_ascii=False, indent=1)
    with open(phrases_path, "w", encoding="utf-8") as f:
        json.dump(phrases, f, ensure_ascii=False, indent=1)

    # ---- 校验报告 ----
    no_trans = [k for k, v in words_out.items() if not v["translation"]]
    no_phone = [k for k, v in words_out.items() if not v["phoneticUs"] and not v["phoneticUk"] and not is_phrase(k)]
    no_pos = [k for k, v in words_out.items() if not v["pos"] and not is_phrase(k)]
    kaogang = [k for k, v in words_out.items() if v["inKaogang"]]
    textbook = [k for k, v in words_out.items() if v["inTextbook"]]
    phrases_words = [k for k, v in words_out.items() if v["isPhrase"]]
    overlap = set(kaogang) & set(textbook)

    report = [
        "===== 双词库构建报告 =====",
        f"词条总数: {len(words_out)}（含短语词条 {len(phrases_words)}）",
        f"考纲词数: {len(kaogang)}  (ECDICT zk={len(ecdict_zk)} + 中考核心={len(zk_hexin)}, 并集去重)",
        f"教材词数: {len(textbook)}（48 单元；7a-8b=2024新版，9=2012旧版）",
        f"教材∩考纲: {len(overlap)}",
        f"教材词中非考纲: {len(set(textbook) - set(kaogang))}（专有名词/超纲词，如: {sorted(set(textbook)-set(kaogang))[:8]}）",
        f"教材词组条目: {sum(len(v) for v in phrases.values())}（存 phrases.json，仅显示用）",
        f"无释义词: {len(no_trans)} {no_trans[:10]}",
        f"无音标单字词: {len(no_phone)} {no_phone[:10]}",
        f"无词性单字词: {len(no_pos)} {no_pos[:10]}",
        "",
        "===== 抽样 20 词（人工核验用）=====",
    ]
    random.seed(42)
    for k in random.sample(sorted(overlap), 20):
        v = words_out[k]
        report.append(f"  {v['word']:16s} us={v['phoneticUs'][:18]:20s} uk={v['phoneticUk'][:18]:20s} pos={v['pos']:10s} 义={v['translation'][:36]}")
    report_text = "\n".join(report)
    print("\n" + report_text)
    with open(os.path.join(SEED, "build_report.txt"), "w", encoding="utf-8") as f:
        f.write(report_text)
    # 待人工补词清单
    with open(os.path.join(SEED, "manual_fill.txt"), "w", encoding="utf-8") as f:
        for k in sorted(set(no_trans) | set(no_phone) | set(no_pos)):
            v = words_out[k]
            f.write(f"{v['word']}\t音标:{v['phoneticUs'] or '缺'}\t词性:{v['pos'] or '缺'}\t义:{v['translation'] or '缺'}\n")
    print(f"输出: words.json({os.path.getsize(words_path)//1024}KB), wordlists.json({os.path.getsize(lists_path)//1024}KB), phrases.json({os.path.getsize(phrases_path)//1024}KB), manual_fill.txt")


if __name__ == "__main__":
    main()
