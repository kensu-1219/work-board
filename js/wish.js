/* wish.js — 許願給 Claude：在看板裡寫需求 → 開 GitHub issue（帶 claude 標籤）→ 自動流程修改、測試、審查、上線。
 *
 * 每台裝置設定一次 GitHub 鑰匙，只存在這個瀏覽器的 localStorage，不進試算表、只送到 api.github.com。
 * 建議用 fine-grained token（只選這個 repo、只給 Issues 權限）；classic token 的 public_repo 權限比較大。
 * 沒有鑰匙時改開 GitHub 預填好的頁面，按一次送出就好。
 * 鑰匙和同網域的旅遊地圖（trip-map）共用同一個儲存位置：在其中一個連結過，另一個就不用再連。
 * 和看板畫面程式（app.js）分開：這個檔案自己在側欄加「Wish」按鈕、自己畫視窗。
 */
(() => {
  "use strict";
  const REPO = "kensu-1219/work-board";
  const API = "https://api.github.com";
  const KEY = "tripmap.gh";
  const LABEL = "claude";
  const TOKEN_URL = "https://github.com/settings/personal-access-tokens/new";
  const CLASSIC_URL = "https://github.com/settings/tokens/new?scopes=public_repo&description=" + encodeURIComponent("看板 許願");
  const KINDS = [["feat", "Feature", "想要新功能"], ["bug", "Bug", "有東西壞了"], ["look", "Looks off", "看起來怪怪的"]];
  const STATUS = [["✅", "done", "已上線"], ["⚠️", "check", "要看一下"], ["❌", "fail", "沒完成"], ["🤔", "nochange", "沒有修改"], ["⏸️", "paused", "本月額度用完"], ["🤖", "working", "處理中"]];

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } };
  const store = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch (e) {} };

  async function gh(path, opts) {
    const o = opts || {}, a = load();
    const headers = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
    if (o.body) headers["Content-Type"] = "application/json";
    if (a && a.token && o.auth !== false) headers.Authorization = "Bearer " + a.token;
    let r;
    try { r = await fetch(API + path, { method: o.method || "GET", headers, body: o.body ? JSON.stringify(o.body) : undefined }); }
    catch (e) { const er = new Error("連不到 GitHub，請檢查網路"); er.status = 0; throw er; }
    if (r.status === 204) return null;
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) { const e = new Error((j && j.message) || ("HTTP " + r.status)); e.status = r.status; throw e; }
    return j;
  }
  async function allowList() {
    const j = await gh("/repos/" + REPO + "/contents/.github/claude-bot.json", { auth: false });
    const bin = atob(String(j.content || "").replace(/\s/g, ""));
    const txt = new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
    return JSON.parse(txt).allow || [];
  }
  async function verify(token) {
    const t = String(token || "").trim();
    if (!/^(ghp_|github_pat_|gho_)[A-Za-z0-9_]{20,}$/.test(t)) throw new Error("格式不對：應該是 github_pat_ 或 ghp_ 開頭的一長串");
    let r;
    try { r = await fetch(API + "/user", { headers: { Authorization: "Bearer " + t, Accept: "application/vnd.github+json" } }); }
    catch (e) { throw new Error("連不到 GitHub，請檢查網路"); }
    if (r.status === 401) throw new Error("GitHub 不認得這把鑰匙（可能複製不完整或已過期）");
    if (!r.ok) throw new Error("連不到 GitHub（" + r.status + "）");
    const u = await r.json();
    const allow = await allowList().catch(() => null);
    return { token: t, login: u.login, allowed: !allow || allow.map(x => String(x).toLowerCase()).includes(String(u.login).toLowerCase()) };
  }
  const issueBody = (what, info) => "### 想改什麼？\n\n" + what.trim() + "\n\n### 補充（選填）\n\n_No response_\n\n<sub>從看板送出 · " + info + "</sub>";
  const create = (title, what, info) => gh("/repos/" + REPO + "/issues", { method: "POST", body: { title: "[需求] " + title.trim(), body: issueBody(what, info), labels: [LABEL] } });
  const newIssueUrl = (title, what) => "https://github.com/" + REPO + "/issues/new?" + new URLSearchParams({ template: "claude-request.yml", title: "[需求] " + title.trim(), what: what.trim() }).toString();
  async function list(n) {
    const issues = await gh("/repos/" + REPO + "/issues?labels=" + LABEL + "&state=all&sort=created&direction=desc&per_page=" + (n || 8));
    const out = []; let limited = false;
    for (const it of issues.filter(x => !x.pull_request)) {
      let st = { key: "queued", label: "排隊中", text: "" };
      const recent = Date.now() - Date.parse(it.updated_at || it.created_at) < 3 * 864e5;
      if (it.state === "closed" && !recent) st = it.state_reason === "completed" ? { key: "done", label: "已上線", text: "" } : { key: "closed", label: "已關閉", text: "" };
      else if (it.comments && !limited && (it.state === "open" || recent)) {
        try {
          const cs = await gh("/repos/" + REPO + "/issues/" + it.number + "/comments?per_page=30");
          for (let i = cs.length - 1; i >= 0; i--) {
            if (!cs[i].user || cs[i].user.type !== "Bot") continue; // 只信自動流程的留言
            const b = String(cs[i].body || ""), hit = STATUS.find(s => b.startsWith(s[0]));
            if (hit) { st = { key: hit[1], label: hit[2], text: b.slice(hit[0].length).trim().split("\n")[0].slice(0, 120) }; break; }
          }
        } catch (e) { if (e.status === 403 || e.status === 429) limited = true; }
      }
      if (limited && st.key === "queued" && it.comments) st = { key: "unknown", label: "狀態未知", text: "" };
      out.push({ number: it.number, title: it.title.replace(/^\[需求\]\s*/, ""), url: it.html_url, created: it.created_at, st });
    }
    return out;
  }
  async function retry(number, text) {
    if (text && text.trim()) await gh("/repos/" + REPO + "/issues/" + number + "/comments", { method: "POST", body: { body: text.trim() } });
    try { await gh("/repos/" + REPO + "/issues/" + number, { method: "PATCH", body: { state: "open" } }); } catch (e) {} // 先重新打開，流程啟動時才是開著的
    try { await gh("/repos/" + REPO + "/issues/" + number + "/labels/" + LABEL, { method: "DELETE" }); } catch (e) { if (e.status !== 404) throw e; }
    await gh("/repos/" + REPO + "/issues/" + number + "/labels", { method: "POST", body: { labels: [LABEL] } });
  }

  /* ---------- 畫面 ---------- */
  const CSS = `#wbWish{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;background:color-mix(in srgb,#000 40%,transparent);padding:12px}
#wbWish .wbox{background:var(--surface,#fff);color:var(--fg,#111);border:1px solid var(--line,#ddd);border-radius:14px;width:100%;max-width:520px;max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);overflow:auto;padding:18px 18px 14px;box-shadow:0 20px 60px rgba(0,0,0,.3);font-size:14px;line-height:1.55}
#wbWish h3{margin:0 0 4px;font-size:18px;display:flex;align-items:center;gap:8px}#wbWish h3 .sp{flex:1}
#wbWish .x{border:0;background:transparent;color:var(--muted,#666);font-size:22px;line-height:1;cursor:pointer;min-width:36px;min-height:36px;border-radius:8px}
#wbWish p.m{margin:0 0 12px;color:var(--muted,#666);font-size:13px}#wbWish .warn{color:#b3261e}
#wbWish label.l{display:block;font-weight:700;font-size:13px;margin:12px 0 4px}
#wbWish input,#wbWish textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:8px 10px;border:1px solid var(--line-2,#bbb);border-radius:9px;background:var(--sunken,#f6f6f6);color:var(--fg,#111)}
#wbWish textarea{resize:vertical;min-height:90px}
#wbWish .kinds{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
#wbWish .kinds button{font:inherit;font-size:13px;min-height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--line-2,#ccc);background:transparent;color:var(--fg-2,#333);cursor:pointer}
#wbWish .kinds button[aria-pressed=true]{background:var(--accent-bg,#eef);border-color:var(--accent,#35c);color:var(--accent,#35c);font-weight:700}
#wbWish .row{display:flex;gap:8px;align-items:center;margin-top:14px;flex-wrap:wrap}#wbWish .row .sp{flex:1}
#wbWish .b{font:inherit;font-weight:700;min-height:40px;padding:0 14px;border-radius:9px;border:1px solid var(--line-2,#ccc);background:var(--surface,#fff);color:var(--fg,#111);cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}
#wbWish .b.pri{background:#1f5c5a;border-color:#1f5c5a;color:#fff}#wbWish .b.dan{color:#b3261e}#wbWish .b:disabled{opacity:.6;cursor:wait}
#wbWish .who{display:flex;gap:8px;align-items:center;font-size:13px;padding:8px 10px;border-radius:9px;background:var(--sunken,#f4f4f4)}
#wbWish .who .sp{flex:1}#wbWish .lk{border:0;background:none;color:var(--accent,#35c);font:inherit;cursor:pointer;padding:4px}
#wbWish .setup{display:block;width:100%;text-align:left;font:inherit;padding:10px 12px;border-radius:10px;border:1px dashed var(--accent,#35c);background:var(--accent-bg,#eef);color:var(--fg,#111);cursor:pointer}
#wbWish .setup small{display:block;color:var(--muted,#666)}
#wbWish ol{margin:0 0 10px;padding-left:20px}#wbWish code{font-size:12.5px}
#wbWish .hd{display:flex;align-items:center;margin:18px 0 6px;font-weight:700;font-size:13px}#wbWish .hd .sp{flex:1}
#wbWish .it{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--line,#eee)}
#wbWish .it a{color:var(--fg,#111);font-weight:600;text-decoration:none}#wbWish .it small{display:block;color:var(--muted,#666);font-size:12px}
#wbWish .st{flex:none;font-size:12px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--sunken,#eee);color:var(--fg-2,#333);white-space:nowrap}
#wbWish .st.done{background:#dff3e6;color:#1e6b3a}#wbWish .st.fail,#wbWish .st.check{background:#fde8e6;color:#9b2c22}#wbWish .st.working,#wbWish .st.queued{background:#fff3d6;color:#7a5200}
#wbWish .msg{min-height:1em;font-size:13px;margin-top:6px}`;
  let el = null, kind = "feat", draft = { title: "", what: "" }, cache = null, poll = null;
  const $ = s => el && el.querySelector(s);

  function shell(html) {
    if (!el) {
      const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
      el = document.createElement("div"); el.id = "wbWish"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Wish");
      el.addEventListener("click", onClick);
      document.addEventListener("keydown", e => { if (e.key === "Escape" && el && !el.hidden) close(); });
      document.body.appendChild(el);
    }
    el.innerHTML = `<div class="wbox">${html}</div>`; el.hidden = false;
  }
  function close() { if (el) el.hidden = true; clearTimeout(poll); }
  function saveDraft() { const t = $("#wsTitle"), w = $("#wsWhat"); if (t) draft.title = t.value; if (w) draft.what = w.value; }

  let allowChecked = false;
  async function recheckAllow() {
    const a = load(); if (!a || allowChecked) return; allowChecked = true;
    try { const allow = await allowList(); const ok = allow.map(x => String(x).toLowerCase()).includes(String(a.login).toLowerCase()); if (ok !== (a.allowed !== false)) { a.allowed = ok; store(a); if (el && !el.hidden && $("#wsTitle")) { saveDraft(); main(); } } } catch (e) {}
  }
  function main() {
    recheckAllow();
    const a = load(), demo = !!(window.claude && window.claude.demo);
    shell(`<h3>Wish<span class="sp"></span><button type="button" class="x" data-w="close" aria-label="Close" title="Close">×</button></h3>
      <p class="m">寫下想改的地方，Claude 會自動修改、測試、審查，通過後大約 10 分鐘上線。<br><b>需求會公開在 GitHub 上</b>，不要寫客戶、廠商、機台或其他工作內容，用「某廠商」「某機台」代替。</p>
      ${a ? `<div class="who">以 <b>${esc(a.login)}</b> 送出${a.allowed === false ? ` <b class="warn">（不在這個專案的允許名單，需求不會被處理）</b>` : ""}<span class="sp"></span><button type="button" class="lk" data-w="token">Change</button></div>`
        : `<button type="button" class="setup" data-w="token"><b>Connect GitHub</b>（第一次用，約 2 分鐘）<small>連好之後在這裡寫完按送出就好；沒連也能送，會跳到 GitHub 再按一次送出</small></button>`}
      <div class="kinds" role="group" aria-label="類型">${KINDS.map(([k, l, zh]) => `<button type="button" data-w="kind" data-k="${k}" aria-pressed="${kind === k}" title="${zh}">${l}</button>`).join("")}</div>
      <label class="l" for="wsTitle">一句話說明</label><div class="msg warn" id="wsTitleMsg" style="margin:0"></div><input id="wsTitle" maxlength="80" value="${esc(draft.title)}" placeholder="${kind === "bug" ? "例：按 Done 之後沒反應" : kind === "look" ? "例：深色模式的按鈕看不清楚" : "例：任務可以設定顏色標籤"}">
      <label class="l" for="wsWhat">詳細一點（在哪個畫面、現在怎樣、希望怎樣）</label><textarea id="wsWhat" rows="4" maxlength="3000">${esc(draft.what)}</textarea>
      <div class="row"><span class="sp"></span><button type="button" class="b pri" data-w="send"${a && a.allowed === false ? " disabled" : ""}>${a ? "Send" : "Send on GitHub ↗"}</button></div>
      <div class="hd">最近的許願<span class="sp"></span><button type="button" class="lk" data-w="refresh">Refresh</button></div>
      <div id="wsList"><p class="m">讀取中…</p></div>${demo ? `<p class="m">（示範模式也能許願，需求會照常送到 GitHub。）</p>` : ""}`);
    const t = $("#wsTitle"); if (t) t.focus();
    renderList(false);
  }
  async function renderList(force) {
    const box = $("#wsList"); if (!box) return;
    clearTimeout(poll);
    if (force || !cache || Date.now() - cache.at > 60000) {
      try { cache = { at: Date.now(), items: await list(8) }; }
      catch (e) { if ($("#wsList")) $("#wsList").innerHTML = `<p class="m">${e.status === 403 || e.status === 429 ? "GitHub 查詢次數暫時用完（沒連結鑰匙時每小時 60 次），稍後再按 Refresh。" : "讀不到（" + esc(e.message) + "）"}</p>`; return; }
    }
    if (!$("#wsList")) return;
    const items = cache.items;
    $("#wsList").innerHTML = items.length ? items.map(i => `<div class="it"><span class="st ${esc(i.st.key)}">${esc(i.st.label)}</span><div style="flex:1;min-width:0"><a href="${esc(i.url)}" target="_blank" rel="noopener">#${i.number} ${esc(i.title)}</a>${i.st.text ? `<small>${esc(i.st.text)}</small>` : ""}</div>${["fail", "check", "nochange"].includes(i.st.key) && load() ? `<button type="button" class="lk" data-w="retry" data-n="${i.number}" title="補充說明再試一次">Retry</button>` : ""}</div>`).join("") : `<p class="m">還沒有許願。</p>`;
    // 有鑰匙才自動更新（沒鑰匙時 GitHub 每小時只給 60 次查詢）
    if (load() && items.some(i => ["queued", "working"].includes(i.st.key)) && el && !el.hidden) poll = setTimeout(() => renderList(true), 90000);
  }
  function tokenView() {
    const a = load();
    shell(`<h3>Connect GitHub<span class="sp"></span><button type="button" class="x" data-w="back" aria-label="Back" title="Back">×</button></h3>
      <ol><li>這個瀏覽器先登入 GitHub（帳號要在允許名單裡）。</li>
      <li>按下面「Create token」，開的是 fine-grained token 頁面：
        <b>Token name</b> 隨意；<b>Expiration</b> 選最長；<b>Repository access</b> 選 <b>Only select repositories</b>，勾 <code>${REPO.split("/")[1]}</code>（也用旅遊地圖的話一起勾 <code>trip-map</code>）；<b>Permissions</b> 的 <b>Issues</b> 選 <b>Read and write</b>；最後按綠色 <b>Generate token</b>。</li>
      <li>複製 <code>github_pat_</code> 開頭那一串，回來貼在這裡。</li></ol>
      <a class="b" href="${TOKEN_URL}" target="_blank" rel="noopener">Create token ↗</a>
      <label class="l" for="wsTok">貼上鑰匙</label><input id="wsTok" type="password" autocomplete="off" placeholder="github_pat_…">
      <p class="m" style="margin-top:6px">鑰匙只存在這個瀏覽器，只送到 GitHub，不會放進試算表。照上面設定，它只能讀寫這個 repo 的需求（Issues），碰不到程式碼。<br>
      同一個網址底下的其他頁面（例如旅遊地圖）也讀得到這把鑰匙，而且兩邊共用：在一邊連結或移除，另一邊也一樣。<br>
      fine-grained token 只能用在自己名下的 repo；不是 repo 擁有者的人，改用 <a href="${CLASSIC_URL}" target="_blank" rel="noopener">classic token</a>（勾 public_repo；注意它可以改你名下所有公開 repo）。</p><div class="msg" id="wsTokMsg"></div>
      <div class="row">${a ? `<button type="button" class="b dan" data-w="forget">Remove key</button>` : ""}<span class="sp"></span><button type="button" class="b" data-w="back">Cancel</button><button type="button" class="b pri" data-w="tokOk">Connect</button></div>`);
    const t = $("#wsTok"); if (t) t.focus();
  }
  function retryView(n) {
    shell(`<h3>Retry #${n}<span class="sp"></span><button type="button" class="x" data-w="back" aria-label="Back" title="Back">×</button></h3>
      <p class="m">寫下哪裡不對、希望怎麼改，Claude 會帶著這段再做一次。</p>
      <textarea id="wsMore" rows="4" maxlength="2000"></textarea><div class="msg" id="wsMoreMsg"></div>
      <div class="row"><span class="sp"></span><button type="button" class="b" data-w="back">Cancel</button><button type="button" class="b pri" data-w="retryOk" data-n="${n}">Send</button></div>`);
    const t = $("#wsMore"); if (t) t.focus();
  }
  function info() {
    const ver = window.WB_VERSION || "";
    return (ver ? "v" + ver + " · " : "") + innerWidth + "×" + innerHeight + (matchMedia("(pointer:coarse)").matches ? " · 手機" : " · 電腦") + (document.documentElement.classList.contains("dark") ? " · 深色" : "");
  }
  async function onClick(e) {
    if (e.target === el) { close(); return; }
    const b = e.target.closest("[data-w]"); if (!b) return;
    const w = b.dataset.w;
    if (w === "close") return close();
    if (w === "back") return main();
    if (w === "kind") { saveDraft(); kind = b.dataset.k; return main(); }
    if (w === "token") { saveDraft(); return tokenView(); }
    if (w === "refresh") return renderList(true);
    if (w === "retry") return retryView(+b.dataset.n);
    if (w === "forget") { store(null); allowChecked = false; return main(); }
    if (w === "tokOk") {
      const msg = $("#wsTokMsg"); msg.textContent = "確認中…"; b.disabled = true;
      try {
        const r = await verify($("#wsTok").value); store(r); allowChecked = true;
        if (!r.allowed) { msg.innerHTML = `<b class="warn">已連結 ${esc(r.login)}，但這個帳號不在允許名單，送出的需求不會被處理。</b>`; b.disabled = false; return; }
        main();
      } catch (er) { msg.innerHTML = `<b class="warn">${esc(er.message)}</b>`; b.disabled = false; }
      return;
    }
    if (w === "retryOk") {
      const v = ($("#wsMore").value || "").trim(), msg = $("#wsMoreMsg");
      if (!v) { msg.textContent = "先寫一下要補充什麼"; return; }
      b.disabled = true; msg.textContent = "送出中…";
      try { await retry(+b.dataset.n, v); cache = null; main(); }
      catch (er) { b.disabled = false; msg.innerHTML = `<b class="warn">${er.status === 401 ? "GitHub 鑰匙失效了，請重新連結" : "送不出去：" + esc(er.message)}</b>`; }
      return;
    }
    if (w === "send") {
      saveDraft();
      const title = draft.title.trim(), what = draft.what.trim();
      if (title.length < 2) { const t = $("#wsTitle"), m = $("#wsTitleMsg"); if (m) m.textContent = "先寫一句話說明（至少 2 個字）"; t && t.focus(); return; }
      const full = "【" + (KINDS.find(k => k[0] === kind) || KINDS[0])[2] + "】" + (what || title);
      const a = load();
      if (!a) {
        // 沒鑰匙：開 GitHub 預填頁。內容太長時網址會被拒，改成只填標題、內容複製到剪貼簿；草稿留著，GitHub 那邊取消也找得回來
        const body = full + "\n\n<sub>" + info() + "</sub>";
        let url = newIssueUrl(title, body), note = "";
        if (url.length > 7000) {
          url = newIssueUrl(title, "");
          try { await navigator.clipboard.writeText(body); note = "內容太長，已複製到剪貼簿，到 GitHub 的「想改什麼？」貼上即可。"; } catch (er) { note = "內容太長，GitHub 頁面只帶入標題，請把內容另外貼過去。"; }
        }
        window.open(url, "_blank", "noopener");
        const m = $("#wsTitleMsg"); if (m && note) m.textContent = note;
        return;
      }
      if (a.allowed === false) return;
      b.disabled = true; b.textContent = "Sending…";
      try {
        const it = await create(title, full, info());
        draft = { title: "", what: "" }; cache = null; main();
        // GitHub 對不是協作者的人會默默拿掉標籤 → 流程不會啟動，要講清楚
        if (!(it.labels || []).some(l => (l.name || l) === LABEL)) {
          const box = $("#wsList"); if (box) box.insertAdjacentHTML("beforebegin", `<p class="m warn">#${it.number} 已建立，但你的帳號不是這個專案的協作者，加不上「claude」標籤，Claude 不會開始改。</p>`);
        }
      } catch (er) {
        b.disabled = false; b.textContent = "Send";
        const box = $("#wsList"); if (box) box.insertAdjacentHTML("beforebegin", `<p class="m warn">${er.status === 401 ? "GitHub 鑰匙失效了，請重新連結" : er.status === 403 || er.status === 404 ? "這個帳號沒有權限開需求（要在允許名單、也是協作者）" : "送不出去：" + esc(er.message)}</p>`);
      }
    }
  }

  /* 側欄 LINKS 加「Wish」 */
  const ICON = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.8l2.1 4.3 4.7.7-3.4 3.3.8 4.7L10 13.6l-4.2 2.2.8-4.7-3.4-3.3 4.7-.7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  const addBtn = () => {
    const links = document.querySelector(".sidelinks"); if (!links || document.getElementById("wishBtn")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.id = "wishBtn"; b.innerHTML = ICON + "Wish"; b.title = "許願給 Claude：寫下想改的地方";
    b.addEventListener("click", main); links.appendChild(b);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addBtn, { once: true }); else addBtn();
  window.WBWish = { open: main, close, REPO, _test: { verify, list, create, retry, newIssueUrl } };
})();
