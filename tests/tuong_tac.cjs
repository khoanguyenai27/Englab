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
(async () => {
  load();
  await group("Nạp dữ liệu và hiển thị tổng tiến độ", () => {
    assert.equal(count(".lesson-link"), 30);
    assert.match(el(".progress-label").textContent, /0 \/ 240/);
    assert.equal(count("#tabbody .card"), 4);
  });
  await group("Bảy chặng chờ dữ liệu", () => {
    for (let n = 2; n <= 8; n++) click(`[data-act=stage][data-n="${n}"]`);
    assert.equal(count(".unloaded"), 7);
  });
  await group("120 tab của 30 bài đều hiển thị đầy đủ", () => {
    for (let i = 1; i <= 30; i++) {
      click(`.lesson-link[data-n="${i}"]`);
      assert.equal(count("#tabbody .card"), 4);
      assert.equal(count(".traps li"), 3);
      tab(1);
      assert.equal(count("#tabbody .card"), 4);
      tab(2);
      assert.equal(count("[data-form=dict]"), 2);
      tab(3);
      assert.equal(count(".vocab-card"), 3);
    }
    click('.lesson-link[data-n="1"]');
  });
  await group("Thu gọn ba cột, đổi chiều rộng và mở lại", () => {
    for (const side of ["main", "right", "left"]) {
      click(`[data-act=collapse][data-side="${side}"]`);
      click(`#${side} .pane-rail`);
    }
    el(".handle").dispatchEvent(
      new win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    assert.match(doc.documentElement.style.getPropertyValue("--left"), /px/);
  });
  await group("Ghi nhớ hoàn thành, ghi chú và bật tắt bản dịch", () => {
    set("#notes", "Ôn âm cuối /k/ & listen.");
    act("complete");
    act("translate");
    assert.equal(count(".dialog-lines .translation"), 2);
    act("translate");
    assert.equal(count(".dialog-lines .translation"), 0);
    const s = state();
    load(s);
    assert.equal(el("#notes").value, s.notes[1]);
    assert.match(el(".progress-label").textContent, /1 \/ 240/);
  });
  await group("Lọc theo lỗi và kỹ năng, làm lại để gỡ bài cần ôn", () => {
    tab(1);
    click('[data-kind=mcq][data-n="0"]');
    el("#only-review").click();
    assert.equal(count(".lesson-link"), 1);
    click('[data-kind=mcq][data-n="1"]');
    assert.equal(count(".lesson-link"), 0);
    el("#only-review").click();
    set("#skill", "IELTS", "change");
    assert.equal(count(".lesson-link"), 1);
    set("#skill", "", "change");
  });
  await group("Chấm điền từ, ghép thẻ và động từ chính", () => {
    set("[data-form=gap] input", "DRINK");
    submit("[data-form=gap]");
    assert.equal(state().attempts[1].gap.score, 100);
    click('[data-act=tile][data-n="0"]');
    act("untile");
    assert.equal(count(".token.chosen"), 0);
    for (let i = 0; i < 4; i++) click(`[data-act=tile][data-n="${i}"]`);
    act("builder-check");
    assert.equal(state().attempts[1].builder.score, 100);
    click('[data-kind=verb][data-n="1"]');
    assert.equal(state().attempts[1].verb.score, 100);
  });
  await group("Đối chiếu chính tả, xử lý từ thiếu và chấm lại", () => {
    tab(2);
    set("#dict-0", "I drink tea");
    submit("[data-form=dict]");
    assert.equal(el(".mark.missing").textContent, "+ hot");
    set("#dict-0", "I drink hot tea!");
    submit("[data-form=dict]");
    assert.equal(state().attempts[1].dict0.score, 100);
  });
  await group("Chọn MP3 ngoại tuyến và tốc độ 0.75×", () => {
    click('[data-source=listening][data-rate="0.75"]');
    const [src, rate] = plays.at(-1);
    assert.ok(fs.existsSync(path.join(ROOT, src)));
    assert.equal(rate, 0.75);
  });
  await group(
    "Vòng đời MediaRecorder, giải phóng micro, nghe lại và xử lý STT mô phỏng",
    async () => {
      act("record");
      await wait(10);
      assert.match(el("[data-act=stop-rec]").textContent, /Dừng ghi âm/);
      act("stop-rec");
      await wait(5);
      assert.match(el("#mic-0 audio").src, /^blob:/);
      assert.ok(trackStops.length);
      act("recognize");
      sttCallback();
      assert.match(el("#stt-0").textContent, /I drink hot tea/);
    },
  );
  await group("Từ bài học vào sổ thẻ, SM-2 cập nhật lịch ôn", () => {
    tab(3);
    click(".vocab-card [data-act=add-word]");
    assert.equal(count(".vocab-card [data-act=show-word]"), 1);
    room("review");
    act("flip");
    click('[data-act=rate][data-n="4"]');
    assert.equal(state().cards["w:drink"].interval, 1);
    assert.equal(state().cards["w:drink"].reps, 1);
  });
  await group(
    "Dán văn bản, tự tách câu, tô từ nối và bị động, lưu thẻ có ngữ cảnh",
    async () => {
      room("docs");
      set("#doc-input", "However, the map was drawn by hand. I like that map.");
      await wait(750);
      assert.equal(count(".doc-line"), 2);
      assert.equal(count(".passive"), 2);
      assert.equal(count(".connector"), 2);
      click("[data-act=doc-word][data-word=map]");
      set("#word-meaning", "bản đồ");
      submit("[data-form=word]");
      const c = state().cards["w:map"];
      assert.equal(c.meaning, "bản đồ");
      assert.match(c.example, /drawn/);
    },
  );
  await group(
    "Web Speech nhận đúng câu, đúng tốc độ, dừng phát khi chuyển phòng",
    () => {
      const queue = [];
      let cancelled = 0;
      win.SpeechSynthesisUtterance = class {
        constructor(text) {
          this.text = text;
        }
      };
      win.speechSynthesis = {
        getVoices: () => [{ lang: "en-GB", localService: true }],
        cancel: () => cancelled++,
        speak: (u) => {
          queue.push(u);
          u.onstart();
        },
      };
      set("#doc-rate", "0.7", "change");
      act("doc-all");
      assert.equal(queue[0].rate, 0.7);
      queue[0].onend();
      assert.equal(queue.length, 2);
      act("stop-sound");
      queue[1].onend();
      assert.equal(queue.length, 2);
      assert.ok(cancelled);
    },
  );
  await group("Phòng IPA có 44 nút, âm mẫu và hai từ đối chiếu", () => {
    room("ipa");
    assert.equal(count(".phoneme"), 44);
    for (let i = 0; i < 44; i++) {
      click(`[data-act=ipa][data-n="${i}"]`);
      act("ipa-example");
      click('[data-act=ipa-pair][data-n="1"]');
      assert.equal(count(".pairbtn"), 2);
    }
    assert.ok(plays.every(([p]) => fs.existsSync(path.join(ROOT, p))));
  });
  await group(
    "Đầu vào 12 câu, giữ đồng hồ khi mở lại, chấm bài và lưu lời giải",
    () => {
      room("review");
      click("[data-type=placement]");
      click('[data-act=exam-answer][data-n="0"]');
      click('[data-act=exam-step][data-n="1"]');
      const prev = state();
      load(prev);
      room("review");
      assert.equal(state().exam.end, prev.exam.end);
      assert.equal(state().exam.index, 1);
      act("submit-exam");
      act("end-exam");
      assert.equal(state().exam, null);
      assert.equal(state().history.at(-1).breakdown.length, 12);
      assert.match(state().history.at(-1).detail, /1\/12/);
      act("close-modal");
    },
  );
  await group("Thi thử tạo 10 câu và tự nộp khi hết giờ", () => {
    click("[data-type=mock]");
    const s = state();
    assert.equal(s.exam.questions.length, 10);
    s.exam.end = Date.now() - 5;
    load(s);
    assert.equal(state().exam, null);
    assert.match(state().history.at(-1).detail, /hết giờ/);
  });
  await group("Xuất JSON, nhập khôi phục và từ chối tệp hỏng", async () => {
    act("export");
    const [filename, blob] = downloads.at(-1);
    assert.match(filename, /\.json$/);
    const raw = await blob.text(),
      backup = JSON.parse(raw);
    set("#notes", "thay đổi tạm");
    async function importFile(text) {
      const n = el("#import-file");
      Object.defineProperty(n, "files", {
        configurable: true,
        value: [{ name: "backup.json", text: async () => text }],
      });
      n.dispatchEvent(new win.Event("change", { bubbles: true }));
      await wait(5);
    }
    await importFile(raw);
    act("confirm-import");
    assert.equal(el("#notes").value, backup.notes[1]);
    await importFile('{"bad":true}');
    assert.deepEqual(state(), backup);
    assert.match(el("#toast").textContent, /Không nhập được/);
  });
  await group("Ngăn điều hướng và sổ tay trên màn hình hẹp", () => {
    win.innerWidth = 390;
    resizeEvent();
    click(".mobile-panels [data-side=left]");
    assert.ok(el("#left").classList.contains("drawer"));
    click("#left .mobile-close button");
    click(".mobile-panels [data-side=right]");
    assert.ok(el("#right").classList.contains("drawer"));
    click("#right .mobile-close button");
    assert.ok(!el("#right").classList.contains("drawer"));
  });
  assert.deepEqual(savedErrors, []);
  console.log(`${groups}/${groups} nhóm tương tác đạt (DOM mô phỏng).`);
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => win?.close());
