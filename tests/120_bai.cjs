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
  win.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  win.speechQueue = [];
  win.speechSynthesis = {
    getVoices: () => [{lang:"en-GB",localService:true}],
    cancel() {},
    speak(u) { win.speechQueue.push(u); u.onstart(); }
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
(async()=>{
load();
const pro=(a,n)=>click((doc.querySelector('#modal[open]')?'#modal ':'')+'[data-pro="'+a+'"]'+(n===undefined?'':'[data-n="'+n+'"]'));
await group("Đủ 120 bài, dải ID và 4 chặng tải thành công",()=>{
assert.equal(win.LESSONS.length,120);
pro("catalog");assert.equal(count("#modal [data-pro=resume]"),120);pro("resume",31);
});
await group("Mọi bài mới hiển thị đủ bốn bước và 3 thẻ",()=>{
for(let id=31;id<=120;id++){
pro("catalog");pro("resume",id);
for(let i=0;i<4;i++){pro("step",i);assert(el("#tabbody").textContent.trim());}
assert.equal(win.LESSONS[id-1].vocab.length,3);
}
});
await group("270 câu mới dùng Web Speech đúng văn bản, không gọi Audio",()=>{
const before=plays.length;
for(let id=31;id<=120;id++){
pro("catalog");pro("resume",id);pro("step",0);
for(let i=0;i<3;i++){
pro("clip",i);pro("play");
const expected=i===0?win.LESSONS[id-1].model:win.LESSONS[id-1].listening[i-1][0];
assert.equal(win.speechQueue.at(-1).text,expected);
assert.equal(win.speechQueue.at(-1).lang,"en-GB");
}
}
assert.equal(plays.length,before);
});
await group("Câu cũ tiếp tục dùng đúng MP3, tốc độ và lặp câu mới",()=>{
pro("catalog");pro("resume",1);pro("step",0);pro("play");
assert.equal(plays.at(-1)[0],"assets/speech/001-model.mp3");
pro("catalog");pro("resume",61);pro("step",0);pro("rate");pro("loop");pro("play");
assert.equal(win.speechQueue.at(-1).rate,.75);
let previous=win.speechQueue.length;win.speechQueue.at(-1).onend();assert.equal(win.speechQueue.length,previous+1);
pro("loop");previous=win.speechQueue.length;win.speechQueue.at(-1).onend();assert.equal(win.speechQueue.length,previous);
});
await group("Thiết bị thiếu Web Speech được thông báo, không tải MP3 thiếu",()=>{
win.speechSynthesis=undefined;win.SpeechSynthesisUtterance=undefined;let before=plays.length;pro("play");assert.equal(plays.length,before);assert.match(el("#toast").textContent,/chưa hỗ trợ/);
});
await group("Ghép cụm và guided dictation của cả 90 bài mới",()=>{
for(let id=31;id<=120;id++){
pro("catalog");pro("resume",id);pro("step",2);pro("drill",0);
for(let i=0;i<win.LESSONS[id-1].parts.length;i++)pro("build",i);
pro("check-build");assert.equal(state().attempts[id].builder.score,100);
pro("drill",1);
const tokens=win.EngLabCore.words(win.LESSONS[id-1].listening[0][0]);
for(const input of doc.querySelectorAll(".guided input"))input.value=tokens[Number(input.name.slice(1))];
submit("[data-pro-form=guided]");assert.equal(state().attempts[id].dict0.score,100);
}
});
assert.deepEqual(savedErrors,[]);
console.log("PASS · 90 bài mới đi qua luồng học, 270 câu TTS, không có lỗi console DOM.");
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>win?.close());
