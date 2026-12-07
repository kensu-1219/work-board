/* demo.js — 示範模式：不用登入、不碰任何 Google 帳號，用記憶體裡的假資料跑整個看板。
 *
 * 用途：給第一次來的人試用，也給自動修改流程（claude-bot）截圖用。
 * 進入：設定畫面的「Try demo」按鈕，或網址加 ?demo。離開：上方提示列的「Exit demo」。
 * 示範中的修改只存在這個分頁的記憶體，重新整理就回到原樣；你自己的試算表設定（kbt.sid、kbt.name）不會被改動。
 * 這個檔案要在 google.js 之前載入：它先放好 window.claude，google.js 看到就不會啟動 Google 登入。
 */
(() => {
  "use strict";
  const FLAG = "wb.demo";
  const ss = { get(k) { try { return sessionStorage.getItem(k) || ""; } catch (e) { return ""; } }, set(k, v) { try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch (e) {} } };
  let on = ss.get(FLAG) === "1";
  try { if (new URLSearchParams(location.search).has("demo")) { on = true; ss.set(FLAG, "1"); } } catch (e) {}

  const enter = () => { ss.set(FLAG, "1"); location.reload(); };
  const exit = () => {
    ss.set(FLAG, "");
    let u = location.pathname + location.hash;
    try { const p = new URLSearchParams(location.search); p.delete("demo"); const s = p.toString(); u = location.pathname + (s ? "?" + s : "") + location.hash; } catch (e) {}
    location.replace(u);
  };

  if (!on) {
    // 一般模式：在設定畫面加「Try demo」
    const addBtn = () => {
      const acts = document.querySelector("#view .panel.setup .acts");
      if (!acts || acts.querySelector("#wbDemo")) return;
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn"; b.id = "wbDemo"; b.textContent = "Try demo";
      b.title = "用假資料試用，不用登入";
      b.addEventListener("click", enter);
      acts.insertBefore(b, acts.firstChild);
    };
    const start = () => {
      const v = document.getElementById("view"); if (!v) return;
      new MutationObserver(addBtn).observe(v, { childList: true, subtree: true }); addBtn();
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
    window.WBDemo = { on: false, enter, exit };
    return;
  }

  /* ---------- 示範模式 ---------- */
  const DEMO_SID = "demo-sheet";
  // app.js 用 localStorage 的 kbt.sid／kbt.name 記你的試算表；示範時改讀假的、寫入也不落地，真實設定原封不動
  // 看板偏好（展開、篩選、日曆）也改存在記憶體，示範時的操作不會帶回你的真實看板
  const SHADOW = Object.assign(Object.create(null), { "kbt.sid": DEMO_SID, "kbt.name": "Demo", "kbt3": "", "kb.calId": "", "kb.calShow": "", "kb.space": "" });
  const own = k => Object.prototype.hasOwnProperty.call(SHADOW, k);
  try {
    const P = Storage.prototype, g = P.getItem, s = P.setItem, r = P.removeItem;
    P.getItem = function (k) { return this === window.localStorage && own(k) ? (SHADOW[k] || null) : g.call(this, k); };
    P.setItem = function (k, v) { if (this === window.localStorage && own(k)) { SHADOW[k] = String(v); return; } return s.call(this, k, v); };
    P.removeItem = function (k) { if (this === window.localStorage && own(k)) { SHADOW[k] = ""; return; } return r.call(this, k); };
  } catch (e) {}

  /* 日期都以今天為基準，示範畫面永遠有「今天到期」「逾期」「接下來 14 天」的內容 */
  const pad = n => String(n).padStart(2, "0");
  const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const D = n => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return ymd(x); };
  const at = (n, h, m) => D(n) + "T" + pad(h) + ":" + pad(m || 0) + ":00";
  // 週別：W### 連續編號，W647 = 2026-11-16 那週（和模板的公式相同）
  const wk = s => { const d = new Date(s + "T00:00:00"), base = new Date("2026-11-16T00:00:00"); return "W" + (647 + Math.floor(Math.round((d - base) / 864e5) / 7)); };

  const P = [
    ["專案編號", "名稱", "目標", "週報主題", "類型", "機台", "客戶", "協作", "優先", "狀態", "開始", "期限", "完成", "", "進度", "", "下一步", "備註", "資料夾", "週報略過週別（看板自動）"],
    ["P001", "Instrument Installation", "完成安裝與驗收", "Installation", "安裝", "Instrument A", "Vendor A", "", "高", "進行中", D(-60), D(25), "", "", "60%", "", "安排驗收測試", "", "", ""],
    ["P002", "Calibration Procedure", "建立校正流程並通過稽核", "Calibration", "文件", "Instrument A", "N/A", "", "中", "進行中", D(-30), D(40), "", "", "35%", "", "寫第一版草稿", "", "", ""],
    ["P003", "Training Program", "完成新進人員訓練", "Training", "訓練", "Instrument B", "N/A", "", "中", "進行中", D(-14), D(-2), "", "", "50%", "", "排第二梯次", "", "", ""],
    ["P004", "Lab Move", "實驗室搬遷", "Facility", "專案", "", "N/A", "", "低", "完成", D(-120), D(-40), D(-42), "", "100%", "", "", "", "", ""],
  ];
  const T = [["任務編號", "專案", "", "內容", "分類", "協作", "狀態", "進度", "開始", "期限", "完成", "列入週報", "備註", "進度（自動）", "重複", "今天（規劃日）", "手機提醒（看板自動）", "週報略過週別（看板自動）"]];
  const task = (id, pid, name, cat, collab, st, pr, s, due, note) => T.push([id, pid + "｜" + P.find(r => r[0] === pid)[1], "", name, cat, collab, st, pr, D(s), due === null ? "" : D(due), st === "完成" ? D(due || 0) : "", "", note || "", pr, "", "", "", ""]);
  task("T001", "P001", "Site preparation check", "準備", "Vendor A", "完成", "100%", -55, -40);
  task("T002", "P001", "Power and cooling verification", "測試", "Vendor A", "進行中", "70%", -30, 0, "等廠商回報結果");
  task("T003", "P001", "Acceptance test", "驗收", "Vendor A", "待開始", "0%", -5, 20);
  task("T004", "P002", "Draft calibration SOP", "文件", "", "進行中", "40%", -20, 10);
  task("T005", "P002", "Reference sample measurement", "測試", "", "卡住", "20%", -15, -3, "標準樣品還沒到");
  task("T006", "P003", "Training slides", "文件", "", "完成", "100%", -14, -6);
  task("T007", "P003", "Hands-on session #2", "訓練", "", "待開始", "0%", -2, 6);
  const L = [["日期", "對象", "內容", "週別", "列入週報", "專案", "時間", "列入週報（看板）"]];
  const log = (n, tid, pid, text) => L.push([D(n), tid ? tid + "｜" + T.find(r => r[0] === tid)[3] : pid + "｜" + P.find(r => r[0] === pid)[1], text, wk(D(n)), "", pid, D(n) + " 10:" + pad(10 + L.length) + ":00", ""]);
  log(-9, "T001", "P001", "Site check done, floor load OK");
  log(-6, "T002", "P001", "Measured chiller flow, within spec");
  log(-3, "T004", "P002", "Outline of SOP sections ready");
  log(-1, "T002", "P001", "Power quality logger installed");
  log(-1, null, "P003", "Collected feedback from first session");
  const C = [["日期", "對象", "", "對象類型", "聯絡人", "", "摘要", "等待對方回覆", "追蹤日", "等待天數", "列入週報", "專案", "時間"]];
  const com = (n, tid, pid, type, who, text, wait, fol) => C.push([D(n), tid + "｜" + T.find(r => r[0] === tid)[3], "", type, who, "", text, wait, fol === null ? "" : D(fol), wait === "是" ? String(-n) : "", "", pid, D(n) + " 14:0" + (C.length % 10) + ":00"]);
  com(-4, "T002", "P001", "原廠", "Vendor_A_Lee", "Asked for power quality report", "是", 0);
  com(-10, "T005", "P002", "供應商", "Supplier_B", "Reference sample delivery date?", "是", -2);
  com(-2, "T007", "P003", "內部", "Team_Lead", "Confirmed session #2 schedule", "否", null);
  const AUX = []; for (let i = 0; i < 4; i++) AUX.push(new Array(21).fill(""));
  AUX[0][20] = "週報姓名"; AUX[1][20] = "Demo";
  AUX[0][14] = "待辦"; AUX[0][15] = "期限"; AUX[0][16] = "狀態"; AUX[0][17] = "";

  // 「週報」在模板裡是公式產生的；示範時給一份固定的內容，讓 Export weekly 可以試
  const W = [["Weekly Report Demo " + wk(D(0))], ["", "Topic", "Item", "Description", "Owner", "Start Date", "Due Date", "Progress", "Status", "History"]];
  T.slice(1).forEach(r => { const pj = P.find(x => r[1].startsWith(x[0] + "｜")); W.push(["", pj[3], pj[1], r[3], "Demo", r[8], r[9], r[7], r[6] === "完成" ? "Done" : wk(D(0)) + ": " + (r[12] || "進行中"), ""]); });
  const sheets = { "專案總表": P, "任務細項": T, "工作紀錄": L, "溝通紀錄": C, "輔助": AUX, "週報": W };
  const events = [
    { id: "d1", status: "confirmed", summary: "Weekly sync", start: { dateTime: at(0, 10) + "+08:00" }, end: { dateTime: at(0, 11) + "+08:00" }, organizer: { email: "demo@example.com", self: true }, creator: { email: "demo@example.com", self: true }, htmlLink: "https://calendar.google.com/" },
    { id: "d2", status: "confirmed", summary: "Vendor visit", location: "Lab 1", start: { dateTime: at(2, 14) + "+08:00" }, end: { dateTime: at(2, 15, 30) + "+08:00" }, organizer: { email: "demo@example.com", self: true }, creator: { email: "demo@example.com", self: true }, htmlLink: "https://calendar.google.com/" },
    { id: "d3", status: "confirmed", summary: "Training day", start: { date: D(6) }, end: { date: D(7) }, organizer: { email: "demo@example.com", self: true }, creator: { email: "demo@example.com", self: true }, htmlLink: "https://calendar.google.com/" },
  ];

  /* ---------- 假的 Sheets：A1 範圍讀寫 ---------- */
  const col2n = c => { let n = 0; for (const ch of c) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  function parse(rng) {
    const m = /^'?(.*?)'?!([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(rng || "");
    if (!m) throw { code: "http_400", message: "Unable to parse range: " + rng };
    const [, sh, c1, r1, c2, r2] = m;
    return { sh, r1: +r1 - 1, c1: col2n(c1), r2: r2 ? +r2 - 1 : +r1 - 1, c2: c2 ? col2n(c2) : col2n(c1) };
  }
  function getV(rng) {
    const { sh, r1, c1, r2, c2 } = parse(rng), g = sheets[sh];
    if (!g) throw { code: "http_400", message: "Unable to parse range: " + rng };
    const out = [];
    for (let r = r1; r <= Math.min(r2, g.length - 1); r++) {
      const row = (g[r] || []).slice(c1, c2 + 1).map(v => v == null ? "" : String(v));
      while (row.length && row[row.length - 1] === "") row.pop();
      out.push(row);
    }
    while (out.length && !out[out.length - 1].length) out.pop();
    return out;
  }
  function putV(rng, values) {
    const { sh, r1, c1 } = parse(rng), g = sheets[sh] || (sheets[sh] = []);
    (values || []).forEach((row, i) => {
      while (g.length <= r1 + i) g.push([]);
      const rr = g[r1 + i];
      (row || []).forEach((v, j) => { if (v === null || v === undefined) return; while (rr.length <= c1 + j) rr.push(""); rr[c1 + j] = v; });
    });
    // 模板裡用公式自動算的欄：週別
    if (sh === "工作紀錄") g.forEach((r, i) => { if (i && r[0] && /^\d{4}-\d\d-\d\d/.test(r[0]) && !r[3]) r[3] = wk(String(r[0]).slice(0, 10)); });
  }
  const chkSid = a => { if (a.spreadsheetId !== DEMO_SID) throw { code: "not_found", message: "Requested entity was not found." }; };

  /* ---------- 假的 Calendar ---------- */
  const evTime = e => Date.parse((e.start && (e.start.dateTime || (e.start.date && e.start.date + "T00:00:00"))) || 0);
  function toEv(a, base) {
    const e = base || { id: "n" + Date.now().toString(36), status: "confirmed", organizer: { email: "demo@example.com", self: true }, creator: { email: "demo@example.com", self: true }, htmlLink: "https://calendar.google.com/" };
    ["summary", "location", "description", "colorId", "visibility"].forEach(k => { if (a[k] !== undefined) e[k] = a[k]; });
    if (a.startTime) {
      if (a.allDay) { e.start = { date: a.startTime.slice(0, 10) }; e.end = { date: (a.endTime || a.startTime).slice(0, 10) }; }
      else { e.start = { dateTime: a.startTime }; e.end = { dateTime: a.endTime || a.startTime }; }
    }
    if (a.overrideReminders) e.reminders = { useDefault: false, overrides: a.overrideReminders };
    if (a.availability) e.transparency = a.availability === "AVAILABILITY_FREE" ? "transparent" : "opaque";
    return e;
  }
  const findEv = id => { const e = events.find(x => x.id === id); if (!e) throw { code: "not_found", message: "Not Found" }; return e; };

  const TOOLS = {
    "Google Sheets": {
      async get_values(a) { chkSid(a); return { range: a.range, values: getV(a.range) }; },
      async update_values(a) { chkSid(a); putV(a.range, a.values); return { updatedRange: a.range }; },
    },
    "Google Calendar": {
      async list_calendars() { return { calendars: [{ id: "demo@example.com", summary: "demo@example.com", primary: true, accessRole: "owner", backgroundColor: "#1f5c5a" }] }; },
      async list_events(a) {
        const t0 = a.startTime ? Date.parse(a.startTime) : -Infinity, t1 = a.endTime ? Date.parse(a.endTime) : Infinity;
        return { events: events.filter(e => e.status !== "cancelled" && evTime(e) >= t0 - 864e5 && evTime(e) < t1).sort((x, y) => evTime(x) - evTime(y)), summary: "demo@example.com", timeZone: "Asia/Taipei", accessRole: "owner", defaultReminders: [{ method: "popup", minutes: 10 }] };
      },
      async get_event(a) { return findEv(a.eventId); },
      async create_event(a) { const e = toEv(a); events.push(e); return e; },
      async update_event(a) { return toEv(a, findEv(a.eventId)); },
      async delete_event(a) { const i = events.findIndex(x => x.id === a.eventId); if (i >= 0) events.splice(i, 1); return {}; },
    },
  };

  /* ---------- 和 google.js 相同的 callTool／watchTool／invalidate ---------- */
  const watchers = new Set();
  const keyOf = (s, t, a) => s + "\u0001" + t + "\u0001" + JSON.stringify(a || {});
  const matches = (k, s, t, a) => k.startsWith(s + "\u0001" + (t ? t + "\u0001" : "")) && (!a || k === keyOf(s, t, a));
  const delay = () => new Promise(r => setTimeout(r, 60));
  async function callTool(server, tool, args) {
    const fn = TOOLS[server] && TOOLS[server][tool];
    if (!fn) throw { code: "not_in_manifest", message: server + " / " + tool + " 不支援" };
    await delay();
    const payload = JSON.parse(JSON.stringify(await fn(args || {})));
    return { payload, cache: { storedAt: Date.now() } };
  }
  function watchTool(server, tool, args, handler) {
    const w = { k: keyOf(server, tool, args), live: true };
    w.run = async () => {
      if (!w.live) return;
      try { const r = await callTool(server, tool, args); if (w.live) handler({ type: "data", result: r }); }
      catch (e) { if (w.live) handler({ type: "error", error: e }); }
    };
    watchers.add(w); setTimeout(w.run, 0);
    return () => { w.live = false; watchers.delete(w); };
  }
  async function invalidate(server, tool, args) { await Promise.all([...watchers].filter(w => matches(w.k, server, tool, args)).map(w => w.run())); }
  const DL = {
    async save({ filename, data }) {
      const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
      const a = document.createElement("a"); a.href = url; a.download = filename || "download"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
  };
  const MCP = { callTool, watchTool, invalidate };
  window.claude = { standalone: true, demo: true, use: async n => n === "mcp" ? MCP : n === "downloads" ? DL : null };

  /* ---------- 上方提示列 ---------- */
  const bar = () => {
    if (document.getElementById("wbDemoBar")) return;
    const st = document.createElement("style");
    // 浮在畫面底部的小膠囊：不佔版面，不會蓋住上方的工具列和側欄
    st.textContent = "#wbDemoBar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:60;display:flex;gap:10px;align-items:center;white-space:nowrap;padding:5px 6px 5px 14px;border-radius:999px;background:#8a5a00;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.25);font:600 13px/1.4 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}#wbDemoBar button{font:inherit;min-height:32px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.6);background:transparent;color:#fff;cursor:pointer}#openWeekly,#openSheet,.sidelinks a[href*='docs.google.com']{display:none!important}";
    document.head.appendChild(st);
    const b = document.createElement("div"); b.id = "wbDemoBar"; b.setAttribute("role", "status");
    b.innerHTML = "<span>Demo mode：假資料，不會存檔</span><button type=\"button\" id=\"wbDemoExit\">Exit demo</button>";
    b.querySelector("button").addEventListener("click", exit);
    document.body.appendChild(b);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bar, { once: true }); else bar();
  window.WBDemo = { on: true, enter, exit, _sheets: sheets, _events: events };
})();
