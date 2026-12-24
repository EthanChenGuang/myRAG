"""Quick 261223-fzh: the owner's two offline pages ("写问题" and "确认证据"), each one self-contained HTML file.

Built the way `rag_eval.golden_review.queue_page` builds its page: the data is inline (one JSON block that no browser
executes), one meta Content-Security-Policy allows the page's own script and style by their SHA-256 and nothing else, so
the page makes no network request. A private artifact runs in a frame that blocks downloads, so the export text and its
copy button always stand beside the download. Every text is set with `textContent`. Progress is kept in local storage under the
page hash; a page that cannot store says so, and an exported file can be loaded again to go on. The export functions are
pure and stand between the markers `export:begin` and `export:end`, so a test runs them without a browser. The confirm
page carries no score, rank, leg name, half or question kind.
"""
import base64
import hashlib
import html
import json

STYLE = """
:root{color-scheme:light dark;--bg:#ffffff;--fg:#1a1a1a;--muted:#555555;--line:#c8c8c8;--card:#f4f4f4;--accent:#0b57d0;--on-accent:#ffffff;--mark:#ffe08a;--mark-fg:#1a1a1a;--warn:#a1260d}
@media (prefers-color-scheme:dark){:root{--bg:#121212;--fg:#ececec;--muted:#b4b4b4;--line:#3c3c3c;--card:#1e1e1e;--accent:#8ab4f8;--on-accent:#0b0b0b;--mark:#6b5300;--mark-fg:#ffffff;--warn:#ffb4a2}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--fg);font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif;font-size:1rem;line-height:1.6}
main{max-width:52rem;margin:0 auto;padding:1rem}
h1{font-size:1.25rem;margin:0 0 .25rem}
h2{font-size:1.15rem;margin:1.5rem 0 .5rem}
h3{font-size:1rem;margin:0 0 .25rem}
p,li,div,summary{overflow-wrap:anywhere}
.muted{color:var(--muted)}
.warn{color:var(--warn)}
.card{border:1px solid var(--line);border-radius:.5rem;padding:.75rem;margin:0 0 1rem;scroll-margin-top:12rem}
.head{display:flex;gap:.75rem;justify-content:space-between;align-items:baseline}
.need{white-space:nowrap;font-variant-numeric:tabular-nums}
.heads{background:var(--card);border-radius:.5rem;padding:.5rem .75rem .5rem 1.75rem;margin:.25rem 0 .75rem;max-height:16rem;overflow:auto}
.text{background:var(--card);border:1px solid var(--line);border-radius:.5rem;padding:.5rem .75rem;margin:.25rem 0 1rem;white-space:pre-wrap}
.field{margin:.5rem 0}
label{display:block;font-size:.9rem;color:var(--muted)}
textarea,input[type=search]{width:100%;font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--muted);border-radius:.5rem;padding:.5rem}
textarea{min-height:3.25rem;resize:vertical}
.controls{display:flex;flex-wrap:wrap;gap:.5rem;margin:.5rem 0}
button,.file{font:inherit;min-height:44px;padding:.5rem .9rem;border-radius:.5rem;border:2px solid var(--accent);background:var(--bg);color:var(--fg);cursor:pointer;touch-action:manipulation}
button[aria-pressed="true"]{background:var(--accent);color:var(--on-accent)}
button:disabled{opacity:.5;cursor:not-allowed}
.s{display:inline;font:inherit;min-height:0;padding:.1rem 0;border:0;border-radius:.2rem;background:none;color:inherit;text-align:left;white-space:pre-wrap;border-bottom:1px dotted var(--muted)}
.s[aria-pressed="true"]{background:var(--mark);color:var(--mark-fg)}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.bar{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--line);padding:.5rem 0;z-index:1}
.bar p{margin:.25rem 0}
.q{font-size:1.2rem;font-weight:600}
mark{background:var(--mark);color:var(--mark-fg)}
.dock{position:sticky;bottom:0;background:var(--bg);border-top:1px solid var(--line);padding:.75rem 0}
.dock button{flex:1;min-height:56px;font-weight:600}
.hide{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.hide:focus-within+.file{outline:3px solid var(--accent)}
[hidden]{display:none!important}
""".strip()

COMMON = """
const data = JSON.parse(document.getElementById("data").textContent);
const storeKey = STORE_PREFIX + data.sha256;
const byId = function (id) { return document.getElementById(id); };
function make(tag, attrs, text) {
  const node = document.createElement(tag);
  Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
  if (text !== undefined) node.textContent = text;
  return node;
}
function readStore() {
  try { return JSON.parse(localStorage.getItem(storeKey) || "null"); } catch (e) { return null; }
}
function persist() {
  try { localStorage.setItem(storeKey, JSON.stringify(state)); byId("nostore").hidden = true; }
  catch (e) { byId("nostore").hidden = false; }
}
function download(text) {
  const link = make("a", { download: FILE_PREFIX + data.sha256.slice(0, 8) + ".json" });
  link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
}
function showExport(copy) {
  const text = exported();
  if (!copy) download(text);
  byId("export-text").value = text;
  byId("export-box").hidden = false;
  const say = function (note) { byId("export-note").textContent = note; };
  const byHand = function () { byId("export-text").focus(); byId("export-text").select(); say("没有自动复制。下面的文字已选中，请手动复制。"); };
  if (!copy) say("如果没有出现下载的文件，请点“复制导出内容”。");
  else if (!navigator.clipboard) byHand();
  else navigator.clipboard.writeText(text).then(function () { say("已复制。请粘贴到私下发给调度员的消息或文件里。"); }, byHand);
}
byId("export").addEventListener("click", function () { showExport(false); });
byId("copy").addEventListener("click", function () { showExport(true); });
byId("load").addEventListener("change", function (event) {
  const file = event.target.files[0];
  if (!file) return;
  file.text().then(function (text) {
    let found = null;
    try { found = JSON.parse(text); } catch (e) { found = null; }
    const ok = !!found && found[SHA_FIELD] === data.sha256;
    byId("load-note").textContent = ok ? "已载入。" : "这个文件不属于本页面，没有载入。";
    if (ok) { restore(found); persist(); draw(); }
    event.target.value = "";
  });
});
""".strip()

WRITE_SCRIPT = """
/* export:begin */
function exportQuestions(sha, cards, answers) {
  const questions = [];
  cards.forEach(function (card) {
    (answers[card.id] || []).forEach(function (entry, slot) {
      const text = entry && typeof entry.text === "string" ? entry.text.trim() : "";
      if (text) questions.push({ card: card.id, slot: slot + 1, question: text, written_at: entry.at || null });
    });
  });
  return JSON.stringify({ schema_version: 1, topics_sha256: sha, questions: questions }, null, 2);
}
/* export:end */
(function () {
const STORE_PREFIX = "fzh-write:", FILE_PREFIX = "questions-", SHA_FIELD = "topics_sha256";
let state = {};
COMMON_PART
state = readStore() || {};
function exported() { return exportQuestions(data.sha256, data.cards, state); }
function restore(found) {
  state = {};
  (found.questions || []).forEach(function (one) {
    const list = state[one.card] = state[one.card] || [];
    list[one.slot - 1] = { text: String(one.question), at: one.written_at };
  });
}
function written(card) {
  return (state[card.id] || []).filter(function (one) { return one && one.text && one.text.trim(); }).length;
}
function note(text) {
  const t = text.trim();
  if (!t) return "";
  if (!/[\\u3400-\\u9fff]/.test(t)) return "请用中文写。";
  if (/@|1[3-9]\\d{9}|\\d{15,}/.test(t)) return "请不要写邮箱、电话或账号。";
  if (t.length < 6) return "太短了，请写得具体一点。";
  let same = 0;
  data.cards.forEach(function (card) { (state[card.id] || []).forEach(function (one) { if (one && one.text && one.text.trim() === t) same += 1; }); });
  return same > 1 ? "这个问题已经写过了。" : "";
}
function counts() {
  let left = 0, all = 0;
  data.blocks.forEach(function (block) {
    const cards = data.cards.filter(function (card) { return card.block === block.id; });
    const need = cards.reduce(function (sum, card) { return sum + card.quota; }, 0);
    const have = cards.reduce(function (sum, card) { return sum + written(card); }, 0);
    all += have;
    left += Math.max(0, need - have);
    byId("need-" + block.id).textContent = need > have ? "本组还需 " + (need - have) + " 个" : "本组已写够";
    cards.forEach(function (card) {
      const rest = card.quota - written(card);
      byId("need-" + card.id).textContent = rest > 0 ? "还需 " + rest + " 个" : "已写够";
    });
  });
  byId("status").textContent = "已写 " + all + " 个，还需 " + left + " 个。";
}
function field(card, slot) {
  const id = card.id + "-" + slot, entry = (state[card.id] || [])[slot - 1];
  const box = make("div", { "class": "field" });
  box.appendChild(make("label", { "for": id }, "问题 " + slot));
  const area = make("textarea", { id: id, name: id, rows: "2", autocomplete: "off", "aria-describedby": id + "-note" });
  area.value = entry && entry.text ? entry.text : "";
  const hint = make("div", { id: id + "-note", "class": "warn", "aria-live": "polite" }, note(area.value));
  area.addEventListener("input", function () {
    const list = state[card.id] = state[card.id] || [];
    list[slot - 1] = { text: area.value, at: new Date().toISOString() };
    persist();
    counts();
  });
  area.addEventListener("blur", function () { hint.textContent = note(area.value); });
  box.appendChild(area);
  box.appendChild(hint);
  return box;
}
function draw() {
  const root = byId("cards");
  root.textContent = "";
  data.blocks.forEach(function (block) {
    const cards = data.cards.filter(function (card) { return card.block === block.id; });
    if (!cards.length) return;
    const head = make("div", { "class": "head" });
    head.appendChild(make("h2", {}, block.title));
    head.appendChild(make("span", { "class": "need", id: "need-" + block.id }));
    root.appendChild(head);
    root.appendChild(make("p", { "class": "muted" }, block.hint));
    cards.forEach(function (card) {
      const section = make("section", { "class": "card", "aria-labelledby": "t-" + card.id });
      const top = make("div", { "class": "head" });
      top.appendChild(make("h3", { id: "t-" + card.id }, card.title));
      top.appendChild(make("span", { "class": "need", id: "need-" + card.id }));
      section.appendChild(top);
      card.docs.forEach(function (doc) {
        section.appendChild(make("p", { "class": "muted" }, doc.title));
        if (!doc.headings.length) return;
        const list = make("ul", { "class": "heads", lang: doc.lang, tabindex: "0", "aria-label": "章节标题" });
        doc.headings.forEach(function (one) { list.appendChild(make("li", {}, one)); });
        section.appendChild(list);
      });
      const fields = make("div");
      const total = Math.max(card.quota, (state[card.id] || []).length);
      for (let slot = 1; slot <= total; slot += 1) fields.appendChild(field(card, slot));
      section.appendChild(fields);
      const more = make("button", { type: "button" }, "再加一个问题");
      more.addEventListener("click", function () {
        fields.appendChild(field(card, fields.children.length + 1));
        fields.lastChild.querySelector("textarea").focus();
      });
      section.appendChild(more);
      root.appendChild(section);
    });
  });
  const sources = byId("sources");
  sources.textContent = "";
  data.sources.forEach(function (group) {
    const box = make("details");
    box.appendChild(make("summary", {}, group.name + "（" + group.items.length + "）"));
    const list = make("ul");
    group.items.forEach(function (one) { list.appendChild(make("li", {}, one)); });
    box.appendChild(list);
    sources.appendChild(box);
  });
  counts();
}
draw();
persist();
})();
""".strip()

CONFIRM_SCRIPT = """
/* export:begin */
function exportDecisions(sha, order, state) {
  const decisions = [];
  order.forEach(function (key) {
    const entry = state[key];
    if (!entry || ["evidence", "no_answer", "skip"].indexOf(entry.choice) < 0) return;
    const out = { key: key, choice: entry.choice, decided_at: entry.at || null };
    if (entry.choice === "evidence") {
      out.evidence = entry.marks.map(function (one) { return { pid: one.pid, segment: one.segment }; });
      out.answer = entry.answer.trim();
    }
    decisions.push(out);
  });
  return JSON.stringify({ schema_version: 1, pool_sha256: sha, decisions: decisions }, null, 2);
}
/* export:end */
(function () {
const STORE_PREFIX = "fzh-confirm:", FILE_PREFIX = "decisions-", SHA_FIELD = "pool_sha256";
const MAX_MARKS = 3;
let state = { current: 0, items: {} };
COMMON_PART
state = readStore() || state;
const order = data.items.map(function (item) { return item.key; });
let found = [];
function exported() { return exportDecisions(data.sha256, order, state.items); }
function restore(file) {
  state = { current: 0, items: {} };
  (file.decisions || []).forEach(function (one) {
    state.items[one.key] = { choice: one.choice, at: one.decided_at, marks: one.evidence || [], answer: one.answer || "", typed: true };
  });
}
function item() { return data.items[state.current]; }
function entry() {
  const key = item().key;
  return state.items[key] = state.items[key] || { choice: null, marks: [], answer: "", typed: false, at: null };
}
function markIndex(pid, segment) {
  return entry().marks.findIndex(function (one) { return one.pid === pid && one.segment === segment; });
}
function fill() {
  const now = entry();
  if (now.typed) return;
  const chinese = now.marks.length > 0 && now.marks.every(function (one) { return data.passages[one.pid].l === "zh"; });
  now.answer = chinese ? now.marks.map(function (one) { return data.passages[one.pid].s[one.segment][0].trim(); }).join("") : "";
}
function toggle(pid, segment) {
  const now = entry(), at = markIndex(pid, segment);
  if (at >= 0) now.marks.splice(at, 1);
  else if (now.marks.length >= MAX_MARKS) { byId("note").textContent = "最多点三句。先点一下已变色的句子取消它。"; return; }
  else now.marks.push({ pid: pid, segment: segment });
  now.choice = null;
  fill();
  byId("note").textContent = "";
  persist();
  refresh();
}
function passage(pid) {
  const one = data.passages[pid], box = make("article");
  box.appendChild(make("p", { "class": "muted" }, one.d + (one.h ? " / " + one.h : "")));
  const text = make("div", { "class": "text", lang: one.l });
  one.s.forEach(function (part, index) {
    if (!part[1]) { text.appendChild(document.createTextNode(part[0])); return; }
    const button = make("button", { type: "button", "class": "s", "data-pid": pid, "data-segment": String(index), "aria-pressed": "false" }, part[0]);
    button.addEventListener("click", function () { toggle(pid, index); });
    text.appendChild(button);
  });
  box.appendChild(text);
  return box;
}
function refresh() {
  const now = entry();
  document.querySelectorAll(".s").forEach(function (node) {
    node.setAttribute("aria-pressed", markIndex(node.dataset.pid, Number(node.dataset.segment)) >= 0 ? "true" : "false");
  });
  if (byId("answer").value !== now.answer) byId("answer").value = now.answer;
  document.querySelectorAll("[data-choice]").forEach(function (node) {
    node.setAttribute("aria-pressed", node.dataset.choice === now.choice ? "true" : "false");
  });
  const done = order.filter(function (key) { return state.items[key] && state.items[key].choice; }).length;
  byId("marks").textContent = "已点 " + now.marks.length + " 句（最多 " + MAX_MARKS + " 句）";
  byId("status").textContent = "第 " + (state.current + 1) + " 题，共 " + data.items.length + " 题。已完成 " + done + " 题。";
}
function draw() {
  byId("question").textContent = item().q;
  byId("search").value = "";
  byId("results").textContent = "";
  byId("found").textContent = "";
  byId("note").textContent = "";
  const root = byId("candidates");
  root.textContent = "";
  item().c.forEach(function (pid) { root.appendChild(passage(pid)); });
  if (!item().c.length) root.appendChild(make("p", { "class": "muted" }, "系统没有找到候选段落。请用上面的搜索框找。"));
  refresh();
}
function move(step) {
  state.current = Math.min(Math.max(state.current + step, 0), data.items.length - 1);
  persist();
  draw();
  byId("question").focus();
  window.scrollTo(0, 0);
}
function choose(choice) {
  const now = entry();
  if (choice === "evidence") {
    if (!now.marks.length) { byId("note").textContent = "请先点一下能回答问题的那句话。"; return; }
    if (!/[\\u3400-\\u9fff]/.test(now.answer)) { byId("note").textContent = "请在答案栏用中文写一句简短的答案。"; byId("answer").focus(); return; }
  } else { now.marks = []; now.answer = ""; now.typed = false; }
  now.choice = choice;
  now.at = new Date().toISOString();
  persist();
  if (state.current < data.items.length - 1) move(1); else refresh();
}
let folded = null;
function search() {
  const words = byId("search").value.toLowerCase().split(/\\s+/).filter(Boolean);
  if (!folded) folded = Object.keys(data.passages).map(function (pid) {
    const one = data.passages[pid];
    return [pid, (one.d + " " + one.h + " " + one.s.map(function (part) { return part[0]; }).join("")).toLowerCase()];
  });
  found = words.length ? folded.filter(function (row) { return words.every(function (word) { return row[1].indexOf(word) >= 0; }); }) : [];
  byId("results").textContent = "";
  more();
}
function more() {
  const root = byId("results"), from = root.children.length;
  found.slice(from, from + 10).forEach(function (row) { root.appendChild(passage(row[0])); });
  byId("found").textContent = byId("search").value.trim() ? "找到 " + found.length + " 段，显示 " + root.children.length + " 段。" : "";
  byId("more").hidden = root.children.length >= found.length;
  refresh();
}
byId("search-form").addEventListener("submit", function (event) { event.preventDefault(); search(); });
byId("more").addEventListener("click", more);
byId("previous").addEventListener("click", function () { move(-1); });
byId("next").addEventListener("click", function () { move(1); });
byId("answer").addEventListener("input", function () {
  const now = entry();
  now.answer = byId("answer").value;
  now.typed = now.answer.trim() !== "";
  now.choice = null;
  persist();
  refresh();
});
document.querySelectorAll("[data-choice]").forEach(function (node) {
  node.addEventListener("click", function () { choose(node.dataset.choice); });
});
state.current = Math.min(Math.max(Number(state.current) || 0, 0), data.items.length - 1);
draw();
persist();
})();
""".strip()

NOSTORE = '<p id="nostore" class="warn" role="alert" hidden>浏览器没有保存进度。请不要关闭本页；离开前先点“导出”，下次用“载入进度”接着做。</p>'
TOOLS = (
    '<div class="controls"><button type="button" id="export">导出</button><button type="button" id="copy">复制导出内容</button>'
    '<span><input class="hide" type="file" id="load" accept=".json,application/json"><label class="file" for="load">载入进度</label></span></div>'
    '<p id="load-note" role="status"></p>'
    '<p id="export-note" role="status"></p><div id="export-box" hidden><label for="export-text">导出内容</label>'
    '<textarea id="export-text" readonly rows="4"></textarea></div>')
WRITE_BODY = (
    '<div class="bar"><h1>写问题</h1><p id="status" role="status"></p>' + NOSTORE + '</div>'
    '<p>看着文件名和章节标题，想一想普通用户会问什么，用您自己的话写中文问题。一个问题只问一件事，能用一两句话回答。'
    '不要照抄标题里的字眼，不要写人名、电话、邮箱、账号。某张卡片想不出来，可以在同一组的别的卡片多写一个。</p>'
    '<div id="cards"></div>'
    '<h2 id="source-list">库里有哪些机构和文件</h2><p class="muted">写“库里没有的问题”时对照这份清单。</p><div id="sources"></div>'
    '<h2>导出</h2><p>写完后点“导出”，把下载的文件私下发给调度员；没有出现文件时，点“复制导出内容”再粘贴发送。没写完也可以先导出存一份。</p>' + TOOLS)
CONFIRM_BODY = (
    '<div class="bar"><p id="status" role="status"></p>' + NOSTORE +
    '<h1 id="question" class="q" tabindex="-1"></h1>'
    '<div class="controls"><button type="button" id="previous">上一题</button><button type="button" id="next">下一题</button></div></div>'
    '<form id="search-form" role="search"><label for="search">在全部中文和英文段落里搜索（多个词用空格分开）</label>'
    '<input type="search" id="search" name="search" autocomplete="off"><div class="controls"><button type="submit">搜索</button></div></form>'
    '<p id="found" role="status"></p><div id="results"></div><button type="button" id="more" hidden>再显示 10 段</button>'
    '<h2>候选段落</h2><p class="muted">顺序是随机的。点一下能回答问题的那句话，它会变色；再点一下取消。</p><div id="candidates"></div>'
    '<h2>您的答案</h2><p id="marks" class="muted"></p>'
    '<label for="answer">中文答案（中文段落会自动填入，可以改短；英文段落请自己写一句）</label><textarea id="answer" name="answer" rows="3" autocomplete="off"></textarea>'
    '<p id="note" class="warn" role="alert"></p>'
    '<div class="controls" role="group" aria-label="决定"><button type="button" data-choice="evidence" aria-pressed="false">确认这个答案</button>'
    '<button type="button" data-choice="no_answer" aria-pressed="false">库里没有答案</button>'
    '<button type="button" data-choice="skip" aria-pressed="false">跳过</button></div>'
    '<h2>导出</h2><p>全部做完后点“导出”，把下载的文件私下发给调度员；没有出现文件时，点“复制导出内容”再粘贴发送。</p>' + TOOLS)


def _csp_hash(text):
    return "'sha256-" + base64.b64encode(hashlib.sha256(text.encode('utf-8')).digest()).decode('ascii') + "'"


def content_security_policy(script):
    return (f"default-src 'none'; script-src {_csp_hash(script)}; style-src {_csp_hash(STYLE)}; img-src 'none'; "
            "connect-src 'none'; font-src 'none'; media-src 'none'; frame-src 'none'; worker-src 'none'; "
            "manifest-src 'none'; form-action 'none'; base-uri 'none'")


def _inline_json(data):
    text = json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    return text.replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')


def _page(title, about, body, script, data):
    script = script.replace('COMMON_PART', COMMON)
    return ('<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8">'
            f'<meta http-equiv="Content-Security-Policy" content="{html.escape(content_security_policy(script), quote=True)}">'
            '<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer">'
            f'<title>{title}</title><meta name="claude:search" content="{about}"><style>{STYLE}</style></head><body><main>{body}</main>'
            f'<script type="application/json" id="data">{_inline_json(data)}</script><script>{script}</script></body></html>\n')


def write_page(data):
    """data: {sha256, blocks: [{id, title, hint}], cards: [{id, block, title, quota, docs}], sources: [{name, items}]}"""
    return _page('写问题', '一个中文填写页。按文件名和章节标题分成卡片，每张卡片写几个问题，页面显示还需几个，最后导出或复制结果。', WRITE_BODY, WRITE_SCRIPT, data)


def confirm_page(data):
    """data: {sha256, items: [{key, q, c: [pid]}], passages: {pid: {d, h, l, s: [[text, tappable 0 or 1]]}}}"""
    return _page('确认证据', '一个中文确认页。每屏一个问题，在段落里点一下能回答的句子，写简短答案，最后导出或复制结果。', CONFIRM_BODY, CONFIRM_SCRIPT, data)
