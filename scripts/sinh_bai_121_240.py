"""Sinh bài 121–240 từ giáo án và bảng phiên âm đã biên soạn."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CURRICULUM = ROOT / "scripts" / "curriculum"

INVERTED_VERBS = {
    211: ("the researchers", "observed", "such a rapid recovery."),
    212: ("the archive", "release", "original manuscripts."),
    213: ("the team", "identify", "the fault."),
    214: ("the contractor", "begin", "work."),
    215: ("staff", "disclose", "private records."),
    216: ("the redesign", "cut", "costs, but it also improved access."),
    217: ("the alarm", "sounded", "earlier, the crew would have stopped the trial."),
    238: ("the archivists", "accept", "a disputed date."),
}
SIGNALS = {
    5: "Gạch chân cụm từ mục tiêu, đọc cả cụm thành một nhịp rồi thử dùng nó trong tình huống thứ hai.",
    6: "Đọc ô cần điền trước khi nghe. Ghi đáp án sau khi nghe hết đoạn và kiểm tra lại phần giải thích.",
    7: "Đọc đoạn tiếng Anh và tự chọn đáp án. Sau khi chấm, tìm lại cụm từ làm căn cứ rồi mới mở bản dịch.",
    8: "Đọc câu mẫu theo từng cụm rồi giải bài trên đoạn đọc. Sau khi chấm, đối chiếu câu trả lời với bằng chứng trong đoạn.",
}


def source_rows(path):
    # Maps use vertical bars with spaces to show adjacent cells.
    return [
        [field.replace(r"\n", "\n") for field in re.split(r"(?<! )\|(?! )", line)]
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


def text_parts(number, subject, verb, tail, method):
    if number in INVERTED_VERBS:
        model = f"{subject} {verb} {tail}"
        trigger, auxiliary = (("Had", "Had") if number == 217 else (subject, verb))
        subject, verb, tail = INVERTED_VERBS[number]
        parts = [] if number == 217 else [["Cụm bổ nghĩa", trigger, "Cụm mở đầu tạo điều kiện cho đảo ngữ."]]
        parts.extend([
            ["Động từ", auxiliary, "Trợ động từ được đưa lên trước chủ ngữ."],
            ["Chủ ngữ", subject, "Người hoặc vật thực hiện hành động theo sau."],
            ["Động từ", verb, "Động từ mang nghĩa chính của mệnh đề."],
            ["Cụm bổ nghĩa", tail, "Phần còn lại làm rõ nội dung và quan hệ giữa các ý."],
        ])
        return model, parts, subject, verb, tail
    model = f"{subject} {verb} {tail}"
    parts = []
    if ", " in subject:
        lead, subject = subject.rsplit(", ", 1)
        parts.append(["Cụm bổ nghĩa", lead + ",", "Cụm mở đầu cung cấp bối cảnh cho câu chính."])
    parts.extend([
        ["Chủ ngữ", subject, "Xác định người, vật hoặc sự việc mà câu đang nói đến."],
        ["Động từ", verb, method],
        ["Cụm bổ nghĩa", tail, "Thông tin theo sau làm rõ hành động, kết quả hoặc điều kiện."],
    ])
    return model, parts, subject, verb, tail


def sentences(text):
    return re.split(r"(?<=[.!?])\s+(?=[A-Z])", text)


def vocab_cards(entries, pronunciations, model, passage):
    cards = []
    examples = [model, *sentences(passage)]
    for entry in entries.split(";"):
        term, meaning = entry.split("=", 1)
        example = next((line for line in examples if term.casefold() in line.casefold()), None)
        if example is None:
            stem = re.sub(r"(?:e|y)$", "", term.split()[0].lower())
            example = next((line for line in examples if re.search(r"\b" + re.escape(stem), line.lower())), None)
        if example is None:
            example = model
        collocation = term
        if " " not in term:
            words = re.findall(r"[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*", example)
            stem = re.sub(r"(?:e|y)$", "", term.casefold())
            position = next((i for i, word in enumerate(words) if word.casefold().startswith(stem)), None)
            if position is not None:
                collocation = " ".join(words[max(0, position - 1):position + 3])
        cards.append([term, pronunciations[term], meaning, collocation, example])
    return cards


def make_lesson(number, stage, record, pronunciations, reviews):
    if stage == 5:
        title, frame, vi, method, wrong1, wrong2, follow, follow_vi, vocab = record
        passage = ""
        passage_vi = ""
    elif stage == 6:
        title, method, frame, vi, passage, passage_vi, follow, follow_vi, answer, wrong1, wrong2, why, vocab = record
    else:
        title, method, frame, vi, passage, passage_vi, prompt, choices, answer_index, why, vocab = record
        follow, follow_vi = passage, passage_vi
    model, parts, subject, verb, tail = text_parts(number, *frame.split(" ~ "), method)
    if stage == 5:
        term, meaning = vocab.split(";", 1)[0].split("=", 1)
        prompt = f"Chọn cụm diễn đạt đúng nghĩa “{meaning}” trong ngữ cảnh của bài."
        options = [wrong1, wrong2]
        answer_index = number % 3
        options.insert(answer_index, term)
        why = method
        passage, passage_vi = f"{model} {follow}", f"{vi} {follow_vi}"
        trap = f"Dùng “{wrong1}” hoặc “{wrong2}” làm cụm từ mục tiêu."
    elif stage == 6:
        prompt = "Nghe đoạn hội thoại hoặc thông báo. Chọn thông tin điền vào ô trống."
        options = [wrong1, wrong2]
        answer_index = number % 3
        options.insert(answer_index, answer)
        trap = f"Chọn “{wrong1}” hoặc “{wrong2}” theo từ vừa nghe mà chưa theo dõi đúng đối tượng."
    else:
        options, answer_index = choices.split(";"), int(answer_index)
        trap = f"Chọn “{options[(answer_index + 1) % 3]}” mà bỏ qua căn cứ trong văn bản."
    if stage == 6:
        gap = [passage, answer, why]
        hint = passage_vi
        listening = [[follow, follow_vi], [model, vi]]
    elif number in reviews:
        gap = reviews[number]
        hint = "Dò thông tin trong đoạn đọc và tuân thủ giới hạn số từ."
        listening = [[model, vi], [follow, follow_vi]]
    else:
        # Blank the target verb at its position, even if the same word occurs earlier.
        verb_index = model.rfind(verb) if number in INVERTED_VERBS else sum(len(p[1]) + 1 for p in parts[:len(parts)-2])
        gap = [model[:verb_index] + "___" + model[verb_index + len(verb):], verb, method]
        hint = "Điền cụm động từ để khôi phục nghĩa của câu."
        listening = [[model, vi], [follow, follow_vi]]
    # For multi-sentence texts the second listening item remains the entire source.
    verb_choices = [subject, verb, tail.rstrip(".")]
    if stage == 6:
        intro = [method, f"Xác định thông tin cần ghi từ biểu mẫu hoặc sơ đồ. {passage_vi} {SIGNALS[stage]}"]
        traps = [
            [trap, why],
            [f"Điền thông tin ngoài phạm vi ô “{passage_vi}”.", f"Chỉ ghi phần được hỏi. {method}"],
            ["Nộp đáp án ngay khi nghe phương án đầu tiên.", "Chờ tới hết đoạn để nghe xác nhận, phủ định hoặc sửa thông tin. " + why],
        ]
    elif stage in (7, 8):
        intro = [method, f"Câu hỏi cần xử lý: {prompt} {SIGNALS[stage]}"]
        traps = [
            [trap, why],
            ["Lấy câu mẫu làm bằng chứng thay cho đoạn đọc.", "Đọc toàn bộ đoạn trước khi trả lời. " + method],
            ["Đổi phạm vi hoặc mức độ chắc chắn khi diễn giải.", "Đối chiếu điều kiện, đối tượng và tín hiệu giới hạn trong đoạn. " + why],
        ]
    else:
        intro = [method, f"Quan sát cách dùng trong câu “{model}” rồi đọc thêm ngữ cảnh: {follow_vi} {SIGNALS[stage]}"]
        traps = [
            [trap, f"Học cả cụm “{term}”. {method}"],
            ["Ghi nhớ từng từ rời và đổi tùy ý từ kết hợp với nó.", f"Đặt cả cụm vào tình huống: “{model}”"],
            ["Bỏ mất điều kiện hoặc cách thực hiện khi viết lại câu.", f"Đọc cùng phần sau “{tail}” và tự diễn đạt: {vi}"],
        ]
    return {
        "id": number, "title": title, "skill": {5: "IELTS", 6: "Nghe", 7: "Đọc tài liệu", 8: "IELTS"}[stage],
        "goal": method, "intro": intro,
        "model": model, "translation": vi, "parts": parts,
        "traps": traps,
        "dialogue": [[model, vi], [follow, follow_vi]],
        "document": [passage, passage_vi],
        "mcq": [prompt, options, answer_index, why],
        "gap": gap, "gapHint": hint,
        "builder": model, "builderVi": vi,
        "verb": [model, verb_choices, 1, f"«{verb}» là phần động từ mang ý chính. {method}"],
        "listening": listening,
        "vocab": vocab_cards(vocab, pronunciations, model, follow),
    }


def main():
    pronunciations = json.loads((CURRICULUM / "ipa_121_240.json").read_text(encoding="utf-8"))
    reviews = {
        int(number): [prompt, answer, why]
        for number, prompt, answer, why in source_rows(CURRICULUM / "review_231_240.txt")
    }
    for stage in range(5, 9):
        records = source_rows(CURRICULUM / f"stage{stage}.txt")
        if len(records) != 30:
            raise ValueError(f"Chặng {stage} cần 30 bài.")
        start = (stage - 1) * 30 + 1
        lessons = [
            make_lesson(number, stage, record, pronunciations, reviews)
            for number, record in enumerate(records, start)
        ]
        output = f"window.STAGE_{stage} = " + json.dumps(lessons, ensure_ascii=False, indent=2) + ";\n"
        (ROOT / "js" / f"stage{stage}.js").write_text(output, encoding="utf-8")
    print("Đã sinh đủ 120 bài từ 121 đến 240.")


if __name__ == "__main__":
    main()
