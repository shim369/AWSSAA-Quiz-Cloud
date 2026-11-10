"""data/exam_questions/*.yaml を検証して data/questions.json に変換する。

理由: DynamoDB への投入(段階1-a)とフロントの開発用データの元を、YAML 1か所にそろえるため。
使い方: python3 scripts/yaml_to_json.py
"""

import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "data" / "exam_questions"
OUT = ROOT / "data" / "questions.json"

DOMAINS = {"secure", "resilient", "performant", "cost"}
ID_RE = re.compile(r"^E\d{4}$")
KEYS = {"id", "domain", "task", "question", "choices", "explanation", "related_keywords"}
CHOICE_KEYS = {"text", "correct", "reason"}


def convert(raw: dict, where: str) -> dict:
    """1問を検証し、DynamoDB に入れる形(question_id をキーにした dict)にする。"""
    qid = str(raw.get("id", "")).strip()
    where = f"{where} {qid or '(idなし)'}"
    if unknown := set(raw) - KEYS:
        raise ValueError(f"{where}: 知らない項目 {sorted(unknown)}")
    if not ID_RE.match(qid):
        raise ValueError(f"{where}: id は E と4桁の数字")
    if raw.get("domain") not in DOMAINS:
        raise ValueError(f"{where}: domain が不正 {raw.get('domain')!r}")
    if not str(raw.get("task", "")).strip() or not str(raw.get("question", "")).strip():
        raise ValueError(f"{where}: task と question は必須")

    choices = []
    for i, c in enumerate(raw.get("choices") or [], start=1):
        if set(c) - CHOICE_KEYS or not str(c.get("text", "")).strip():
            raise ValueError(f"{where}: 選択肢{i}の項目が不正")
        choices.append(
            {
                "text": str(c["text"]).strip(),
                "correct": bool(c.get("correct", False)),
                "reason": str(c.get("reason", "")).strip(),
            }
        )
    n_correct = sum(c["correct"] for c in choices)
    if n_correct == 0:
        raise ValueError(f"{where}: 正解がない")
    if n_correct == 1 and len(choices) != 4:
        raise ValueError(f"{where}: 正解1つなら4択")
    if n_correct > 1 and len(choices) < 5:
        raise ValueError(f"{where}: 正解が複数なら5択以上")

    return {
        "question_id": qid,
        "domain": raw["domain"],
        "task": str(raw["task"]).strip(),
        "question": str(raw["question"]).strip(),
        "choices": choices,
        "explanation": str(raw.get("explanation") or "").strip(),
        "related_keywords": list(raw.get("related_keywords") or []),
    }


def main() -> int:
    items, seen = [], {}
    for path in sorted(SRC_DIR.glob("*.yaml")):  # drafts/ は対象外
        for raw in yaml.safe_load(path.read_text(encoding="utf-8")) or []:
            item = convert(raw, path.name)
            if item["question_id"] in seen:
                raise ValueError(f"{path.name}: {item['question_id']} が {seen[item['question_id']]} と重複")
            seen[item["question_id"]] = path.name
            items.append(item)
    items.sort(key=lambda q: q["question_id"])
    OUT.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    by_domain = {d: sum(q["domain"] == d for q in items) for d in sorted(DOMAINS)}
    print(f"{len(items)}問を {OUT.relative_to(ROOT)} に書き出しました: {by_domain}")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except ValueError as e:
        print(f"エラー: {e}", file=sys.stderr)
        sys.exit(1)
