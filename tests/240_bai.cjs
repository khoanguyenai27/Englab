"use strict";
const { JSDOM, VirtualConsole } = require("jsdom");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const ROOT = path.resolve(__dirname, ".."),
  KEY = "englab.ielts.docs.v1",
  savedErrors = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let win,
  doc,
  blobs,
  plays,
  trackStops,
  sttCallback,
  downloads,
  groups = 0,
  resizeEvent;
function load(state) {
  if (win) win.close();
  const log = new VirtualConsole();
  log.on("jsdomError", (e) => savedErrors.push(e.message));
  log.on("error", (...messages) => savedErrors.push(messages.join(" ")));
  const dom = new JSDOM(
    fs.readFileSync(path.join(ROOT, "index.html"), "utf8"),
    {
      url: "https://englab.test/",
      runScripts: "outside-only",
      virtualConsole: log,
    },
  );
  win = dom.window;
  doc = win.document;
  blobs = new Map();
  plays = [];
  trackStops = [];
  downloads = [];
  if (state) win.localStorage.setItem(KEY, JSON.stringify(state));
  win.matchMedia = () => ({
    addEventListener(name, fn) {
      resizeEvent = fn;
    },
  });
  win.scrollTo = () => {};
  win.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  win.HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new win.Event("close"));
  };
  win.Audio = class {
    constructor(src) {
      this.src = src;
    }
    play() {
      plays.push([this.src, this.playbackRate]);
      return Promise.resolve();
    }
    pause() {}
  };
  win.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text;
    }
  };
  win.speechQueue = [];
  win.speechSynthesis = {
    getVoices: () => [{ lang: "en-GB", localService: true }],
    cancel() {},
    speak(u) {
      win.speechQueue.push(u);
      u.onstart();
    },
  };
  win.Blob = Blob;
  win.URL.createObjectURL = (b) => {
    const id = "blob:test/" + blobs.size;
    blobs.set(id, b);
    return id;
  };
  win.URL.revokeObjectURL = (key) => blobs.delete(key);
  win.HTMLAnchorElement.prototype.click = function () {
    downloads.push([this.download, blobs.get(this.href)]);
  };
  win.navigator.mediaDevices = {
    getUserMedia: async () => ({
      getTracks: () => [
        {
          stop() {
            trackStops.push(true);
          },
        },
      ],
    }),
  };
  win.MediaRecorder = class {
    constructor() {
      this.state = "inactive";
      this.mimeType = "audio/webm";
    }
    start() {
      this.state = "recording";
    }
    stop() {
      this.state = "inactive";
      this.ondataavailable({
        data: new Blob(["fixture"], { type: this.mimeType }),
      });
      setTimeout(() => this.onstop(), 0);
    }
  };
  win.SpeechRecognition = class {
    start() {
      sttCallback = () => {
        this.onresult({ results: [[{ transcript: "I drink hot tea." }]] });
        this.onend();
      };
    }
    abort() {}
  };
  for (const s of doc.querySelectorAll("script[src]"))
    win.eval(fs.readFileSync(path.join(ROOT, s.getAttribute("src")), "utf8"));
  win.innerWidth = 1440;
  resizeEvent();
}
const el = (selector, base = doc) => {
  const n = base.querySelector(selector);
  assert.ok(n, "Thiếu phần tử " + selector);
  return n;
};
const count = (s) => doc.querySelectorAll(s).length;
const click = (s) => el(s).click(),
  act = (a) => click(`[data-act="${a}"]`),
  tab = (n) => click(`[data-act=tab][data-n="${n}"]`),
  room = (r) => click(`[data-room="${r}"]`);
const state = () => JSON.parse(win.localStorage.getItem(KEY));
function set(selector, value, event = "input") {
  const n = el(selector);
  n.value = value;
  n.dispatchEvent(new win.Event(event, { bubbles: true }));
}
function submit(selector) {
  el(selector).dispatchEvent(
    new win.Event("submit", { bubbles: true, cancelable: true }),
  );
}
async function group(name, fn) {
  await fn();
  console.log("PASS DOM", ++groups, "·", name);
  assert.deepEqual(savedErrors, []);
}
const pro = (action, number) => {
  const scope = doc.querySelector("#modal[open]") ? "#modal " : "";
  click(
    scope +
      `[data-pro="${action}"]` +
      (number === undefined ? "" : `[data-n="${number}"]`),
  );
};
function openLesson(id) {
  // Reuse the same delegated lesson action in the exhaustive checks.
  // Opening the catalog is verified separately in the navigation group.
  const button = doc.createElement("button");
  button.dataset.pro = "resume";
  button.dataset.n = String(id);
  doc.body.append(button);
  button.click();
  button.remove();
}
function uniqueControls() {
  assert.equal(count('[data-room="home"]'), 1);
  assert.equal(count('[data-pro="theme"]'), 1);
  assert.equal(el('[data-room="home"]').textContent.trim(), "Hôm nay");
  assert.equal(el('[data-pro="theme"]').textContent.trim(), "Sáng / Tối");
}
function finishUtterances(start) {
  for (let i = start; i < win.speechQueue.length; i++) {
    assert.ok(i - start < 30, "Vượt giới hạn số đoạn TTS");
    win.speechQueue[i].onend();
  }
  const chunks = win.speechQueue.slice(start);
  assert.ok(chunks.length > 0);
  assert.ok(chunks.every((u) => u.lang === "en-GB"));
  return chunks.map((u) => u.text).join(" ");
}

(async () => {
  load();
  await group("Đủ 240 bài, tám chặng và điều hướng duy nhất", () => {
    assert.equal(win.LESSONS.length, 240);
    uniqueControls();
    pro("catalog");
    assert.equal(count("#modal .catalog details"), 8);
    assert.equal(count("#modal [data-pro=resume]"), 240);
    pro("resume", 31);
    for (const id of [1, 150, 151, 181, 240, 12]) {
      pro("catalog");
      pro("resume", id);
      pro("theme");
      uniqueControls();
      room("home");
      uniqueControls();
    }
    load(state());
    uniqueControls();
  });
  await group("Mỗi bài có đủ bốn bước và thẻ từ", () => {
    for (let id = 1; id <= 240; id++) {
      openLesson(id);
      for (let step = 0; step < 4; step++) {
        pro("step", step);
        assert.ok(el("#tabbody").textContent.trim());
        uniqueControls();
      }
      assert.equal(count(".flip-face"), 2);
    }
  });
  await group(
    "90 MP3 cũ đúng đường dẫn, 630 câu hoặc đoạn mới đi qua Web Speech",
    () => {
      for (let id = 1; id <= 240; id++) {
        openLesson(id);
        pro("step", 0);
        for (let clip = 0; clip < 3; clip++) {
          pro("clip", clip);
          const start = win.speechQueue.length,
            fileCount = plays.length;
          pro("play");
          if (id <= 30) {
            const pathExpected =
              "assets/speech/" +
              String(id).padStart(3, "0") +
              "-" +
              (clip || "model") +
              ".mp3";
            assert.equal(plays.at(-1)[0], pathExpected);
            assert.ok(fs.existsSync(path.join(ROOT, pathExpected)));
          } else {
            const lesson = win.LESSONS[id - 1];
            const expected =
              clip === 0 ? lesson.model : lesson.listening[clip - 1][0];
            assert.equal(
              finishUtterances(start),
              expected.replace(/\s+/g, " "),
            );
            assert.equal(plays.length, fileCount);
          }
        }
      }
    },
  );
  await group("Tốc độ, lặp TTS và trường hợp thiếu giọng", () => {
    openLesson(240);
    pro("step", 0);
    pro("rate");
    pro("loop");
    pro("play");
    assert.equal(win.speechQueue.at(-1).rate, 0.75);
    let previous = win.speechQueue.length;
    win.speechQueue.at(-1).onend();
    assert.equal(win.speechQueue.length, previous + 1);
    pro("loop");
    previous = win.speechQueue.length;
    win.speechQueue.at(-1).onend();
    assert.equal(win.speechQueue.length, previous);
    const synthesis = win.speechSynthesis;
    win.speechSynthesis = undefined;
    const fileCount = plays.length;
    pro("play");
    assert.equal(plays.length, fileCount);
    assert.match(el("#toast").textContent, /chưa hỗ trợ/);
    win.speechSynthesis = synthesis;
  });
  await group("Ghép cụm và điền từ khóa cho đủ 120 bài mới", () => {
    for (let id = 121; id <= 240; id++) {
      openLesson(id);
      pro("step", 2);
      pro("drill", 0);
      const lesson = win.LESSONS[id - 1];
      for (let i = 0; i < lesson.parts.length; i++) pro("build", i);
      pro("check-build");
      assert.equal(state().attempts[id].builder.score, 100);
      pro("drill", 1);
      const tokens = win.EngLabCore.words(lesson.listening[0][0]);
      for (const input of doc.querySelectorAll(".guided input"))
        input.value = tokens[Number(input.name.slice(1))];
      submit("[data-pro-form=guided]");
      assert.equal(state().attempts[id].dict0.score, 100);
    }
  });
  await group(
    "30 bài Listening có đề, đáp án và lời thoại, tám bài có sơ đồ",
    () => {
      for (let id = 151; id <= 180; id++) {
        openLesson(id);
        pro("step", 2);
        assert.equal(count(".ielts-map"), Number(id >= 173));
        assert.equal(el("#ielts-transcript").textContent, "");
        const start = win.speechQueue.length;
        pro("listen-task");
        const lesson = win.LESSONS[id - 1];
        assert.equal(finishUtterances(start), lesson.listening[0][0]);
        set("[data-form=gap] input", lesson.gap[1]);
        submit("[data-form=gap]");
        assert.equal(state().attempts[id].gap.score, 100);
        assert.match(el("#ielts-transcript").textContent, /Xem lời thoại/);
      }
    },
  );
  await group("60 bài đọc và ngữ pháp có văn bản, câu hỏi và chấm điểm", () => {
    for (let id = 181; id <= 240; id++) {
      openLesson(id);
      pro("step", 2);
      const lesson = win.LESSONS[id - 1];
      assert.equal(el(".ielts-passage").textContent, lesson.document[0]);
      const correct = lesson.mcq[2];
      click(`[data-kind=mcq][data-n="${(correct + 1) % 3}"]`);
      assert.equal(state().attempts[id].mcq.score, 0);
      click(`[data-kind=mcq][data-n="${correct}"]`);
      assert.equal(state().attempts[id].mcq.score, 100);
      if (id >= 231) {
        set("[data-form=gap] input", lesson.gap[1]);
        submit("[data-form=gap]");
        assert.equal(state().attempts[id].gap.score, 100);
      }
    }
  });
  await group(
    "Bài 240 hoàn thành, lưu tiến độ và tải lại không nhân đôi nút",
    () => {
      pro("step", 3);
      pro("next-step");
      assert.ok(state().completed.includes(240));
      load(state());
      uniqueControls();
      assert.ok(state().completed.includes(240));
    },
  );
  console.log("PASS · Tám nhóm kiểm thử tương tác, không có lỗi console DOM.");
})()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => win?.close());
