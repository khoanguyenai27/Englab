"""Kiểm tra EngLab ngoại tuyến. Chạy: python kiem_thu.py (cần Node.js trong PATH)."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import json
import re
import shutil
import subprocess
import sys
import wave

ROOT = Path(__file__).resolve().parent
SKILLS = {"Phát âm", "Ngữ pháp", "Nghe", "Đọc tài liệu", "IELTS"}
ROLES = {"Chủ ngữ", "Động từ", "Tân ngữ", "Cụm bổ nghĩa", "Bổ ngữ"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def text(v):
    return isinstance(v, str) and bool(v.strip())


def words(s):
    return re.findall(r"[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*", s.lower())


def text_row(v, size):
    return isinstance(v, list) and len(v) == size and all(text(t) for t in v)


def text_table(v, columns, minimum):
    return isinstance(v, list) and len(v) >= minimum and all(text_row(row, columns) for row in v)


def validate_choice(q):
    require(isinstance(q, list) and len(q) == 4, "Bố cục câu hỏi")
    prompt, options, index, why = q
    require(text(prompt) and text(why), "Thiếu đề hoặc giải thích")
    require(text_row(options, 3) and len(set(options)) == 3, "Phương án trống hoặc trùng")
    require(type(index) is int and 0 <= index < len(options), "Chỉ số đáp án sai")


def lesson(r):
    for k in ("title", "goal", "model", "translation", "builder", "builderVi"):
        require(text(r[k]), k)
    require(r["skill"] in SKILLS, "Kỹ năng")
    require(isinstance(r["intro"], list) and len(r["intro"]) >= 2 and all(text(x) for x in r["intro"]), "Lý thuyết")
    require(text_table(r["parts"], 3, 2), "Cấu trúc câu")
    require(all(p[0] in ROLES for p in r["parts"]), "Tên vai trò")
    require(words(" ".join(p[1] for p in r["parts"])) == words(r["model"]), "Ghép các phần không khớp câu mẫu")
    require(text_table(r["traps"], 2, 3) and len(r["traps"]) == 3, "Ba bẫy và cách sửa")
    require(text_table(r["dialogue"], 2, 2) and text_row(r["document"], 2), "Hội thoại / đoạn đọc")
    validate_choice(r["mcq"])
    validate_choice(r["verb"])
    require(r["verb"][1][r["verb"][2]].lower() in r["verb"][0].lower(), "Động từ chính không có trong câu")
    require(text_row(r["gap"], 3) and r["gap"][0].count("___") == 1, "Điền từ")
    require(text_table(r["listening"], 2, 2), "Nghe chép")
    require(text_table(r["vocab"], 5, 3), "Từ vựng")
    require(all(re.fullmatch(r"/[^/]+/", v[1]) for v in r["vocab"]), "IPA từ vựng")
    if r["id"] <= 10:
        short = [r["model"], r["builder"], r["verb"][0], r["document"][0], r["gap"][0].replace("___", r["gap"][1])]
        short += [x[0] for x in r["dialogue"] + r["listening"]] + [x[4] for x in r["vocab"]]
        short += [x for x in r["mcq"][1] if x.endswith((".", "!", "?"))]
        for line in short:
            require(4 <= len(words(line)) <= 7, f"Câu đầu chặng phải dài 4–7 từ: {line}")
    if r["id"] <= 30:
        for suffix in ["model"] + [str(i + 1) for i in range(len(r["listening"]))]:
            clip = ROOT / "assets" / "speech" / f"{r['id']:03}-{suffix}.mp3"
            require(clip.is_file() and clip.stat().st_size > 600, f"Thiếu âm thanh {clip.name}")


class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.home_controls = 0
        self.theme_controls = 0

    def handle_starttag(self, tag, attrs):
        p = dict(attrs)
        if tag == "button":
            self.home_controls += p.get("data-room") == "home"
            self.theme_controls += p.get("data-pro") == "theme"
        source = p.get("src") if tag in ("script", "img") else p.get("href") if tag == "link" else None
        if source:
            require((ROOT / source).is_file(), f"Thiếu tệp index.html tham chiếu: {source}")
        if tag == "script" and source:
            self.scripts.append(source)


def run_node(node, *args):
    return subprocess.run([node, *args], cwd=ROOT, check=True, capture_output=True, encoding="utf-8").stdout


def main():
    node = shutil.which("node")
    require(node, "Cần cài Node.js để kiểm tra cú pháp JavaScript.")
    html = Assets()
    html.feed((ROOT / "index.html").read_text(encoding="utf8"))
    require(html.home_controls == html.theme_controls == 1, "Cần đúng một nút Hôm nay và một nút Sáng / Tối")
    files = sorted((ROOT / "js").glob("*.js"))
    require(set(html.scripts) == {p.relative_to(ROOT).as_posix() for p in files}, "Danh sách script trong HTML không khớp")
    for file in files:
        run_node(node, "--check", str(file))
    print(f"PASS · Cú pháp {len(files)}/{len(files)} tệp JavaScript, đường dẫn HTML.")
    run_node(node, "--check", str(ROOT / "tests" / "240_bai.cjs"))
    js = "global.window=global; const fs=require('node:fs'),vm=require('node:vm');"
    js += "for(const f of " + json.dumps(html.scripts) + ")vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});"
    data = json.loads(run_node(node, "-e", js + "console.log(JSON.stringify({stages:STAGES,all:LESSONS,ipa:IPA_DATA,placement:PLACEMENT}));"))
    stages, rows = data["stages"], data["all"]
    require(len(stages) == 8 and [len(group) for group in stages] == [30] * 8, "Cần 30 bài ở mỗi chặng")
    require(len(rows) == 240, "Cần đủ 240 bài")
    for i, group in enumerate(stages):
        require(isinstance(group, list) and len(group) <= 30, "Dữ liệu chặng")
        ids = [r["id"] for r in group]
        require(ids == list(range(30*i + 1, 30*i + len(group) + 1)), f"ID sai trong chặng {i+1}")
    require([r["id"] for r in rows] == list(range(1, len(rows)+1)), "Dải ID gộp bị trùng hoặc gián đoạn")
    require(len({r["title"] for r in rows}) == 240, "Tiêu đề bị trùng")
    require(len({r["model"] for r in rows}) == 240, "Câu mẫu bị trùng")
    schema = set(rows[30])
    for r in rows:
        if r["id"] >= 121:
            require(set(r) == schema, f"Bài {r['id']} lệch schema")
            require(text(r["gapHint"]), f"Bài {r['id']} thiếu gợi ý điền từ")
            require(len(r["vocab"]) == 3, f"Bài {r['id']} cần đủ 3 thẻ từ")
            if 173 <= r["id"] <= 180:
                require(r["document"][0].count("\n") >= 3, f"Bài {r['id']} thiếu sơ đồ")
            if 231 <= r["id"] <= 240:
                require(len(words(r["document"][0])) >= 90, f"Bài {r['id']} thiếu đoạn đọc tổng hợp")
        try:
            lesson(r)
        except (KeyError, ValueError, TypeError, IndexError) as exc:
            raise ValueError(f"Bài {r.get('id')}: {exc}") from exc
    print(f"PASS · {len(rows)}/{len(rows)} bài đủ trường hợp lệ (100%). ID 001–{len(rows):03} liên tục.")
    print("PASS · 10 bài đầu có câu tiếng Anh 4–7 từ. Kiểm tra 4 dạng luyện tập và các tệp nghe.")
    ipa = data["ipa"]
    expected = set("iː ɪ e æ ʌ ɑː ɒ ɔː ʊ uː ɜː ə eɪ aɪ ɔɪ aʊ əʊ ɪə eə ʊə p b t d k ɡ f v θ ð s z ʃ ʒ h tʃ dʒ m n ŋ l r j w".split())
    canon = lambda s: s.replace("g", "ɡ")
    require(len(ipa)==44 and {canon(v["symbol"]) for v in ipa}==expected, "Sai tập hợp 44 âm IPA")
    require(Counter(v["group"] for v in ipa) == {"Nguyên âm đơn":12,"Nguyên âm đôi":8,"Phụ âm":24}, "Nhóm IPA")
    for v in ipa:
        require(all(text(v[k]) for k in ("mouth","example","exampleIPA","contrast")), "Hướng dẫn IPA")
        require(all(text_row(v[k], 2) for k in ("pair","pairIPA","meanings","pairAudio")) and v["pair"][0]!=v["pair"][1], "Cặp từ")
        for path in (v["audio"], v["exampleAudio"], *v["pairAudio"]):
            with wave.open(str(ROOT / path), "rb") as audio:
                require(audio.getnframes() > 0 and audio.getframerate() > 8000, f"WAV hỏng: {path}")
    print("PASS · 44/44 âm IPA, hướng dẫn khẩu hình, cặp từ đối chiếu và âm thanh cục bộ.")
    for q in data["placement"]:
        validate_choice(q[:4])
        require(len(q)==5 and q[4] in {r["id"] for r in rows}, "Bài ôn lại của câu đầu vào")
    require(len(data["placement"])==12, "Bộ đầu vào cần đủ 12 câu")
    run_node(node, "-e", js + CORE_TESTS)
    print("PASS · Bộ đầu vào, SM-2, đối chiếu từ, tách và tô câu, kiểm tra bản sao tiến độ.")


CORE_TESTS = """
const eq=require('node:assert/strict'), e=EngLabCore;
let c={word:"test",ipa:"",meaning:"bài kiểm tra",coll:"",example:"",ease:2.5,reps:0,interval:0,due:"2024-02-28"};
const first=e.schedule(c,4,'2024-02-28');
eq.equal(first.due,'2024-02-29');eq.equal(first.reps,1);
const second=e.schedule(first,4,first.due);eq.equal(second.interval,6);eq.equal(second.due,'2024-03-06');
eq.equal(e.schedule(second,4,second.due).interval,15);
eq.equal(e.schedule(second,1,second.due).reps,0);
let difficult={...c};for(let i=0;i<10;i++)difficult=e.schedule(difficult,1,'2026-12-31');
eq.equal(difficult.ease,1.3);eq.equal(difficult.due,'2027-01-01');
eq.equal(e.schedule(c,5).reps,1);eq.equal(e.schedule(c,3).reps,1);
eq.equal(e.diff('I drink hot tea.', ' i DRINK hot tea! ').score,100);
eq.equal(e.diff("I don't drink tea.",'I don’t drink tea').score,100);
eq.deepEqual(e.diff('we like hot tea','we like tea').tokens.map(x=>x.kind),['equal','equal','missing','equal']);
eq.deepEqual(e.diff('we go home','we all go home').tokens.map(x=>x.kind),['equal','extra','equal','equal']);
eq.equal(e.diff('we go','we went').tokens[1].kind,'replace');
eq.equal(e.diff('a a b','a b').tokens.filter(t=>t.kind==='missing').length,1);
eq.equal(e.diff('we go','').score,0);
eq.deepEqual(e.sentences('Dr. Smith is here. We pay 2.50 pounds!'),['Dr. Smith is here.','We pay 2.50 pounds!']);
const phrase='However, the books were not taken.';
const tokens=e.docTokens(phrase);eq.equal(tokens.map(t=>t.text).join(''),phrase);
eq.equal(tokens[0].kind,'connector');eq.equal(tokens.find(t=>t.text==='taken').kind,'passive');
const state=e.makeState();state.cards['w:test']=c;state.notes[1]='<b>& ghi chú';
eq.deepEqual(e.parseState(JSON.stringify(state)),state);
eq.throws(()=>e.parseState('{}'));eq.throws(()=>e.parseState({...state,version:7}));
eq.throws(()=>e.parseState({...state,completed:[1,1]}));
eq.throws(()=>e.parseState({...state,cards:{'w:test':{...c,due:'2025-02-30'}}}));
eq.throws(()=>e.parseState({...state,notes:JSON.parse('{"__proto__":"x"}')}));
eq.throws(()=>e.parseState({...state,exam:{end:10}}));
"""

if __name__ == "__main__":
    try:
        main()
        if "--tuong-tac" in sys.argv[1:]:
            print(run_node(shutil.which("node"), str(ROOT / "tests" / "240_bai.cjs")), end="")
    except (ValueError, OSError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        print(f"FAIL · {error}", file=sys.stderr)
        if isinstance(error, subprocess.CalledProcessError) and error.stderr:
            print(error.stderr, file=sys.stderr)
        sys.exit(1)
