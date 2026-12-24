"""Quick 261223-fzh, Amendment 2 (A2-5): the owner's one-tap page. Same frame as `human_golden_pages`: data inline, one
Content-Security-Policy with the hashes of the page's own script and style, no network request, texts set with
`textContent`, progress in local storage. The export is copied, never downloaded, and holds keys, choices and times only.
"""
import human_golden_pages as pages

SCRIPT = """
/* export:begin */
function exportDecisions(sha, order, state) {
  const decisions = [];
  order.forEach(function (key) {
    const entry = state[key];
    if (entry && (entry.choice === "pass" || entry.choice === "fail")) decisions.push({ key: key, choice: entry.choice, decided_at: entry.at || null });
  });
  return JSON.stringify({ schema_version: 1, queue_sha256: sha, decisions: decisions });
}
/* export:end */
(function () {
const byId = function (id) { return document.getElementById(id); };
const data = JSON.parse(byId("data").textContent);
const order = data.items.map(function (item) { return item.key; });
const storeKey = "fzh-review:" + data.sha256;
let state = { current: 0, items: {} };
try { state = JSON.parse(localStorage.getItem(storeKey) || "null") || state; } catch (e) {}
function persist() {
  try { localStorage.setItem(storeKey, JSON.stringify(state)); byId("nostore").hidden = true; }
  catch (e) { byId("nostore").hidden = false; }
}
function count(choice) { return order.filter(function (key) { return state.items[key] && state.items[key].choice === choice; }).length; }
function draw() {
  const total = order.length, pass = count("pass"), fail = count("fail"), end = state.current >= total;
  byId("status").textContent = end ? "已到最后。" : "第 " + (state.current + 1) + " 题，共 " + total + " 题。已完成 " + (pass + fail) + " 题。";
  byId("item").hidden = end;
  byId("end").hidden = !end;
  byId("counts").textContent = "通过 " + pass + " 题，不通过 " + fail + " 题，还没做 " + (total - pass - fail) + " 题。";
  byId("undone").hidden = pass + fail === total;
  byId("previous").disabled = state.current === 0;
  byId("next").disabled = end;
  if (end) return;
  const item = data.items[state.current], entry = state.items[item.key];
  byId("question").textContent = item.q;
  byId("answer").textContent = item.a;
  byId("found").hidden = !item.p;
  byId("none").hidden = !!item.p;
  if (item.p) {
    byId("source").textContent = item.p.d;
    const text = byId("passage");
    text.textContent = "";
    item.p.s.forEach(function (part) {
      const node = part[1] ? document.createElement("mark") : document.createTextNode("");
      node.textContent = part[0];
      text.appendChild(node);
    });
  }
  document.querySelectorAll("[data-choice]").forEach(function (node) {
    node.setAttribute("aria-pressed", entry && entry.choice === node.dataset.choice ? "true" : "false");
  });
}
function go(to) {
  state.current = Math.min(Math.max(to, 0), order.length);
  persist();
  draw();
  window.scrollTo(0, 0);
  byId(state.current >= order.length ? "end-title" : "question").focus({ preventScroll: true });
}
document.querySelectorAll("[data-choice]").forEach(function (node) {
  node.addEventListener("click", function () {
    state.items[order[state.current]] = { choice: node.dataset.choice, at: new Date().toISOString() };
    go(state.current + 1);
  });
});
byId("previous").addEventListener("click", function () { go(state.current - 1); });
byId("next").addEventListener("click", function () { go(state.current + 1); });
byId("finish").addEventListener("click", function () { go(order.length); });
byId("undone").addEventListener("click", function () {
  go(order.findIndex(function (key) { return !state.items[key]; }));
});
byId("copy").addEventListener("click", function () {
  const box = byId("export-text"), note = byId("export-note");
  const byHand = function () { box.focus(); box.select(); note.textContent = "没有自动复制。下面的文字已选中，请手动复制。"; };
  box.value = exportDecisions(data.sha256, order, state.items);
  byId("export-box").hidden = false;
  if (!navigator.clipboard) byHand();
  else navigator.clipboard.writeText(box.value).then(function () { note.textContent = "已复制。请粘贴给调度员。"; }, byHand);
});
state.current = Math.min(Math.max(Number(state.current) || 0, 0), order.length);
draw();
persist();
})();
""".strip()

BODY = (
    '<div class="bar"><p id="status" role="status"></p>'
    '<p id="nostore" class="warn" role="alert" hidden>浏览器没有保存进度。请不要关闭本页，做完后直接点“复制导出内容”。</p>'
    '<div class="controls"><button type="button" id="previous">上一题</button><button type="button" id="next">下一题</button>'
    '<button type="button" id="finish">去导出</button></div></div>'
    '<section id="item"><h1 id="question" class="q" tabindex="-1"></h1>'
    '<h2>官方答复</h2><div id="answer" class="text"></div>'
    '<div id="found"><h2>库里的原文</h2><p id="source" class="muted"></p><div id="passage" class="text"></div>'
    '<p>标黄的句子确实在说官方答复里的那件事，就点“通过”。对不上、看不懂或拿不准，点“不通过”。</p></div>'
    '<div id="none"><h2>库里没有答案</h2><p>系统判断库里没有这个问题的答案。问题像一个正常的金融问题，就点“通过”；看不懂在问什么，点“不通过”。</p></div>'
    '<div class="controls dock" role="group" aria-label="决定"><button type="button" data-choice="pass" aria-pressed="false">通过</button>'
    '<button type="button" data-choice="fail" aria-pressed="false">不通过</button></div></section>'
    '<section id="end" hidden><h1 id="end-title" tabindex="-1">导出</h1><p id="counts"></p>'
    '<div class="controls"><button type="button" id="undone">去做还没做的题</button><button type="button" id="copy">复制导出内容</button></div>'
    '<p id="export-note" role="status"></p><div id="export-box" hidden><label for="export-text">导出内容</label>'
    '<textarea id="export-text" readonly rows="6"></textarea></div></section>')


def review_page(data):
    """data: {sha256, items: [{key, q, a, p: null or {d, s: [[text, marked 0 or 1]]}}]}"""
    return pages._page('核对题目', '一个中文核对页。每屏一题，看公开问题、官方答复和原文，点通过或不通过，最后复制结果。', BODY, SCRIPT, data)
