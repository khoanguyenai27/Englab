"use strict";
function createEngine() {
  const norm = (value) =>
    String(value).toLowerCase().replace(/[’‘]/g, "'").trim();
  const words = (value) =>
    norm(value).match(/[a-z0-9]+(?:['-][a-z0-9]+)*/g) || [];
  const localDay = (date = new Date()) =>
    [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
  function addDays(day, n) {
    const [y, m, d] = day.split("-").map(Number);
    return localDay(new Date(y, m - 1, d + n, 12));
  }
  function schedule(card, quality, today = localDay()) {
    if (![1, 3, 4, 5].includes(quality))
      throw Error("Điểm ôn thẻ không hợp lệ.");
    const delta = 5 - quality;
    const ease = Math.max(1.3, card.ease + 0.1 - delta * (0.08 + delta * 0.02));
    const reps = quality < 3 ? 0 : card.reps + 1;
    const interval =
      reps <= 1
        ? 1
        : reps === 2
          ? 6
          : Math.min(36500, Math.max(1, Math.round(card.interval * card.ease)));
    return { ...card, ease, reps, interval, due: addDays(today, interval) };
  }
  function diff(target, typed) {
    const a = words(target),
      b = words(typed);
    if (b.length > 600) throw Error("Hãy nhập tối đa 600 từ cho một câu.");
    const cost = Array.from(
      { length: a.length + 1 },
      () => new Uint16Array(b.length + 1),
    );
    for (let i = 0; i <= a.length; i++) cost[i][0] = i;
    for (let j = 0; j <= b.length; j++) cost[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++) {
        cost[i][j] = Math.min(
          cost[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]),
          cost[i - 1][j] + 1,
          cost[i][j - 1] + 1,
        );
      }
    let i = a.length,
      j = b.length;
    const tokens = [];
    while (i || j) {
      if (
        i &&
        j &&
        cost[i][j] === cost[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1])
      ) {
        tokens.push({
          kind: a[i - 1] === b[j - 1] ? "equal" : "replace",
          want: a[--i],
          got: b[--j],
        });
      } else if (i && cost[i][j] === cost[i - 1][j] + 1)
        tokens.push({ kind: "missing", want: a[--i], got: "" });
      else tokens.push({ kind: "extra", want: "", got: b[--j] });
    }
    return {
      tokens: tokens.reverse(),
      score: Math.max(
        0,
        Math.round(
          100 * (1 - cost[a.length][b.length] / Math.max(1, a.length)),
        ),
      ),
    };
  }
  function sentences(text) {
    const out = [];
    for (const line of text
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean)) {
      const parts =
        typeof Intl.Segmenter === "function"
          ? Array.from(
              new Intl.Segmenter("en", { granularity: "sentence" }).segment(
                line,
              ),
              (x) => x.segment.trim(),
            )
          : line.match(
              /(?:\d+\.\d+|(?:Mr|Mrs|Ms|Dr|Prof|e\.g|i\.e)\.|[^.!?])+[.!?]*["”']?/gi,
            ) || [line];
      for (const part of parts.filter(Boolean)) {
        if (
          out.length &&
          /\b(?:Mr|Mrs|Ms|Dr|Prof)\.$/i.test(out[out.length - 1])
        )
          out[out.length - 1] += " " + part;
        else out.push(part.trim());
      }
    }
    return out;
  }
  const participles =
    "made built sent taken given written driven hidden forgotten frozen stolen ridden risen read seen done known shown grown held paid found sold taught told worn drawn broken chosen bought caught kept led left lost met put said set shut spent stolen understood won eaten brought cut hit hurt run heard spoken driven raised".split(
      " ",
    );
  const passive = new RegExp(
    "\\b(?:am|is|are|was|were|be|been|being)\\s+(?:(?:not|never|often|usually|always|just|already|[a-z]+ly)\\s+){0,3}(?:[a-z]+ed|" +
      participles.join("|") +
      ")\\b",
    "gi",
  );
  const linker =
    /\b(?:on the other hand|as a result|in addition|for example|even though|in contrast|however|although|therefore|which|that|whereas|because|moreover|furthermore|nevertheless|consequently|while|despite|instead|thus|hence)\b/gi;
  function docTokens(line) {
    const spans = [];
    for (const [pattern, cls] of [
      [passive, "passive"],
      [linker, "connector"],
    ]) {
      for (const m of line.matchAll(pattern))
        spans.push([m.index, m.index + m[0].length, cls]);
    }
    const output = [];
    for (const m of line.matchAll(
      /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['’‐-][\p{L}\p{M}\p{N}]+)*|[^\p{L}\p{N}]+/gu,
    )) {
      const word = /^[\p{L}\p{N}]/u.test(m[0]);
      const found =
        word && spans.find((s) => m.index >= s[0] && m.index < s[1]);
      output.push({ text: m[0], word, kind: found ? found[2] : "" });
    }
    return output;
  }
  const makeState = () => ({
    version: 1,
    current: 1,
    completed: [],
    notes: {},
    cards: {},
    attempts: {},
    history: [],
    document: "",
    exam: null,
  });
  function parseState(raw) {
    const s = typeof raw === "string" ? JSON.parse(raw) : raw;
    const obj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
    const id = (x) => Number.isInteger(x) && x >= 1 && x <= 240;
    const str = (x) => typeof x === "string";
    const textList = (x) => Array.isArray(x) && x.every(str);
    const decimal = (x) => typeof x === "number" && Number.isFinite(x);
    const count = (x) => Number.isInteger(x) && x >= 0;
    const day = (x) =>
      str(x) && /^\d{4}-\d\d-\d\d$/.test(x) && addDays(x, 0) === x;
    const safeKey = (x) =>
      !["constructor", "__proto__", "prototype"].includes(x);
    const record = (x, check) =>
      obj(x) && Object.entries(x).every(([k, v]) => safeKey(k) && check(k, v));
    const qValid = (q) =>
      Array.isArray(q) &&
      q.length === 5 &&
      str(q[0]) &&
      textList(q[1]) &&
      q[1].length >= 2 &&
      Number.isInteger(q[2]) &&
      q[2] >= 0 &&
      q[2] < q[1].length &&
      str(q[3]) &&
      id(q[4]);
    function validExam(ex) {
      return (
        ex === null ||
        (obj(ex) &&
          ["placement", "mock"].includes(ex.type) &&
          decimal(ex.end) &&
          Array.isArray(ex.questions) &&
          ex.questions.length > 0 &&
          ex.questions.length <= 60 &&
          ex.questions.every(qValid) &&
          Array.isArray(ex.answers) &&
          ex.answers.length === ex.questions.length &&
          ex.answers.every(
            (a, i) =>
              a === null ||
              (Number.isInteger(a) && a >= 0 && a < ex.questions[i][1].length),
          ) &&
          count(ex.index) &&
          ex.index < ex.questions.length)
      );
    }
    const valid =
      obj(s) &&
      s.version === 1 &&
      id(s.current) &&
      Array.isArray(s.completed) &&
      s.completed.every(id) &&
      new Set(s.completed).size === s.completed.length &&
      record(s.notes, (k, v) => id(+k) && str(v)) &&
      record(
        s.cards,
        (k, c) =>
          obj(c) &&
          str(c.word) &&
          k === "w:" + norm(c.word) &&
          ["ipa", "meaning", "coll", "example"].every((p) => str(c[p])) &&
          decimal(c.ease) &&
          c.ease >= 1.3 &&
          c.ease <= 100 &&
          count(c.reps) &&
          count(c.interval) &&
          day(c.due),
      ) &&
      record(
        s.attempts,
        (k, v) =>
          id(+k) &&
          record(
            v,
            (t, a) =>
              /^(mcq|gap|builder|verb|dict[01])$/.test(t) &&
              obj(a) &&
              str(a.answer) &&
              (!t.startsWith("dict") || words(a.answer).length <= 600) &&
              Number.isInteger(a.score) &&
              a.score >= 0 &&
              a.score <= 100,
          ),
      ) &&
      Array.isArray(s.history) &&
      s.history.every(
        (h) =>
          obj(h) &&
          str(h.label) &&
          str(h.detail) &&
          str(h.at) &&
          Number.isFinite(Date.parse(h.at)) &&
          decimal(h.score) &&
          h.score >= 0 &&
          h.score <= 100 &&
          (!h.breakdown || textList(h.breakdown)),
      ) &&
      str(s.document) &&
      validExam(s.exam);
    if (!valid)
      throw Error("Tệp không đúng định dạng tiến độ EngLab phiên bản 1.");
    return { ...makeState(), ...s };
  }
  return {
    norm,
    words,
    localDay,
    addDays,
    schedule,
    diff,
    sentences,
    docTokens,
    makeState,
    parseState,
  };
}
window.EngLabCore = createEngine();

function startEngLab() {
  const E = window.EngLabCore,
    $ = (q) => document.querySelector(q),
    $$ = (q) => Array.from(document.querySelectorAll(q));
  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const paths = {
    book: "M3 4c3-1 6 0 9 2 3-2 6-3 9-2v14c-4-.5-6 .1-9 2-3-1.9-5-2.5-9-2z M12 6v14",
    file: "M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h6",
    wave: "M2 11v3m4-7v11m4-15v18m4-15v12m4-10v8m4-6v4",
    cards: "m5 6-2 1 4 13h11 M8 3h12v14H8z M11 7h6m-6 4h4",
    download: "M12 3v12m-5-5 5 5 5-5 M4 16v4h16v-4",
    upload: "M12 16V4m-5 5 5-5 5 5 M4 16v4h16v-4",
    x: "m6 6 12 12M18 6 6 18",
    check: "m4 12 5 5L20 6",
    side: "M3 4h18v16H3z M9 4v16",
    note: "M5 3h14v18H5z M9 3v18m3-13h4m-4 4h4",
    folder: "M2 6h7l3 3h10l-3 10H3z M3 7V4h7l2 3h8v2",
    chev: "m9 5 7 7-7 7",
    down: "m5 9 7 7 7-7",
    lock: "M6 10h12v10H6z M8 10V7a4 4 0 0 1 8 0v3",
    volume: "M3 9h4l5-4v14l-5-4H3z M15 8c3 2 3 6 0 8m3-11c5 3 5 11 0 14",
    play: "m7 4 13 8-13 8z",
    stop: "M6 6h12v12H6z",
    headphones: "M3 13v-2a9 9 0 0 1 18 0v2 M3 12h4v8H3zm14 0h4v8h-4z",
    pen: "m4 16-1 5 5-1L21 7l-4-4z M14 6l4 4",
    layers: "m3 7 9-5 9 5-9 5z M3 12l9 5 9-5m-18 5 9 5 9-5",
    bookmark: "M6 3h12v18l-6-4-6 4z",
    plus: "M12 5v14M5 12h14",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v6l4 2",
    list: "M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01",
    grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    mic: "M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 11v1a7 7 0 0 0 14 0v-1 M12 19v3m-4 0h8",
    repeat: "M4 10a8 8 0 1 1 1 8 M4 4v6h6",
    target:
      "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0 M12 12h.01",
    screen: "M3 4h18v13H3z M8 21h8m-4-4v4",
    sound: "M3 12h4l3-8 4 16 3-8h4",
    eye: "M2 12c5-9 15-9 20 0-5 9-15 9-20 0z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
    arrow: "M5 12h14m-6-6 6 6-6 6",
    flag: "M5 21V3c5-3 9 3 14 0v10c-5 3-9-3-14 0",
    edit: "M3 20h18 M5 15l1-4L16 1l4 4L10 15z",
    info: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 11v5m0-9v.1",
  };
  const ic = (n) =>
    `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n] || paths.book}"/></svg>`;
  const iconBtn = (act, icon, label, attr = "") =>
    `<button class="iconbtn" data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}" ${attr}>${ic(icon)}</button>`;
  const btn = (act, label, icon = "", cls = "", attr = "") =>
    `<button class="btn ${cls}" data-act="${act}" ${attr}>${icon ? ic(icon) : ""}${esc(label)}</button>`;
  const pad = (n) => String(n).padStart(3, "0");
  const STORAGE = "englab.ielts.docs.v1";
  let s = E.makeState(),
    storageIssue = "";
  try {
    const saved = localStorage.getItem(STORAGE);
    if (saved) s = E.parseState(saved);
  } catch (e) {
    storageIssue =
      "Không đọc được tiến độ đã lưu. Bạn có thể nhập bản sao JSON.";
  }
  const lessons = window.LESSONS,
    lessonMap = new Map(lessons.map((r) => [r.id, r]));
  if (!lessonMap.has(s.current)) s.current = lessons[0].id;
  const cur = () => lessonMap.get(s.current);
  const stageOf = (id) => Math.ceil(id / 30);
  let room = "course",
    tab = 0,
    expanded = new Set([stageOf(s.current)]),
    filter = "",
    onlyReview = false,
    showVi = false;
  let collapsed = { left: false, main: false, right: false },
    widths = {},
    drawer = "",
    timer = null,
    toastTimer = null,
    pendingImport = null;
  let docLines = E.sentences(s.document),
    docRate = 1,
    selectedIPA = 0,
    flipped = false,
    flashKey = "",
    selectedWord = null;
  let builderOrder = [],
    builderPicked = [],
    editingCard = "",
    reviewPage = 1;
  const examLabels = { placement: "Kiểm tra đầu vào", mock: "Thi thử Chặng 1" };
  const lessonTabs = ["Lý thuyết", "Luyện tập", "Nghe & nói", "Từ vựng"];
  const tabIcons = ["book", "pen", "headphones", "cards"];
  const skills = ["Phát âm", "Ngữ pháp", "Nghe", "Đọc tài liệu", "IELTS"];
  const due = () =>
    Object.entries(s.cards)
      .filter(([, c]) => c.due <= E.localDay())
      .sort(
        (a, b) =>
          a[1].due.localeCompare(b[1].due) ||
          a[1].word.localeCompare(b[1].word),
      );
  const needsReview = (id) =>
    Object.values(s.attempts[id] || {}).some((a) => a.score < 100);
  function save() {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(s));
      $("#save-status").textContent = "Đã lưu trên thiết bị";
      return true;
    } catch (e) {
      $("#save-status").textContent = "Chưa lưu được";
      notify(
        "Trình duyệt chưa lưu được tiến độ. Hãy xuất bản sao JSON để giữ kết quả.",
      );
      return false;
    }
  }
  function notify(message) {
    const t = $("#toast");
    t.textContent = message;
    t.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("visible"), 4400);
  }
  function log(label, score, detail, breakdown) {
    s.history.push({
      at: new Date().toISOString(),
      label,
      score,
      detail,
      ...(breakdown ? { breakdown } : {}),
    });
  }
  function modal(html) {
    $("#modal-content").innerHTML = html;
    if (!$("#modal").open) $("#modal").showModal();
  }
  function closeModal() {
    $("#modal").close();
    selectedWord = null;
    pendingImport = null;
  }
  function shuffled(seq) {
    const out = [...seq];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  function setBuilder() {
    const tokens = cur()
      .builder.replace(/[.!?]+$/, "")
      .split(/\s+/);
    builderPicked = [];
    builderOrder = shuffled(tokens.map((_, i) => i));
    if (builderOrder.every((x, i) => tokens[x] === tokens[i]))
      builderOrder.push(builderOrder.shift());
  }
  function leftPane() {
    const el = $("#left");
    el.classList.toggle("drawer", drawer === "left");
    if (collapsed.left && !drawer && innerWidth > 980) {
      el.innerHTML = rail("left", "Lộ trình", "list");
      return;
    }
    const count = s.completed.length;
    const rows = window.STAGES.map((list, i) => {
      const stage = i + 1,
        open = expanded.has(stage),
        enrolled = list.length > 0;
      const visible = list.filter(
        (r) =>
          (!filter || r.skill === filter) && (!onlyReview || needsReview(r.id)),
      );
      return `<section class="stage"><button class="stage-btn" data-act="stage" data-n="${stage}" aria-expanded="${open}"><span class="folder-icon">${ic(enrolled ? "folder" : "lock")}</span><span><strong>Chặng ${String(stage).padStart(2, "0")}${stage === 1 ? " · Nền tảng" : ""}</strong><small>Bài ${pad(30 * i + 1)}–${pad(30 * stage)}</small></span>${ic(open ? "down" : "chev")}</button>${open ? (enrolled ? `<div class="lesson-list">${visible.map((r) => `<button class="lesson-link ${r.id === s.current ? "active" : ""}" data-act="lesson" data-n="${r.id}" ${r.id === s.current ? 'aria-current="step"' : ""}><span class="num">${pad(r.id)}</span><span>${esc(r.title)}</span>${s.completed.includes(r.id) ? ic("check") : needsReview(r.id) ? ic("repeat") : ""}</button>`).join("") || '<div class="empty">Chưa có bài khớp bộ lọc.</div>'}</div>` : '<p class="unloaded fine">Chặng này đang chờ nạp dữ liệu</p>') : ""}</section>`;
    }).join("");
    el.innerHTML = `${sideHead("Lộ trình học", "list", "left")}<div class="sideblock"><div class="between progress-label"><span>Tiến độ tổng</span><strong class="mono">${count} / 240</strong></div><div class="progress-track" role="progressbar" aria-label="Tiến độ tổng" aria-valuenow="${count}" aria-valuemin="0" aria-valuemax="240"><i style="width:${count / 2.4}%"></i></div><select class="filter" id="skill" aria-label="Lọc bài theo kỹ năng"><option value="">Tất cả kỹ năng</option>${skills.map((k) => `<option ${filter === k ? "selected" : ""}>${k}</option>`).join("")}</select><label class="due-filter"><input type="checkbox" id="only-review" ${onlyReview ? "checked" : ""}> Cần ôn lại</label></div>${rows}`;
  }
  function sideHead(title, icon, where) {
    return `<div class="sidehead"><h2>${ic(icon)}${title}</h2><span class="desktop-only">${iconBtn("collapse", "side", "Thu gọn " + title, `data-side="${where}"`)}</span><span class="mobile-close">${iconBtn("drawer", "x", "Đóng bảng", 'data-side=""')}</span></div>`;
  }
  function rail(side, label, icon) {
    return `<button class="pane-rail" data-act="collapse" data-side="${side}" aria-label="Mở lại ${label}">${ic(icon)}<span>${label}</span></button>`;
  }
  function updateLayout() {
    for (const side of ["left", "right"]) {
      const w = collapsed[side]
        ? "42px"
        : widths[side]
          ? widths[side] + "px"
          : "";
      document.documentElement.style.setProperty("--" + side, w);
    }
    const layout = $("#course-layout");
    layout.style.gridTemplateColumns =
      collapsed.main && innerWidth > 980
        ? "minmax(0,1fr) 5px 44px 5px minmax(0,1fr)"
        : "";
    if (collapsed.main && innerWidth > 980) {
      const sizes = ["left", "right"].map((x) =>
        collapsed[x] ? "42px" : "minmax(0,1fr)",
      );
      layout.style.gridTemplateColumns = `${sizes[0]} 5px 44px 5px ${sizes[1]}`;
    }
  }
  function keyFor(word) {
    return "w:" + E.norm(word);
  }
  function rightPane() {
    const el = $("#right");
    el.classList.toggle("drawer", drawer === "right");
    if (collapsed.right && !drawer && innerWidth > 980) {
      el.innerHTML = rail("right", "Sổ tay", "note");
      return;
    }
    const r = cur();
    el.innerHTML = `${sideHead("Sổ tay", "note", "right")}<div class="notepad"><div class="due-box"><div><div class="sectioncap">${ic("cards")} Ôn tập hôm nay</div><div class="due-count">${due().length} <span>thẻ đến hạn</span></div></div>${btn("go-review", "Ôn tập", "", "small")}</div><section class="note-sec"><h3>${ic("bookmark")}Từ vựng bài học <span class="tiny-count">${r.vocab.length} từ</span></h3>${r.vocab.map((v, i) => `<div class="word-row"><div class="wordline"><strong lang="en">${esc(v[0])}</strong>${addWordButton(v, i)}</div><span class="ipa">${esc(v[1])}</span><div class="vi">${esc(v[2])}</div></div>`).join("")}</section><section class="note-sec"><h3>${ic("pen")}Ghi chú cá nhân</h3><label for="notes" class="fine">Bài ${pad(r.id)} · ${esc(r.title)}</label><textarea id="notes" placeholder="Ghi lại điều bạn muốn nhớ…" rows="5">${esc(s.notes[r.id] || "")}</textarea></section></div>`;
  }
  function addWordButton(v, i) {
    return s.cards[keyFor(v[0])]
      ? iconBtn("show-word", "check", "Mở thẻ " + v[0], `data-n="${i}"`)
      : iconBtn(
          "add-word",
          "plus",
          "Lưu " + v[0] + " vào SRS",
          `data-n="${i}"`,
        );
  }
  function art() {
    const bars = Array.from({ length: 65 }, (_, i) => {
      const envelope =
        Math.exp(-((i - 36) ** 2) / 210) +
        0.53 * Math.exp(-((i - 56) ** 2) / 47) +
        0.32 * Math.exp(-((i - 14) ** 2) / 36);
      const height =
        4 +
        envelope *
          (26 + 80 * Math.abs(Math.sin(i * 1.97))) *
          (0.64 + 0.36 * Math.cos(i * 0.38));
      return `<path d="M${i * 4.7 + 4} ${91 - height / 2}v${height.toFixed(1)}"/>`;
    }).join("");
    return `<div class="waveart" aria-hidden="true"><svg viewBox="0 0 312 180" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="#79eab1" stroke-width="2.6" stroke-linecap="round">${bars}</g><g stroke="#75c990" stroke-width=".7" opacity=".38"><path d="M0 91h312M0 143h312"/><path d="M42 138v10m60-10v10m60-10v10m60-10v10m60-10v10"/></g></svg></div>`;
  }
  function mainPane() {
    const el = $("#main"),
      r = cur(),
      c = s.completed.includes(r.id),
      stage = stageOf(r.id);
    if (collapsed.main && innerWidth > 980) {
      el.style.padding = "0";
      el.innerHTML = rail("main", "Bài học", "book");
      return;
    }
    el.style.padding = "";
    el.innerHTML = `<div class="mobile-panels">${btn("drawer", "Lộ trình", "list", "small", 'data-side="left"')}${btn("drawer", "Sổ tay", "note", "small", 'data-side="right"')}</div><div class="topline"><div class="crumb">${ic("book")}Khóa học ${ic("chev")} Chặng ${stage} ${ic("chev")} <strong>Bài ${pad(r.id)}</strong></div><div class="flex">${btn("complete", c ? "Đã hoàn thành" : "Đánh dấu hoàn thành", "check", c ? "small soft" : "small ghost", `aria-pressed="${c}"`)}<span class="desktop-only">${iconBtn("collapse", "side", "Thu gọn bài học", 'data-side="main"')}</span></div></div>
    <header class="hero">${art()}<div class="hero-text"><div class="eyebrow">${ic("layers")}Chặng ${String(stage).padStart(2, "0")} · ${stage === 1 ? "Nền tảng" : "Bài học"}</div><h1>${esc(r.title)}</h1><p>${esc(r.goal)}</p><div class="tags"><span class="tag code">BÀI ${pad(r.id)}</span><span class="tag">${ic(r.skill === "Phát âm" ? "wave" : r.skill === "Nghe" ? "headphones" : "book")}${esc(r.skill)}</span></div></div></header>
    <div role="tablist" aria-label="Nội dung bài học" class="tabs">${lessonTabs.map((v, i) => `<button role="tab" id="tab-${i}" aria-selected="${i === tab}" aria-controls="tabbody" tabindex="${tab === i ? 0 : -1}" data-act="tab" data-n="${i}" class="${i === tab ? "active" : ""}">${ic(tabIcons[i])}${v}</button>`).join("")}</div><div id="tabbody" role="tabpanel" aria-labelledby="tab-${tab}"></div>
    <footer class="end-nav">${btn("lesson", "Bài trước", "", "small", `data-n="${r.id - 1}" ${lessonMap.has(r.id - 1) ? "" : "disabled"}`)}${btn("lesson", "Bài tiếp theo", "", "small", `data-n="${r.id + 1}" ${lessonMap.has(r.id + 1) ? "" : "disabled"}`)}</footer>`;
    tabBody();
  }
  function render() {
    $$(".rooms button").forEach((b) => {
      b.classList.toggle("active", b.dataset.room === room);
      if (b.dataset.room === room) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    $("#course-layout").hidden = room !== "course";
    $("#room-content").hidden = room === "course";
    if (room === "course") {
      updateLayout();
      leftPane();
      mainPane();
      rightPane();
    } else if (room === "docs") renderDocs();
    else if (room === "ipa") renderIPA();
    else renderReview();
  }

  const section = (l, title, content) =>
    `<section class="card"><div class="sectiontitle"><span class="letter ${l.toLowerCase()}">${l}</span><h2>${title}</h2></div>${content}</section>`;
  const speechBtns = (source, n = 0) =>
    `<div class="actions">${[0.75, 1].map((rate) => btn("speak", rate === 1 ? "1.0× · Chuẩn" : "0.75× · Chậm", "volume", "small", `data-source="${source}" data-n="${n}" data-rate="${rate}"`)).join("")}</div>`;
  const viText = (text) =>
    showVi ? `<p class="translation">${esc(text)}</p>` : "";
  function theory(r) {
    return (
      section(
        "A",
        "Bản chất & cách dùng",
        r.intro.map((t) => `<p class="copy">${esc(t)}</p>`).join(""),
      ) +
      section(
        "B",
        "Mổ xẻ câu mẫu",
        `<div class="example"><p lang="en" class="en">${esc(r.model)}</p><p class="translation">${esc(r.translation)}</p>${speechBtns("model")}</div><div class="chunks">${r.parts.map(([role, part]) => `<div class="chunk" data-role="${esc(role)}"><small>${esc(role)}</small><strong lang="en">${esc(part)}</strong></div>`).join("")}</div><div class="part-explain fine">${r.parts.map(([, p, why]) => `<div><b>${esc(p)}</b> · ${esc(why)}</div>`).join("")}</div>`,
      ) +
      section(
        "C",
        "Ba cạm bẫy thường gặp",
        `<ol class="traps">${r.traps.map(([issue, fix], i) => `<li><strong>${i + 1}. ${esc(issue)}</strong><p class="copy">${esc(fix)}</p></li>`).join("")}</ol>`,
      ) +
      section(
        "D",
        "Hội thoại & đọc tài liệu",
        `${btn("translate", showVi ? "Ẩn bản dịch" : "Hiện bản dịch", "eye", "small", `aria-pressed="${showVi}"`)}<ul class="dialog-lines">${r.dialogue.map(([en, vi], i) => `<li><div class="between"><p lang="en">${esc(en)}</p>${iconBtn("speak", "volume", "Nghe lượt nói " + (i + 1), `data-source="dialogue" data-n="${i}"`)}</div>${viText(vi)}</li>`).join("")}</ul><div class="passage"><p class="fine">Trích đoạn tài liệu</p><p class="prompt" lang="en">${esc(r.document[0])}</p>${viText(r.document[1])}</div>`,
      )
    );
  }
  const prettyKind = {
    mcq: "Chọn theo ngữ cảnh",
    gap: "Điền từ đúng dạng",
    builder: "Ghép thẻ thành câu",
    verb: "Tìm động từ chính",
    dict0: "Nghe chép · câu 1",
    dict1: "Nghe chép · câu 2",
  };
  function response(kind) {
    const a = s.attempts[s.current]?.[kind];
    if (!a) return "";
    const r = cur();
    if (kind.startsWith("dict")) {
      const entry = r.listening[Number(kind.slice(-1))],
        d = E.diff(entry[0], a.answer);
      const marks = d.tokens
        .map((t) => {
          const content =
            t.kind === "equal"
              ? esc(t.got)
              : t.kind === "replace"
                ? `<del>${esc(t.got)}</del> → ${esc(t.want)}`
                : t.kind === "missing"
                  ? `+ ${esc(t.want)}`
                  : `<del>${esc(t.got)}</del>`;
          return `<span class="mark ${t.kind}" title="${{ equal: "Đúng", replace: "Cần sửa", missing: "Thiếu từ", extra: "Thừa từ" }[t.kind]}">${content}</span>`;
        })
        .join("");
      return `<div class="result ${d.score === 100 ? "good" : "bad"}" role="status"><strong>${d.score}% · Đối chiếu từng từ</strong><div>${marks}</div><small>+ là từ thiếu, gạch ngang là từ thừa hoặc cần sửa.</small><p lang="en">${esc(entry[0])}</p><p>${esc(entry[1])}</p></div>`;
    }
    const ok = a.score === 100;
    const reason =
      kind === "builder" ? r.builder : kind === "gap" ? r.gap[2] : r[kind][3];
    return `<div role="status" class="result ${ok ? "good" : "bad"}"><strong>${ok ? "Đúng rồi." : "Cần ôn lại."}</strong> ${esc(reason)}${kind === "gap" && !ok ? ` <b>${esc(r.gap[1])}</b>` : ""}</div>`;
  }
  function practiceCard(kind) {
    const r = cur(),
      a = s.attempts[r.id]?.[kind];
    let html = "";
    if (kind === "mcq" || kind === "verb") {
      const [prompt, opts, ans] = r[kind];
      html = `<p class="prompt">${kind === "verb" ? "Chọn động từ chính trong câu sau.<br>" : ""}${esc(prompt)}</p><div class="options">${opts.map((x, i) => `<button class="option ${a && a.answer === x ? (i === ans ? "correct" : "wrong") : ""}" data-act="choose" data-kind="${kind}" data-n="${i}">${esc(x)}</button>`).join("")}</div>`;
    } else if (kind === "gap") {
      html = `<p class="prompt" lang="en">${esc(r.gap[0])}</p>${r.gapHint ? `<p class="fine">${esc(r.gapHint)}</p>` : ""}<form class="actions" data-form="gap"><input required maxlength="200" name="answer" value="${esc(a?.answer || "")}" placeholder="Nhập từ còn thiếu" aria-label="Từ còn thiếu" autocomplete="off"><button class="btn soft" type="submit">Kiểm tra</button></form>`;
    } else {
      const tokens = r.builder.replace(/[.!?]+$/, "").split(/\s+/);
      html = `<p class="prompt">${esc(r.builderVi || "Ghép câu tiếng Anh.")}</p><p class="fine">Bắt đầu bằng <b lang="en">${esc(tokens[0])}</b>. Chạm từng thẻ theo thứ tự câu. Chạm lại một thẻ ở dòng trên để trả về.</p><div class="tileline">${builderPicked.map((id, i) => `<button class="token chosen" data-act="untile" data-n="${i}">${esc(tokens[id])}</button>`).join("") || '<span class="fine">Câu của bạn…</span>'}</div><div class="options">${builderOrder
        .filter((i) => !builderPicked.includes(i))
        .map(
          (i) =>
            `<button class="token" data-act="tile" data-n="${i}">${esc(tokens[i])}</button>`,
        )
        .join(
          "",
        )}</div><div class="actions">${btn("builder-check", "Kiểm tra", "check", "soft", builderPicked.length === tokens.length ? "" : "disabled")}${btn("builder-reset", "Xếp lại", "repeat", "small")}</div>`;
    }
    return `<section class="card" id="ex-${kind}"><h2>${prettyKind[kind]}</h2>${html}${response(kind)}</section>`;
  }
  let rec = null,
    micRequest = 0,
    recognizer = null,
    recordings = new Map();
  function micArea(i) {
    const k = s.current + ":" + i,
      active = rec?.key === k,
      pending = pendingKey === k,
      url = recordings.get(k);
    return `<div id="mic-${i}"><div class="actions">${btn(active || pending ? "stop-rec" : "record", active ? "Dừng ghi âm" : pending ? "Hủy mở micro" : "Ghi âm giọng tôi", active ? "stop" : "mic", "small", `data-n="${i}"`)}${btn("recognize", "Nhận dạng giọng nói", "wave", "small", `data-n="${i}"`)}</div>${url ? `<div class="fine">Bản ghi của bạn</div><audio controls src="${esc(url)}" aria-label="Nghe lại bản ghi của bạn"></audio>` : ""}<div id="stt-${i}" class="fine" role="status">${esc(transcripts.get(k) || "")}</div></div>`;
  }
  function listenCard(r, i) {
    const a = s.attempts[r.id]?.["dict" + i];
    return `<section class="card"><div class="sectiontitle"><span class="letter">${i + 1}</span><h2>Nghe chép câu ${i + 1}</h2></div><p class="fine">Nghe mẫu, gõ câu bạn nghe được, rồi đọc nhại và nghe lại bản ghi.</p>${speechBtns("listening", i)}<form data-form="dict" data-n="${i}"><label class="formlabel" for="dict-${i}">Câu bạn nghe được</label><textarea id="dict-${i}" class="wide" name="answer" required maxlength="1800" rows="2" lang="en">${esc(a?.answer || "")}</textarea><div class="actions"><button class="btn soft" type="submit">Chấm chính tả</button></div></form><div id="feedback-dict${i}">${response("dict" + i)}</div>${micArea(i)}</section>`;
  }
  function vocabulary(r) {
    return r.vocab
      .map(
        ([word, ipa, meaning, coll, ex], i) =>
          `<section class="card vocab-card"><div class="wordline"><h2 lang="en">${esc(word)} <span class="ipa">${esc(ipa)}</span></h2>${btn(s.cards[keyFor(word)] ? "show-word" : "add-word", s.cards[keyFor(word)] ? "Mở thẻ" : "Lưu vào SRS", s.cards[keyFor(word)] ? "check" : "plus", "small", `data-n="${i}"`)}</div><p class="copy">${esc(meaning)}</p><div class="example"><p class="fine">Cụm từ thường đi cùng</p><b lang="en">${esc(coll)}</b></div><p class="copy" lang="en">${esc(ex)}</p>${btn("speak", "Nghe ví dụ", "volume", "small", 'data-source="vocab" data-n="' + i + '"')}</section>`,
      )
      .join("");
  }
  function tabBody() {
    const r = cur();
    $("#tabbody").innerHTML =
      tab === 0
        ? theory(r)
        : tab === 1
          ? ["mcq", "gap", "builder", "verb"].map(practiceCard).join("")
          : tab === 2
            ? r.listening.map((_, i) => listenCard(r, i)).join("")
            : vocabulary(r);
  }
  function updatePractice(kind) {
    const card = $("#ex-" + kind);
    if (card) card.outerHTML = practiceCard(kind);
  }
  function grade(kind, answer, score) {
    if (!s.attempts[s.current]) s.attempts[s.current] = {};
    s.attempts[s.current][kind] = { answer, score };
    log(`Bài ${pad(s.current)} · ${prettyKind[kind]}`, score, answer);
    save();
    leftPane();
    if (kind.startsWith("dict"))
      $("#feedback-" + kind).innerHTML = response(kind);
    else updatePractice(kind);
  }
  const dictIndex = new Map();
  lessons.forEach((r) => {
    dictIndex.set(r.model, `assets/speech/${pad(r.id)}-model.mp3`);
    r.listening.forEach(([en], i) =>
      dictIndex.set(en, `assets/speech/${pad(r.id)}-${i + 1}.mp3`),
    );
  });
  let sound = null,
    speechId = 0,
    speechWatch = null,
    utterance = null,
    pendingKey = "",
    transcripts = new Map();
  function stopSound() {
    speechId++;
    clearTimeout(speechWatch);
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (sound) {
      sound.pause();
      sound.onended = null;
      sound.onerror = null;
      sound = null;
    }
    utterance = null;
  }
  function fileSound(path, rate = 1, end = () => {}) {
    const a = new Audio(path);
    sound = a;
    a.playbackRate = rate;
    a.onended = end;
    a.onerror = () =>
      notify(
        "Không mở được tệp âm thanh. Hãy giải nén cả thư mục assets cùng index.html.",
      );
    a.play().catch(() =>
      notify(
        "Trình duyệt chưa phát được âm thanh. Hãy nhấn nút nghe để thử lại.",
      ),
    );
  }
  function playFile(path) {
    stopSound();
    fileSound(path);
  }
  function speak(lines, rate = 1) {
    stopSound();
    const id = speechId,
      list = (Array.isArray(lines) ? lines : [lines]).flatMap((l) => {
        if (l.length <= 200) return [l];
        const chunks = [];
        let chunk = "";
        for (const word of l.split(/\s+/)) {
          if (chunk && chunk.length + word.length > 170) {
            chunks.push(chunk);
            chunk = "";
          }
          chunk += (chunk ? " " : "") + word;
        }
        if (chunk) chunks.push(chunk);
        return chunks;
      });
    let position = 0;
    function next() {
      if (id !== speechId || position >= list.length) return;
      const line = list[position++],
        fallback = dictIndex.get(line),
        syn = window.speechSynthesis;
      const voices = syn
        ? syn.getVoices().filter((v) => /^en\b/i.test(v.lang.replace("_", "-")))
        : [];
      if (fallback && (!voices.length || !window.SpeechSynthesisUtterance)) {
        fileSound(fallback, rate, next);
        return;
      }
      if (!syn || !window.SpeechSynthesisUtterance) {
        notify(
          "Thiết bị chưa hỗ trợ đọc văn bản tiếng Anh. Câu mẫu bài học và phòng IPA có âm thanh đi kèm.",
        );
        return;
      }
      const u = new SpeechSynthesisUtterance(line);
      utterance = u;
      u.lang = "en-GB";
      u.rate = rate;
      const voice =
        voices.find((v) => v.lang === "en-GB" && v.localService) ||
        voices.find((v) => v.lang === "en-GB") ||
        voices.find((v) => v.localService) ||
        voices[0];
      if (voice) u.voice = voice;
      let handled = false;
      function failed() {
        if (id !== speechId || handled) return;
        handled = true;
        clearTimeout(speechWatch);
        syn.cancel();
        if (fallback) fileSound(fallback, rate, next);
        else
          notify(
            "Chưa phát được câu này. Hãy bật hoặc cài giọng đọc tiếng Anh trong cài đặt giọng nói của thiết bị.",
          );
      }
      u.onstart = () => {
        if (id === speechId) clearTimeout(speechWatch);
      };
      u.onend = () => {
        if (id === speechId && !handled) {
          handled = true;
          clearTimeout(speechWatch);
          next();
        }
      };
      u.onerror = failed;
      speechWatch = setTimeout(failed, 3000);
      syn.speak(u);
    }
    next();
  }
  function listenSource(b) {
    const r = cur(),
      i = Number(b.dataset.n || 0);
    const t =
      b.dataset.source === "model"
        ? r.model
        : b.dataset.source === "dialogue"
          ? r.dialogue[i][0]
          : b.dataset.source === "vocab"
            ? r.vocab[i][4]
            : r.listening[i][0];
    speak(t, Number(b.dataset.rate || 1));
  }
  function refreshMic(i) {
    const area = $("#mic-" + i);
    if (room === "course" && tab === 2 && area) area.outerHTML = micArea(i);
  }
  function stopRecording() {
    ++micRequest;
    pendingKey = "";
    if (rec) {
      const session = rec;
      rec = null;
      if (session.recorder.state !== "inactive") session.recorder.stop();
      session.stream.getTracks().forEach((t) => t.stop());
      refreshMic(session.i);
    }
  }
  function stopSTT() {
    if (recognizer) {
      const r = recognizer;
      recognizer = null;
      try {
        r.abort();
      } catch (e) {}
    }
  }
  function halt() {
    stopSound();
    stopRecording();
    stopSTT();
  }
  async function record(i) {
    halt();
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      notify(
        "Trình duyệt này chưa hỗ trợ ghi âm tại đây. Hãy mở bằng trình duyệt có MediaRecorder và cho phép micro.",
      );
      return;
    }
    const sessionId = micRequest,
      key = s.current + ":" + i;
    pendingKey = key;
    refreshMic(i);
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (sessionId !== micRequest) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const recorder = new MediaRecorder(stream),
        chunks = [];
      const session = { key, i, stream, recorder };
      rec = session;
      pendingKey = "";
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (rec === session) rec = null;
        if (chunks.length) {
          if (recordings.has(key)) URL.revokeObjectURL(recordings.get(key));
          recordings.set(
            key,
            URL.createObjectURL(
              new Blob(chunks, { type: recorder.mimeType || chunks[0].type }),
            ),
          );
        }
        if (key === s.current + ":" + i) refreshMic(i);
      };
      recorder.onerror = () => {
        notify("Micro đã ngắt kết nối. Hãy kiểm tra thiết bị.");
        stopRecording();
      };
      recorder.start();
      refreshMic(i);
    } catch (e) {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (sessionId === micRequest) {
        rec = null;
        pendingKey = "";
        refreshMic(i);
        notify(
          "Không mở được micro. Hãy kiểm tra quyền truy cập và thiết bị thu âm.",
        );
      }
    }
  }
  function recognize(i) {
    halt();
    const Provider = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Provider) {
      notify(
        "Trình duyệt này chưa hỗ trợ nhận dạng giọng nói. Bạn vẫn có thể ghi âm và tự nghe đối chiếu.",
      );
      return;
    }
    const key = s.current + ":" + i,
      r = new Provider();
    recognizer = r;
    r.lang = "en-GB";
    r.interimResults = false;
    transcripts.set(key, "Đang nghe…");
    refreshMic(i);
    r.onresult = (e) => {
      if (recognizer !== r) return;
      transcripts.set(key, "Máy nghe được: " + e.results[0][0].transcript);
      refreshMic(i);
    };
    r.onerror = (e) => {
      if (recognizer !== r) return;
      transcripts.set(
        key,
        "Chưa nhận dạng được. Kiểm tra quyền micro, kết nối và thử lại.",
      );
      refreshMic(i);
    };
    r.onend = () => {
      if (recognizer === r) {
        recognizer = null;
        if (transcripts.get(key) === "Đang nghe…")
          transcripts.set(key, "Đã dừng nghe.");
        refreshMic(i);
      }
    };
    try {
      r.start();
    } catch {
      recognizer = null;
      transcripts.set(key, "Chưa mở được nhận dạng. Hãy thử lại.");
      refreshMic(i);
    }
  }

  const docSample =
    "Our library is used by many students. However, it closes early on Fridays. Although the room is small, the books are kept in good condition.";
  let docPage = 0,
    docDraft = s.document;
  const roomHead = (lab, title, description) =>
    `<header class="room-head"><div class="eyebrow">${lab}</div><h1>${title}</h1><p>${description}</p></header>`;
  function renderDocs() {
    const pageSize = 24,
      pages = Math.ceil(docLines.length / pageSize);
    docPage = Math.max(0, Math.min(docPage, pages - 1));
    $("#room-content").innerHTML =
      roomHead(
        "Document Studio",
        "Phòng đọc & nghe tài liệu",
        "Dán một đoạn tiếng Anh, nghe từng câu và lưu những từ bạn muốn ôn.",
      ) +
      `<section class="card"><label for="doc-input"><strong>Tài liệu của bạn</strong></label><textarea id="doc-input" rows="5" lang="en" placeholder="Dán đoạn văn tiếng Anh vào đây…">${esc(docDraft)}</textarea><div class="actions">${btn("analyze", "Phân tích tài liệu", "file", "primary")}${btn("sample-doc", "Dùng đoạn mẫu", "book", "ghost")}</div></section>` +
      (docLines.length
        ? `<section class="card"><div class="between"><h2>Bản đọc theo câu</h2><span class="stat">${docLines.length} câu</span></div><div class="actions">${btn("doc-all", "Nghe cả đoạn", "play", "soft")}${btn("stop-sound", "Dừng", "stop", "small")}<label class="select-row">Tốc độ <select id="doc-rate">${[0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1, 1.05, 1.1].map((v) => `<option value="${v}" ${v === docRate ? "selected" : ""}>${v.toFixed((v * 10) % 1 === 0 ? 1 : 2)}×</option>`).join("")}</select></label></div><p class="fine" style="margin:14px 0">Chạm vào từ để lưu thẻ. <span class="legend-c">Từ nối / từ dẫn mệnh đề</span> và <span class="legend-p">cụm có thể là bị động</span> được tô màu theo dấu hiệu trong câu.</p>${docLines
            .slice(docPage * pageSize, (docPage + 1) * pageSize)
            .map((line, j) => {
              const i = docPage * pageSize + j;
              return `<div class="doc-line">${iconBtn("doc-line", "volume", "Nghe câu " + (i + 1), `data-n="${i}"`)}<div lang="en">${E.docTokens(
                line,
              )
                .map((t) =>
                  t.word
                    ? `<button data-act="doc-word" data-word="${esc(t.text)}" data-n="${i}" class="doc-word ${t.kind}">${esc(t.text)}</button>`
                    : esc(t.text),
                )
                .join("")}</div></div>`;
            })
            .join(
              "",
            )}${pages > 1 ? `<div class="actions">${btn("doc-page", "Trang trước", "", "small", `data-n="-1" ${docPage ? "" : "disabled"}`)}<span class="fine">${docPage + 1} / ${pages}</span>${btn("doc-page", "Trang sau", "", "small", `data-n="1" ${docPage + 1 === pages ? "disabled" : ""}`)}</div>` : ""}</section>`
        : "");
  }
  const vocabIndex = new Map();
  for (const r of lessons)
    for (const v of r.vocab)
      if (!vocabIndex.has(keyFor(v[0]))) vocabIndex.set(keyFor(v[0]), v);
  function addCard(v, ctx = "") {
    const [word, ipa, meaning, coll, example] = v,
      key = keyFor(word);
    if (!s.cards[key]) {
      s.cards[key] = {
        word,
        ipa,
        meaning,
        coll,
        example: ctx || example,
        ease: 2.5,
        reps: 0,
        interval: 0,
        due: E.localDay(),
      };
      save();
    }
    return key;
  }
  function openCard(key, fresh = false) {
    const c = s.cards[key];
    if (!c) return;
    editingCard = key;
    modal(
      `<h2>${fresh ? "Đã lưu vào SRS" : "Thẻ từ vựng"}</h2><div class="example"><strong class="en">${esc(c.word)}</strong> <span class="ipa">${esc(c.ipa)}</span><p class="fine">${esc(c.coll)}</p><p class="copy">${esc(c.example)}</p></div><form data-form="word"><label for="word-meaning" class="formlabel">Nghĩa hoặc gợi ý của bạn</label><input id="word-meaning" name="meaning" maxlength="700" value="${esc(c.meaning)}" placeholder="Nhập nghĩa tiếng Việt"><div class="actions"><button class="btn primary">Lưu thẻ</button></div></form>`,
    );
  }
  function renderIPA() {
    const data = window.IPA_DATA,
      v = data[selectedIPA];
    const groups = ["Nguyên âm đơn", "Nguyên âm đôi", "Phụ âm"];
    $("#room-content").innerHTML =
      roomHead(
        "Pronunciation Studio",
        "Phòng luyện 44 âm IPA",
        "Chọn một âm để nghe mẫu Anh–Anh. Đặt môi và lưỡi theo hướng dẫn, rồi thử đọc hai từ chỉ khác nhau một âm.",
      ) +
      `<div class="roomgrid"><section>${groups.map((g) => `<div class="ipa-group"><h2>${g} <span class="stat">${data.filter((x) => x.group === g).length}</span></h2><div class="ipa-grid">${data.map((p, i) => (p.group !== g ? "" : `<button class="phoneme ${i === selectedIPA ? "active" : ""}" aria-pressed="${i === selectedIPA}" data-act="ipa" data-n="${i}"><b>/${esc(p.symbol)}/</b><small>${esc(p.example)}</small></button>`)).join("")}</div></div>`).join("")}</section><section class="card sound-detail"><div class="sectioncap">${ic("wave")}${esc(v.group)}</div><p class="big-ipa">/${esc(v.symbol)}/</p>${btn("ipa-sound", "Nghe âm", "volume", "primary")}<h2 style="margin:20px 0 6px">Khẩu hình</h2><p class="copy">${esc(v.mouth)}</p><div class="example"><div class="between"><div><span class="fine">Từ mẫu</span><p>${esc(v.example)} <span class="ipa">${esc(v.exampleIPA)}</span></p></div>${iconBtn("ipa-example", "volume", "Nghe từ mẫu")}</div></div><h3>Cặp từ đối chiếu</h3><p class="fine">${esc(v.contrast)}</p><div class="actions">${v.pair.map((x, i) => `<button class="btn pairbtn" data-act="ipa-pair" data-n="${i}"><b>${ic("volume")} ${esc(x)}</b><span class="ipa">${esc(v.pairIPA[i])}</span><small>${esc(v.meanings[i])}</small></button>`).join("")}</div></section></div>`;
  }
  function flashHtml() {
    const d = due();
    if (!d.some(([k]) => k === flashKey)) {
      flashKey = d[0]?.[0] || "";
      flipped = false;
    }
    const c = s.cards[flashKey];
    return `<section class="card srs-card"><div class="between"><h2>Flashcard SRS</h2><span class="stat">${d.length} thẻ đến hạn</span></div>${c ? `<p class="flash-word">${esc(c.word)}</p><p class="ipa">${esc(c.ipa)}</p>${flipped ? `<div class="example"><strong>${esc(c.meaning || "Bạn có thể ghi nghĩa riêng cho từ này.")}</strong><p class="copy">${esc(c.coll)}</p><p class="fine">${esc(c.example)}</p>${btn("edit-flash", "Sửa thẻ", "edit", "small")}</div><div class="flash-actions">${["Quên", "Khó", "Nhớ", "Thành thạo"].map((t, i) => btn("rate", t, "", i === 3 ? "soft" : "", `data-n="${[1, 3, 4, 5][i]}"`)).join("")}</div>` : `<div class="actions" style="justify-content:center">${btn("flip", "Lật thẻ", "cards", "primary")}${btn("speak-flash", "Nghe từ", "volume", "small")}</div>`}` : `<div class="example"><p>${Object.keys(s.cards).length ? "Đã ôn hết thẻ đến hạn hôm nay." : "Sổ thẻ của bạn đang trống."}</p><p class="fine">${Object.keys(s.cards).length ? "Thẻ sẽ xuất hiện lại theo ngày ôn." : "Chạm dấu + cạnh từ vựng bài học để thêm thẻ đầu tiên."}</p></div>${btn("back-course", "Mở bài đang học", "book", "soft")}`}</section>`;
  }
  function timerText() {
    const seconds = s.exam
      ? Math.max(0, Math.ceil((s.exam.end - Date.now()) / 1000))
      : 0;
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }
  function examHtml() {
    const ex = s.exam;
    if (!ex)
      return `<section class="card"><h2>Kiểm tra nền tảng</h2><div class="example"><div class="between"><b>Kiểm tra đầu vào</b><span class="fine">12 câu · 8 phút</span></div><p class="fine">Tìm điểm bắt đầu qua âm, khung câu, cách dùng thì và đọc hiểu.</p><div class="actions">${btn("start-exam", "Làm bài đầu vào", "target", "soft", 'data-type="placement"')}</div></div><div class="between"><b>Thi thử Chặng 1</b><span class="fine">10 câu · 6 phút</span></div><p class="fine">Đề phối hợp các bài trong chặng. Điểm phản ánh kiến thức nền đã học.</p><div class="actions">${btn("start-exam", "Bắt đầu thi thử", "clock", "ghost", 'data-type="mock"')}</div></section>`;
    const q = ex.questions[ex.index],
      picked = ex.answers[ex.index];
    return `<section class="card" id="exam-card"><div class="quiz-head"><h2>${examLabels[ex.type]}</h2><span class="timer" id="timer" role="timer">${timerText()}</span></div><p class="fine">Câu ${ex.index + 1} / ${ex.questions.length} · Đã trả lời ${ex.answers.filter((a) => a !== null).length} câu</p><p class="prompt">${esc(q[0])}</p><div class="stack">${q[1].map((x, i) => `<button class="option ${picked === i ? "correct" : ""}" aria-pressed="${picked === i}" data-act="exam-answer" data-n="${i}">${String.fromCharCode(65 + i)}. ${esc(x)}</button>`).join("")}</div><div class="actions">${btn("exam-step", "Trước", "", "small", `data-n="-1" ${ex.index === 0 ? "disabled" : ""}`)}${btn("exam-step", "Sau", "", "small", `data-n="1" ${ex.index === ex.questions.length - 1 ? "disabled" : ""}`)}${btn("submit-exam", "Nộp bài", "check", "soft")}</div></section>`;
  }
  function historyHtml() {
    const latest = [...s.history].reverse(),
      batch = latest.slice(0, 10 * reviewPage);
    return `<section class="card" style="margin-top:16px"><div class="between"><h2>Lịch sử học & thi</h2><span class="stat">${s.history.length} lượt</span></div>${batch.map((h) => `<div class="history-row"><div><strong>${esc(h.label)}</strong><p class="fine">${esc(h.detail)}</p>${h.breakdown ? `<details><summary>Xem lời giải</summary>${h.breakdown.map((x) => `<p class="exam-row">${esc(x)}</p>`).join("")}</details>` : ""}</div><div style="text-align:right">${Math.round(h.score)}%<p class="fine">${esc(new Date(h.at).toLocaleDateString("vi-VN"))}</p></div></div>`).join("") || '<p class="empty">Kết quả sẽ hiện ở đây sau khi bạn làm bài hoặc ôn thẻ.</p>'}${batch.length < latest.length ? btn("more-history", "Xem thêm", "", "small") : ""}</section>`;
  }
  function cardsLibrary() {
    const cards = Object.entries(s.cards).sort((a, b) =>
      a[1].word.localeCompare(b[1].word),
    );
    return `<details class="card" style="margin-top:16px"><summary>Thẻ đã lưu (${cards.length})</summary>${cards.map(([k, c]) => `<div class="word-row"><div class="between"><b lang="en">${esc(c.word)}</b>${btn("library-edit", "Sửa nghĩa", "pen", "small", `data-key="${esc(k)}"`)}</div><p class="fine">${esc(c.meaning)} · Lịch ôn ${esc(c.due)}</p></div>`).join("") || '<p class="fine">Thêm từ từ bài học hoặc phòng tài liệu.</p>'}</details>`;
  }
  function renderReview() {
    $("#room-content").innerHTML =
      roomHead(
        "Review Studio",
        "Ôn tập & thi thử",
        "Ôn các thẻ đến hạn, kiểm tra điểm xuất phát hoặc tự đánh giá sau Chặng 1.",
      ) +
      `<div class="roomgrid">${flashHtml()}${examHtml()}</div>${cardsLibrary()}${historyHtml()}`;
  }
  function mockQuestions() {
    const selected = [];
    for (let i = 0; i < 30; i += 3) {
      const pool = lessons.filter((r) => r.id > i && r.id <= i + 3),
        r = shuffled(pool)[0];
      const k = Math.random() < 0.55 ? "mcq" : "verb",
        [prompt, opts, ans, why] = r[k];
      selected.push([
        k === "verb" ? "Chọn động từ chính: " + prompt : prompt,
        opts,
        ans,
        why,
        r.id,
      ]);
    }
    return shuffled(selected);
  }
  function startExam(type) {
    if (s.exam) return;
    const questions = type === "placement" ? window.PLACEMENT : mockQuestions();
    s.exam = {
      type,
      end: Date.now() + (type === "placement" ? 8 : 6) * 60000,
      questions,
      answers: questions.map(() => null),
      index: 0,
    };
    save();
    renderReview();
    tick();
  }
  function endExam(expired) {
    const ex = s.exam;
    if (!ex) return;
    const wrong = [],
      explain = [];
    let correct = 0;
    ex.questions.forEach(([q, opts, ans, why, id], i) => {
      const picked = ex.answers[i];
      if (ans === picked) correct++;
      else wrong.push(id);
      explain.push(
        `${i + 1}. ${q} · Bạn chọn: ${picked === null ? "Bỏ trống" : opts[picked]}. Đáp án: ${opts[ans]}. ${why} (Bài ${pad(id)})`,
      );
    });
    const ids = [...new Set(wrong)].sort((a, b) => a - b);
    const detail = `${correct}/${ex.questions.length} câu đúng. ${expired ? "Đã hết giờ. " : ""}${ids.length ? "Ôn bài " + ids.map(pad).join(", ") + "." : "Bạn đã nắm các điểm trong đề này."}`;
    log(
      examLabels[ex.type],
      Math.round((correct / ex.questions.length) * 100),
      detail,
      explain,
    );
    s.exam = null;
    save();
    if (room === "review") {
      if ($("#modal").open) closeModal();
      renderReview();
      modal(
        `<h2>${examLabels[ex.type]} · Kết quả</h2><p class="prompt">${esc(detail)}</p><p class="fine">Xem từng đáp án và lời giải trong lịch sử.</p><div class="actions">${ids.length ? btn("lesson", "Học bài " + pad(ids[0]), "book", "soft", `data-n="${ids[0]}"`) : ""}${btn("close-modal", "Đóng", "", "small")}</div>`,
      );
    } else notify("Đã lưu kết quả: " + detail);
  }
  function tick() {
    if (!s.exam) return;
    if (s.exam.end <= Date.now()) {
      endExam(true);
      return;
    }
    const t = $("#timer");
    if (t) t.textContent = timerText();
  }

  let docDebounce = null;
  function analyze(focus = false) {
    clearTimeout(docDebounce);
    if (!docDraft.trim() && !s.document.trim()) {
      if (!focus) notify("Hãy nhập một đoạn tiếng Anh trước.");
      return;
    }
    const field = $("#doc-input"),
      restore = focus && field === document.activeElement,
      selection = restore
        ? [field.selectionStart, field.selectionEnd, field.scrollTop]
        : null;
    stopSound();
    s.document = docDraft;
    docLines = E.sentences(s.document);
    docPage = 0;
    save();
    if (room === "docs") {
      renderDocs();
      if (restore) {
        const f = $("#doc-input");
        f.focus({ preventScroll: true });
        f.setSelectionRange(selection[0], selection[1]);
        f.scrollTop = selection[2];
      }
    }
  }
  function openRoom(name) {
    if (room === "docs" && docDraft !== s.document) analyze(true);
    halt();
    drawer = "";
    room = name;
    render();
    window.scrollTo(0, 0);
    if (name === "review") tick();
  }
  function selectLesson(id) {
    if (!lessonMap.has(id)) return;
    if ($("#modal").open) closeModal();
    s.current = id;
    tab = 0;
    showVi = false;
    expanded.add(stageOf(id));
    collapsed.main = false;
    setBuilder();
    save();
    openRoom("course");
    $("#main").scrollTop = 0;
  }
  function setTab(n) {
    halt();
    tab = n;
    mainPane();
    $("#tab-" + n)?.focus({ preventScroll: true });
  }
  function clickAction(b) {
    const act = b.dataset.act,
      n = Number(b.dataset.n ?? 0),
      side = b.dataset.side,
      r = cur();
    switch (act) {
      case "stage":
        if (expanded.has(n)) expanded.delete(n);
        else expanded.add(n);
        leftPane();
        break;
      case "lesson":
        selectLesson(n);
        break;
      case "tab":
        setTab(n);
        break;
      case "drawer":
        drawer = side;
        leftPane();
        rightPane();
        if (side) $("#" + side + " .mobile-close button")?.focus();
        break;
      case "collapse":
        collapsed[side] = !collapsed[side];
        if (collapsed.left && collapsed.right && collapsed.main)
          collapsed[side === "main" ? "left" : "main"] = false;
        render();
        break;
      case "complete":
        if (s.completed.includes(r.id))
          s.completed = s.completed.filter((k) => k !== r.id);
        else s.completed.push(r.id);
        save();
        leftPane();
        mainPane();
        break;
      case "translate":
        showVi = !showVi;
        tabBody();
        break;
      case "speak":
        listenSource(b);
        break;
      case "choose": {
        const kind = b.dataset.kind,
          q = r[kind];
        grade(kind, q[1][n], n === q[2] ? 100 : 0);
        break;
      }
      case "tile":
        if (!builderPicked.includes(n)) builderPicked.push(n);
        updatePractice("builder");
        break;
      case "untile":
        builderPicked.splice(n, 1);
        updatePractice("builder");
        break;
      case "builder-reset":
        setBuilder();
        updatePractice("builder");
        break;
      case "builder-check": {
        const tokens = r.builder.replace(/[.!?]+$/, "").split(/\s+/);
        const answer = builderPicked.map((i) => tokens[i]).join(" ");
        grade(
          "builder",
          answer,
          E.words(answer).join(" ") === E.words(r.builder).join(" ") ? 100 : 0,
        );
        break;
      }
      case "record":
        record(n);
        break;
      case "stop-rec":
        stopRecording();
        refreshMic(n);
        break;
      case "recognize":
        recognize(n);
        break;
      case "add-word":
        addCard(r.vocab[n]);
        rightPane();
        if (tab === 3) tabBody();
        notify("Đã thêm “" + r.vocab[n][0] + "” vào sổ thẻ.");
        break;
      case "show-word":
        openCard(keyFor(r.vocab[n][0]));
        break;
      case "go-review":
        openRoom("review");
        break;
      case "back-course":
        openRoom("course");
        break;
      case "sample-doc": {
        if (!docDraft.trim()) {
          docDraft = docSample;
          analyze();
        } else
          modal(
            `<h2>Dùng đoạn mẫu?</h2><p class="copy">Đoạn mẫu sẽ thay thế văn bản trong phòng tài liệu.</p><div class="actions">${btn("confirm-sample", "Dùng đoạn mẫu", "", "primary")}${btn("close-modal", "Giữ tài liệu", "", "small")}</div>`,
          );
        break;
      }
      case "confirm-sample":
        closeModal();
        docDraft = docSample;
        analyze();
        break;
      case "analyze":
        analyze();
        break;
      case "doc-page":
        docPage += n;
        renderDocs();
        break;
      case "doc-all":
        speak(docLines, docRate);
        break;
      case "doc-line":
        speak(docLines[n], docRate);
        break;
      case "stop-sound":
        stopSound();
        break;
      case "doc-word": {
        const word = E.norm(b.dataset.word),
          key = keyFor(word),
          fresh = !s.cards[key],
          v = vocabIndex.get(key) || [word, "", "", "", docLines[n]];
        addCard(v, docLines[n]);
        openCard(key, fresh);
        break;
      }
      case "ipa":
        selectedIPA = n;
        renderIPA();
        playFile(window.IPA_DATA[n].audio);
        break;
      case "ipa-sound":
        playFile(window.IPA_DATA[selectedIPA].audio);
        break;
      case "ipa-example":
        playFile(window.IPA_DATA[selectedIPA].exampleAudio);
        break;
      case "ipa-pair":
        playFile(window.IPA_DATA[selectedIPA].pairAudio[n]);
        break;
      case "flip":
        flipped = true;
        renderReview();
        break;
      case "speak-flash":
        if (s.cards[flashKey]) speak(s.cards[flashKey].word);
        break;
      case "edit-flash":
        openCard(flashKey);
        break;
      case "library-edit":
        openCard(b.dataset.key);
        break;
      case "rate": {
        const c = s.cards[flashKey];
        if (!c || !flipped) return;
        s.cards[flashKey] = E.schedule(c, n);
        log(
          "Ôn thẻ · " + c.word,
          { 1: 0, 3: 60, 4: 80, 5: 100 }[n],
          "Lần ôn tiếp theo: " + s.cards[flashKey].due,
        );
        save();
        flashKey = "";
        flipped = false;
        renderReview();
        break;
      }
      case "start-exam":
        startExam(b.dataset.type);
        break;
      case "exam-step":
        if (!s.exam) break;
        s.exam.index = Math.max(
          0,
          Math.min(s.exam.index + n, s.exam.questions.length - 1),
        );
        save();
        renderReview();
        tick();
        break;
      case "exam-answer":
        if (!s.exam) break;
        if (s.exam.end <= Date.now()) {
          endExam(true);
          break;
        }
        s.exam.answers[s.exam.index] = n;
        save();
        renderReview();
        break;
      case "submit-exam":
        if (s.exam)
          modal(
            `<h2>Nộp bài kiểm tra?</h2><p class="copy">Bạn đã trả lời ${s.exam.answers.filter((a) => a !== null).length} / ${s.exam.questions.length} câu. Câu bỏ trống được tính 0 điểm.</p><div class="actions">${btn("end-exam", "Nộp bài", "", "primary")}${btn("close-modal", "Làm tiếp", "", "small")}</div>`,
          );
        break;
      case "end-exam":
        endExam(false);
        break;
      case "more-history":
        reviewPage++;
        renderReview();
        break;
      case "close-modal":
        closeModal();
        break;
      case "export": {
        if (room === "docs" && docDraft !== s.document) analyze();
        const data = new Blob([JSON.stringify(s, null, 2)], {
            type: "application/json",
          }),
          url = URL.createObjectURL(data),
          a = document.createElement("a");
        a.href = url;
        a.download = "EngLab-tien-do-" + E.localDay() + ".json";
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        break;
      }
      case "import":
        $("#import-file").click();
        break;
      case "confirm-import": {
        if (!pendingImport) return;
        halt();
        clearTimeout(docDebounce);
        s = pendingImport;
        closeModal();
        if (!lessonMap.has(s.current)) s.current = lessons[0].id;
        docDraft = s.document;
        docLines = E.sentences(s.document);
        expanded = new Set([stageOf(s.current)]);
        flashKey = "";
        flipped = false;
        showVi = false;
        tab = 0;
        drawer = "";
        reviewPage = 1;
        docPage = 0;
        save();
        setBuilder();
        render();
        tick();
        notify("Đã nhập tiến độ từ bản sao JSON.");
        break;
      }
    }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (
      drawer &&
      !e.target.closest("#" + drawer) &&
      !e.target.closest('[data-act="drawer"]')
    ) {
      drawer = "";
      leftPane();
      rightPane();
      if (!b) return;
    }
    if (!b || b.disabled) return;
    if (b.dataset.room) openRoom(b.dataset.room);
    else if (b.dataset.act) clickAction(b);
  });
  document.addEventListener("submit", (e) => {
    const f = e.target;
    if (!f.dataset.form) return;
    e.preventDefault();
    const value = new FormData(f),
      answer = String(value.get("answer") || "").trim(),
      r = cur();
    if (f.dataset.form === "gap") {
      if (!answer) return;
      grade("gap", answer, E.norm(answer) === E.norm(r.gap[1]) ? 100 : 0);
    }
    if (f.dataset.form === "dict") {
      if (!answer) return;
      const i = Number(f.dataset.n);
      try {
        grade("dict" + i, answer, E.diff(r.listening[i][0], answer).score);
      } catch (err) {
        notify(err.message);
      }
    }
    if (f.dataset.form === "word" && s.cards[editingCard]) {
      s.cards[editingCard].meaning = String(value.get("meaning") || "").trim();
      save();
      closeModal();
      if (room === "review") renderReview();
      notify("Đã lưu thẻ từ vựng.");
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "notes") {
      s.notes[s.current] = e.target.value;
      save();
    }
    if (e.target.id === "doc-input") {
      docDraft = e.target.value;
      clearTimeout(docDebounce);
      docDebounce = setTimeout(() => analyze(true), 700);
    }
  });
  document.addEventListener("change", async (e) => {
    const el = e.target;
    if (el.id === "skill") {
      filter = el.value;
      leftPane();
    }
    if (el.id === "only-review") {
      onlyReview = el.checked;
      leftPane();
    }
    if (el.id === "doc-rate") {
      docRate = Number(el.value);
      stopSound();
    }
    if (el.id === "import-file" && el.files[0]) {
      try {
        const file = el.files[0];
        pendingImport = E.parseState(await file.text());
        modal(
          `<h2>Nhập tiến độ từ bản sao?</h2><p class="copy">Thay tiến độ trên thiết bị bằng dữ liệu từ <b>${esc(file.name)}</b>, gồm ${pendingImport.completed.length} bài hoàn thành và ${Object.keys(pendingImport.cards).length} thẻ.</p><div class="actions">${btn("confirm-import", "Nhập tiến độ", "", "primary")}${btn("close-modal", "Hủy", "", "small")}</div>`,
        );
      } catch {
        pendingImport = null;
        notify(
          "Không nhập được. Hãy chọn tệp JSON tiến độ hợp lệ được xuất từ EngLab.",
        );
      }
      el.value = "";
    }
  });
  $("#modal-close").addEventListener("click", closeModal);
  $("#modal").addEventListener("close", () => {
    pendingImport = null;
    editingCard = "";
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawer) {
      drawer = "";
      leftPane();
      rightPane();
    }
    if (
      e.target.matches('[role="tab"]') &&
      ["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)
    ) {
      e.preventDefault();
      setTab(
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? 3
            : (tab + (e.key === "ArrowRight" ? 1 : 3)) % 4,
      );
    }
  });
  function adjustWidth(side, px) {
    const other = side === "left" ? "right" : "left",
      otherWidth = $("#" + other).getBoundingClientRect().width;
    const max = Math.min(480, innerWidth - otherWidth - 350);
    widths[side] = Math.round(Math.max(165, Math.min(max, px)));
    collapsed[side] = false;
    collapsed.main = false;
    updateLayout();
  }
  for (const handle of $$(".handle")) {
    const side = handle.dataset.resize;
    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const start = e.clientX,
        base = $("#" + side).getBoundingClientRect().width;
      const wasCollapsed = collapsed[side] || collapsed.main;
      handle.setPointerCapture(e.pointerId);
      document.body.style.userSelect = "none";
      const move = (evt) => {
        adjustWidth(
          side,
          base + (evt.clientX - start) * (side === "left" ? 1 : -1),
        );
        if (wasCollapsed) {
          leftPane();
          rightPane();
          if (!$("#tabbody")) mainPane();
        }
      };
      const end = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("lostpointercapture", end);
        document.body.style.userSelect = "";
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("lostpointercapture", end);
    });
    handle.addEventListener("keydown", (e) => {
      if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        adjustWidth(
          side,
          $("#" + side).offsetWidth +
            (e.key === "ArrowRight" ? 20 : -20) * (side === "left" ? 1 : -1),
        );
        render();
      }
    });
  }
  const mq = matchMedia("(max-width:980px)");
  mq.addEventListener("change", () => {
    drawer = "";
    render();
  });
  window.addEventListener("pagehide", () => {
    halt();
    if (room === "docs" && s.document !== docDraft) {
      s.document = docDraft;
      save();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      tick();
      if (room === "review" && !s.exam) renderReview();
    }
  });
  $$(".toolbtn").forEach((b) =>
    b.setAttribute("aria-label", b.textContent.trim()),
  );
  $$("[data-icon]").forEach((node) => {
    node.outerHTML = ic(node.dataset.icon);
  });
  setBuilder();
  render();
  tick();
  timer = setInterval(tick, 1000);
  if (window.speechSynthesis) window.speechSynthesis.getVoices();
  if (storageIssue) notify(storageIssue);
}
if (typeof document !== "undefined") startEngLab();
