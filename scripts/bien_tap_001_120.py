"""Chỉnh hai trường title và goal của bài 001–120, giữ nguyên giáo án và bài tập."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main():
    rows = (ROOT / "scripts/curriculum/copy_001_120.txt").read_text(encoding="utf-8").splitlines()
    copy = {}
    for line in rows:
        lesson_id, title, goal = line.split("|")
        copy[int(lesson_id)] = title, goal
    if list(copy) != list(range(1, 121)) or len(rows) != 120:
        raise ValueError("Cần đủ 120 cặp tiêu đề và mục tiêu theo thứ tự.")
    for stage in range(1, 5):
        path = ROOT / "js" / f"stage{stage}.js"
        prefix, data = path.read_text(encoding="utf-8").split(" = ", 1)
        lessons = json.loads(data.strip().removesuffix(";"))
        for lesson in lessons:
            lesson["title"], lesson["goal"] = copy[lesson["id"]]
        path.write_text(prefix + " = " + json.dumps(lessons, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    print("Đã biên tập tiêu đề và mục tiêu của bài 001–120.")


if __name__ == "__main__":
    main()
