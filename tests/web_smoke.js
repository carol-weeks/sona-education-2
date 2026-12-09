// SPDX-License-Identifier: GPL-3.0-or-later
// Takes every quiz in the Android and Windows app. Needs a (hidden) display:
//   electron tests/web_smoke.js
const { app, BrowserWindow, ipcMain } = require("electron");
const fs = require("fs"), os = require("os"), path = require("path"), W = path.join(__dirname, "..", "mobile", "www");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "sona2-")));
ipcMain.on("reader", e => { e.returnValue = true; });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 400, height: 800, webPreferences: { preload: path.join(__dirname, "../windows/app/preload.js") } });
  const errors = [];
  win.webContents.on("console-message", e => { if (e.level === "error" || e.level === "warning") errors.push(e.message); });
  const helpers = `
      const btns = () => [...document.querySelectorAll("#main button")].filter(b => !b.hidden);
      const find = t => btns().find(b => b.firstChild.textContent === t);
      const go = t => { const b = find(t); if (!b) throw new Error("no button " + t + " on " + document.title); b.click(); };
      const ok = (c, m) => { if (!c) throw new Error(m); };
      const tick = ms => new Promise(r => setTimeout(r, ms));
      const until = async f => { for (let n = 0; n < 100 && !f(); n++) await tick(50); ok(f(), "waited too long on " + document.title); };
      const box = n => document.querySelectorAll("#main input")[n];
      const lum = c => { const v = c.match(/[\\d.]+/g).slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
      const back = e => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (!/^rgba.*, 0\\)$/.test(c)) return c; } return "rgb(255,255,255)"; };
      const looks = () => { for (const e of document.querySelectorAll("#main button,#main p,#main h1,#main legend,#main label,#main input")) {
        if (!e.offsetParent) continue;
        const [x, y] = [lum(getComputedStyle(e).color), lum(back(e))].sort((m, n) => n - m);
        ok((x + .05) / (y + .05) >= 7, "low contrast " + document.title + " " + e.outerHTML.slice(0, 60));
        if (e.matches("button,label.opt,input[type=text],input[type=password]")) ok(e.getBoundingClientRect().height >= 48, "too small " + e.outerHTML.slice(0, 60));
      } };
      let pages = 0, quizzes = 0;
      const seen = () => { pages++; ok(["H1", "INPUT"].includes(document.activeElement.tagName), "focus " + document.title);
        ok(document.documentElement.scrollWidth <= innerWidth + 1, "too wide: " + document.title);
        for (const i of document.querySelectorAll("input")) ok(i.closest("label"), "no label"); looks(); };
      const answer = right => { const q = CONTENT.subjects.flatMap(s => [...s.quizzes, ...s.passages].flatMap(z => z.qs)).find(q => document.querySelector("legend").textContent.endsWith(". " + q.q));
        const r = [...document.querySelectorAll("fieldset label")].findIndex(l => l.textContent.slice(3) === q.c[q.a]);
        box(right ? r : (r + 1) % 4).click(); go("Submit answer"); };
      const nextQ = () => { const b = find("Next question") || find("See my results"); ok(document.activeElement === b, "focus next"); b.click(); };
      const doQuiz = () => { quizzes++; while (find("Submit answer")) { go("Submit answer"); ok(find("Submit answer"), "unanswered accepted"); answer(true); nextQ(); } ok(find("Try again") && document.body.textContent.includes("100 percent"), "quiz end"); };
      const quizButton = n => btns().find(b => b.textContent.startsWith("Quiz " + n + ":"));`;
  const run = code => win.webContents.executeJavaScript("(async () => {" + helpers + code + "})()");
  let out;
  try {
    await win.loadFile(path.join(W, "index.html"));
    await run(`seen(); go("Create a new profile"); seen();
      go("Create profile"); await tick(200); ok($("status").textContent.includes("type a name"), "needs a name");
      box(0).value = "Sam"; box(1).value = "secret1"; box(2).value = "other"; go("Create profile"); await tick(200); ok($("status").textContent.includes("do not match"), "match");
      box(2).value = "secret1"; go("Create profile"); await until(() => document.title.startsWith("Home")); seen();
      ok(!localStorage.users.includes("secret1"), "password must not be stored");
      go("Law"); seen(); quizButton(1).click(); seen();
      for (const r of [true, false, true]) { answer(r); nextQ(); }
      answer(true);`);
    // Close in the middle of a quiz, as if the app was shut suddenly.
    await win.loadFile(path.join(W, "index.html"));
    out = await run(`go("Sign in as Sam"); seen(); box(0).value = "wrong"; go("Sign in"); await until(() => $("status").textContent.includes("not correct"));
      box(0).value = "secret1"; go("Sign in"); await until(() => document.title.startsWith("Home"));
      go("My progress"); seen(); ok(document.body.textContent.includes("question 5 of 10"), "place in progress"); go("Back");
      go("Law"); ok(quizButton(1).textContent.includes("Continue at question 5"), "place in menu"); quizButton(1).click(); seen();
      ok(document.querySelector("legend").textContent.startsWith("Question 5 of 10"), "resume");
      while (find("Submit answer")) { answer(true); nextQ(); } ok(document.body.textContent.includes("9 out of 10"), "resumed score"); go("Back");
      ok(quizButton(1).textContent.includes("Best score 90"), "best"); go("Back");
      for (const s of CONTENT.subjects) { go(s.name); seen();
        for (let n = 1; n <= 5; n++) { quizButton(n).click(); seen(); doQuiz(); seen(); go("Back"); }
        go("Textbook"); seen(); go("Chapter 1: " + s.chapters[0][0]); seen(); while (find("Next chapter")) { go("Next chapter"); seen(); } go("Take this chapter's quiz"); doQuiz(); go("Back"); seen(); go("Back"); ok(find("Continue at chapter 5"), "bookmark"); go("Back");
        go("Challenge quiz"); doQuiz(); go("Back");
        go("Study sheets"); seen(); while (find("Next")) { go("Next"); seen(); } go("Back");
        for (const [n, p] of s.passages.entries()) { go("Passage " + (n + 1) + ": " + p.title); seen(); go("Answer the questions"); seen(); ok(document.querySelector("details").textContent.includes(p.text.slice(0, 50)), "passage"); document.querySelector("summary").click(); await tick(20); looks(); doQuiz(); go("Back"); }
        go("Back"); }
      go("My progress"); seen(); ok(document.querySelectorAll("li").length === 80, "progress lines"); go("Back");
      go("Settings"); seen(); for (const z of ["large", "xlarge"]) { document.querySelector("input[name=size][value=" + z + "]").click(); seen0(); }
      function seen0() { looks(); ok(document.documentElement.scrollWidth <= innerWidth + 1, "wide"); }
      for (const t of ["dark", "light", "", "yellow"]) { document.querySelector("input[name=theme][value='" + t + "']").click(); looks(); } go("Back"); seen();
      go("Sign out"); seen(); ok(document.body.className === "yellow", "looks kept"); go("Continue as guest"); go("My progress"); ok(document.body.textContent.includes("guest"), "guest");
      return "OK: " + pages + " pages, " + quizzes + " quizzes";`);
  } catch (e) { out = "FAIL " + e.message; }
  console.log(out, errors.filter(e => !/frame-ancestors/.test(e)));
  app.exit(out.startsWith("OK") ? 0 : 1);
});
