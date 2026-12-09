// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sona Education 2 contributors
// Sona Education 2 for Android and Windows. Same quizzes as the Linux version.
"use strict";
const $ = id => document.getElementById(id);
const native = window.AppNative || null;
const CHALLENGE = "Challenge quiz";

// ---- Saving -------------------------------------------------------------
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { tell("Could not save. The storage for this app may be full."); } }
};
const readerOn = () => !!(native && native.isScreenReaderOn && native.isScreenReaderOn());
const newUser = () => ({ settings: { speech: null, rate: 1, size: "", theme: "" }, quizzes: {}, unfinished: {}, books: {} });
// users: [{ name, salt, hash }]. Without a password there is no salt or hash.
let users = store.get("users", []), user = null, me = newUser();
function loadUser(name) {
  user = name;
  const d = newUser(), s = name ? store.get("user:" + name, {}) : {};
  me = { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } };
  if (name) store.set("last", name);
  applyLooks();
}
const save = () => { if (user) store.set("user:" + user, me); };
// Keep the best score, and forget the place in the quiz, which is now done.
function record(name, score, total) {
  const pct = Math.round(100 * score / total), old = me.quizzes[name], tries = (old ? old.tries || 0 : 0) + 1;
  me.quizzes[name] = !old || pct >= old.percent ? { score, total, percent: pct, tries } : { ...old, tries };
  delete me.unfinished[name]; save();
}
function applyLooks() {
  document.body.className = me.settings.theme;
  document.documentElement.className = me.settings.size;
}
// A convenience lock for shared devices: only a salted hash is stored.
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
async function hashOf(password, salt) {
  const enc = new TextEncoder(), key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 200000 }, key, 256));
}

// ---- Speaking -----------------------------------------------------------
const speechOn = () => me.settings.speech === null ? !readerOn() : me.settings.speech;
function voice(text) {
  if (native && native.speak) { native.speak(text, me.settings.rate, true); return; }
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = me.settings.rate; speechSynthesis.speak(u);
}
function hush() { if (native && native.stop) native.stop(); else if (window.speechSynthesis) speechSynthesis.cancel(); }
// say: the built-in voice only (a screen reader reads the page by itself).
function say(text) { if (speechOn()) voice(text); }
// tell: an important message, also put in the live region for screen readers.
let flip = false, tellTimer = 0;
function tell(text) {
  flip = !flip; clearTimeout(tellTimer);
  $("status").textContent = "";
  // A moment later, so it is heard after any change of focus.
  tellTimer = setTimeout(() => { $("status").textContent = text + (flip ? " " : ""); }, 120);
  say(text);
}

// ---- Building pages -----------------------------------------------------
function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k.startsWith("aria-") || k === "role") e.setAttribute(k, v);
    else e[k] = v;
  }
  e.append(...kids); return e;
}
const para = t => el("p", { textContent: t });
function button(text, fn, hint) {
  const b = el("button", { type: "button", onclick: () => fn() }, text);
  if (hint) b.append(el("small", { textContent: hint }));
  return b;
}
let goBack = null;
// Show a page. Focus goes to its heading, so screen readers start at the top.
function page(title, back, kids, spoken, backWord) {
  hush(); goBack = back; clearTimeout(tellTimer); $("status").textContent = "";
  const h = el("h1", { textContent: title, tabIndex: -1 }), m = $("main");
  m.textContent = "";
  m.append(h, ...kids);
  if (back) m.append(button(backWord || "Back", back));
  document.title = title + " - Sona Education 2";
  scrollTo(0, 0); h.focus();
  say(title + ". " + (spoken || ""));
}
window.appBack = () => { if (goBack) { goBack(); return true; } return false; };
window.appPause = hush;
addEventListener("keydown", e => { if (e.key === "Escape" && goBack) { e.preventDefault(); goBack(); } });
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const L = i => "ABCDEFGH"[i];
function mix(q) { const right = q.c[q.a], c = shuffle(q.c); return { ...q, c, a: c.indexOf(right) }; }
const sample = (pool, n) => shuffle(pool).slice(0, n).map(mix);
function options(legend, name, items, value, fn) {
  const f = el("fieldset", {}, el("legend", { textContent: legend }));
  for (const [v, t] of items)
    f.append(el("label", { className: "opt" }, el("input", { type: "radio", name, value: String(v), checked: v === value, onchange: () => fn(v) }), t));
  return f;
}

// ---- Quizzes and study sheets -------------------------------------------
function quiz(subject, title, make, back, passage) {
  const name = subject + ": " + title, saved = me.unfinished[name];
  let qs = saved ? saved.qs : make(), i = saved ? saved.index : 0, score = saved ? saved.score : 0, resumed = !!saved;
  const again = () => { delete me.unfinished[name]; save(); quiz(subject, title, make, back, passage); };
  function show() {
    const q = qs[i]; let chosen = null, done = false;
    const f = options("Question " + (i + 1) + " of " + qs.length + ". " + q.q, "answer", q.c.map((c, n) => [n, L(n) + ". " + c]), null, n => { chosen = n; });
    const check = button("Submit answer", submit);
    const result = para(""); result.hidden = true;
    const next = button(i + 1 < qs.length ? "Next question" : "See my results", () => { i++; i < qs.length ? show() : finish(); });
    next.hidden = true;
    function submit() {
      if (done) return;
      if (chosen === null) { tell("Please choose an answer first."); return; }
      done = true;
      const ok = chosen === q.a; if (ok) score++;
      // Saved now, so nothing is lost if the app closes suddenly.
      if (i + 1 < qs.length) { me.unfinished[name] = { index: i + 1, score, qs }; save(); } else record(name, score, qs.length);
      const m = (ok ? "Correct! " : "Not quite. The correct answer is " + L(q.a) + ": " + q.c[q.a].replace(/\.$/, "") + ". ") + q.e;
      f.disabled = true; check.hidden = true; result.hidden = false; next.hidden = false;
      result.textContent = m; next.focus(); tell(m);
    }
    f.addEventListener("keydown", e => {
      if (e.ctrlKey || e.altKey || e.metaKey || done) return;
      if (e.key === "Enter") { e.preventDefault(); submit(); return; }
      let n = "12345678".indexOf(e.key); if (n < 0) n = "abcdefgh".indexOf(e.key.toLowerCase());
      if (e.key.length === 1 && n >= 0 && n < q.c.length) { const r = f.querySelectorAll("input")[n]; r.checked = true; r.focus(); chosen = n; }
    });
    const kids = [f, check, result, next, button("Start over", again, "Begin this quiz again")];
    const note = resumed ? "Continuing where you left off. " : ""; resumed = false;
    // The passage stays at hand below its heading, closed until wanted.
    if (passage) kids.splice(1, 0, el("details", {}, el("summary", { textContent: "Read the passage again" }), ...passage.text.split("\n\n").map(para)));
    if (note) kids.unshift(para(note.trim()));
    page(title, back, kids, note + "Question " + (i + 1) + " of " + qs.length + ". " + q.q + " " + q.c.map((c, n) => L(n) + ": " + c + ".").join(" "), "Save and leave");
  }
  function finish() {
    const pct = Math.round(100 * score / qs.length);
    const t = "You scored " + score + " out of " + qs.length + ", which is " + pct + " percent. " + (pct >= 90 ? "Excellent work!" : pct >= 70 ? "Good job! Keep practicing." : "Keep learning and try again. You can do it!");
    page(title + " finished", back, [para(t), button("Try again", again)], t);
  }
  show();
}
function textbook(s, back) {
  const mark = me.books[s.name], here = () => textbook(s, back);
  page(s.name + " textbook", back, [
    ...(mark === undefined ? [] : [button("Continue at chapter " + (mark + 1), () => chapter(s, mark, here))]),
    ...s.chapters.map(([t], n) => button("Chapter " + (n + 1) + ": " + t, () => chapter(s, n, here)))], "Choose a chapter.");
}
function chapter(s, n, back) {
  const [t, x] = s.chapters[n], z = s.quizzes[n], head = "Chapter " + (n + 1) + ": " + t;
  me.books[s.name] = n; save();
  const kids = [para("Chapter " + (n + 1) + " of " + s.chapters.length), ...x.split("\n\n").map(para), button("Read aloud", () => voice(head + ". " + x)), button("Stop reading", hush),
    button("Take this chapter's quiz", () => quiz(s.name, z.title, () => sample(z.qs, z.qs.length), () => chapter(s, n, back)))];
  if (n + 1 < s.chapters.length) kids.push(button("Next chapter", () => chapter(s, n + 1, back)));
  if (n > 0) kids.push(button("Previous chapter", () => chapter(s, n - 1, back)));
  page(head, back, kids);
}
function passagePage(subject, p, back) {
  page(p.title, back, [...p.text.split("\n\n").map(para), button("Read aloud", () => voice(p.title + ". " + p.text)), button("Stop reading", hush),
    button("Answer the questions", () => quiz(subject, "Passage: " + p.title, () => p.qs.map(mix), back, p))]);
}
function sheets(list, back) {
  let i = 0;
  (function show() {
    const [t, x] = list[i], kids = [para("Study sheet " + (i + 1) + " of " + list.length), ...x.split("\n\n").map(para)];
    kids.push(button("Read aloud", () => voice(t + ". " + x)), button("Stop reading", hush));
    if (i + 1 < list.length) kids.push(button("Next", () => { i++; show(); }));
    if (i > 0) kids.push(button("Previous", () => { i--; show(); }));
    page(t, back, kids);
  })();
}

// ---- Sign in and home ---------------------------------------------------
const field = (text, type) => {
  const i = el("input", { type, maxLength: 30, autocomplete: "off", autocapitalize: type === "password" ? "off" : "words" });
  return [el("label", {}, text, i), i];
};
function signIn() {
  const last = store.get("last", null);
  loadUser(null);
  if (last) { const s = store.get("user:" + last, {}); if (s.settings) { Object.assign(me.settings, s.settings); applyLooks(); } }
  page("Sign in", null, [
    para("Welcome to Sona Education 2, with college level quizzes for blind and sighted students. Sign in so your progress is saved."),
    ...users.map(u => button("Sign in as " + u.name, () => { if (u.hash) askPassword(u); else { loadUser(u.name); home(); } }, u.hash ? "Needs a password" : "")),
    button("Create a new profile", createProfile), button("Continue as guest", () => { loadUser(null); home(); }, "Progress is not saved")
  ], "Choose a profile, create a new profile, or continue as guest.");
}
function askPassword(u) {
  const [label, pw] = field("Password for " + u.name, "password");
  async function go() {
    const ok = await hashOf(pw.value, u.salt) === u.hash;
    if (!pw.isConnected) return;  // the learner has already left this page
    if (ok) { loadUser(u.name); home(); } else { pw.value = ""; pw.focus(); tell("That password is not correct. Please try again."); }
  }
  pw.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  page("Sign in as " + u.name, signIn, [label, button("Sign in", go)], "Type your password.");
  pw.focus();
}
function createProfile() {
  const [l1, name] = field("Your name", "text"), [l2, pw] = field("Password, optional", "password"), [l3, pw2] = field("Type the password again", "password");
  let busy = false;
  const wrong = (t, i) => { tell(t); i.focus(); };
  async function create() {
    const n = name.value.trim(), p = pw.value;
    if (busy) return;
    if (!/[\p{L}\p{N}]/u.test(n)) return wrong("Please type a name.", name);
    if (users.some(u => u.name.toLowerCase() === n.toLowerCase())) return wrong("A profile named " + n + " already exists.", name);
    if (p !== pw2.value) return wrong("The two passwords do not match. Please try again.", pw);
    if (p && p.length < 4) return wrong("A password needs at least 4 characters.", pw);
    busy = true;
    const u = { name: n };
    if (p) { u.salt = hex(crypto.getRandomValues(new Uint8Array(16))); u.hash = await hashOf(p, u.salt); }
    users.push(u); store.set("users", users); loadUser(n); save(); home();
  }
  for (const i of [name, pw, pw2]) i.addEventListener("keydown", e => { if (e.key === "Enter") create(); });
  page("Create a new profile", signIn, [para("The password is optional. Leave both password boxes empty for no password."), l1, l2, l3, button("Create profile", create)], "Type your name. The password is optional.");
}
function home() {
  page("Home", signIn, [
    para(user ? "Signed in as " + user + ". Your progress is saved after every answer." : "Guest. Your progress is not saved."),
    ...CONTENT.subjects.map(s => button(s.name, () => subject(s), s.desc)),
    button("My progress", progress, "See your saved scores"), button("Settings", settings, "Speech, text size, and colors"),
    para("Sona Education 2, version " + CONTENT.version + ". Free software under the GNU GPL, version 3 or later. It comes with no warranty. Source code: github.com/carol-weeks/sona-education-2")
  ], "Choose an app.", "Sign out");
}
function subject(s) {
  const here = () => subject(s), name = t => s.name + ": " + t;
  const status = t => {
    const u = me.unfinished[name(t)], b = me.quizzes[name(t)], w = [];
    if (u) w.push("Continue at question " + (u.index + 1));
    if (b) w.push("Best score " + b.percent + " percent");
    return w.join(". ") || "Not started";
  };
  page(s.name, home, [para(s.desc),
    button("Textbook", () => textbook(s, here), me.books[s.name] === undefined ? s.chapters.length + " chapters. Not started" : "Continue at chapter " + (me.books[s.name] + 1)),
    ...s.quizzes.map((z, n) => button("Quiz " + (n + 1) + ": " + z.title, () => quiz(s.name, z.title, () => sample(z.qs, z.qs.length), here), status(z.title))),
    button(CHALLENGE, () => quiz(s.name, CHALLENGE, () => sample(s.quizzes.flatMap(z => z.qs), 10), here), "Ten surprise questions. " + status(CHALLENGE)),
    button("Study sheets", () => sheets(s.quizzes.map(z => z.sheet), here), "Questions with their answers"),
    ...s.passages.map((p, n) => button("Passage " + (n + 1) + ": " + p.title, () => passagePage(s.name, p, here), "Read, then answer questions. " + status("Passage: " + p.title)))
  ], "Choose the textbook, a quiz, or a passage.");
}

// ---- Progress and settings ----------------------------------------------
function progress() {
  const kids = [];
  for (const s of CONTENT.subjects) {
    const lines = [];
    for (const t of [...s.quizzes.map(z => z.title), CHALLENGE, ...s.passages.map(p => "Passage: " + p.title)]) {
      const b = me.quizzes[s.name + ": " + t], u = me.unfinished[s.name + ": " + t];
      if (b) lines.push(t + ": best score " + b.score + " out of " + b.total + ", " + b.percent + " percent.");
      if (u) lines.push(t + ": you are at question " + (u.index + 1) + " of " + u.qs.length + ".");
    }
    if (!lines.length) continue;
    const done = s.quizzes.filter(z => me.quizzes[s.name + ": " + z.title]).length;
    kids.push(el("h2", { textContent: s.name }), para(done + " of " + s.quizzes.length + " quizzes finished."), el("ul", {}, ...lines.map(x => el("li", { textContent: x }))));
  }
  if (!kids.length) kids.push(para("Nothing here yet. Take a quiz in any app and your score will appear here."));
  if (!user) kids.unshift(para("You are a guest, so progress is not saved."));
  page("My progress", home, kids, kids.map(k => k.textContent).join(" "));
}
function settings() {
  const s = me.settings, set = (k, v) => { s[k] = v; save(); applyLooks(); };
  const check = (k, t, on) => el("label", { className: "opt" }, el("input", { type: "checkbox", checked: on, onchange: e => { set(k, e.target.checked); if (!e.target.checked) hush(); } }), t);
  page("Settings", home, [
    el("fieldset", {}, el("legend", { textContent: "Sound and speech" }),
      check("speech", "Built-in voice. Turn this off if you use a screen reader.", speechOn())),
    options("Voice speed", "rate", [[0.7, "Slow"], [1, "Normal"], [1.5, "Fast"], [2, "Very fast"]], s.rate, v => { set("rate", v); voice("This is the voice speed."); }),
    options("Text size", "size", [["", "Normal"], ["large", "Large"], ["xlarge", "Extra large"]], s.size, v => set("size", v)),
    options("Colors", "theme", [["", "Standard"], ["dark", "White on black"], ["light", "Black on white"], ["yellow", "Yellow on black"]], s.theme, v => set("theme", v)),
    para("Changes are saved right away. In a quiz with a keyboard, press 1 to 4 to choose an answer and Enter to submit. Escape goes back.")
  ]);
}
signIn();
