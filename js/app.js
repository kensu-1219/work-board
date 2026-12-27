let SPACE = "work";
const TPL_COPY = "https://docs.google.com/spreadsheets/d/1ZxEclLFrBnBrBUiBfXtWF5gsGjDpxap3mTTFwnNgF-k/copy";
const lsGet = k => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }, lsSet = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} };
const SIDS = { work: lsGet("kbt.sid"), personal: "" }, SERVER = "Google Sheets";
let MYNAME = lsGet("kbt.name");
const sidFrom = u => { const m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(String(u || "")) || /^([a-zA-Z0-9_-]{20,})$/.exec(String(u || "").trim()); return m ? m[1] : ""; };
let PERSONAL, SID, PKEY, SHEET_URL, CATS, CTYPES, TYPES, TOPICS;
function applySpace() {
  PERSONAL = SPACE === "personal"; document.documentElement.dataset.space = SPACE;
  SID = SIDS[SPACE]; PKEY = "kbt3"; SHEET_URL = "https://docs.google.com/spreadsheets/d/" + SID + "/edit";
  CATS = PERSONAL ? ["規劃", "預訂", "採買", "手續", "聯絡", "其他"] : ["採購報價", "原廠溝通", "授權申請", "現場作業", "調機校正", "問題排除", "文件"];
  CTYPES = PERSONAL ? ["家人", "朋友", "店家", "機構", "其他"] : ["原廠", "客戶", "供應商", "外包", "內部", "其他"];
  TYPES = PERSONAL ? ["規劃", "手續", "採買", "日常", "活動"] : ["安裝", "校正與參數", "開發", "文件與制度", "研討培訓"];
  TOPICS = PERSONAL ? ["旅遊", "居家", "健康", "學習", "家人", "採買"] : ["TEM", "Proposal", "Seminar", "SOP", "ISO"];
}
applySpace();
const SH = { p: "專案總表", t: "任務細項", l: "工作紀錄", c: "溝通紀錄" }, GID = { p: 211, t: 212, l: 213, c: 103 };
const RANGES = { p: "'專案總表'!A1:T300", t: "'任務細項'!A1:R600", l: "'工作紀錄'!A1:H2000", c: "'溝通紀錄'!A1:M1000", q: "'輔助'!O1:R200" };
const ST_P = ["待開始", "進行中", "卡住", "暫停", "完成", "取消"], ST_T = ST_P, KB_COLS = ["待開始", "進行中", "卡住", "暫停", "完成"];
const SOON = 7, LONG_WAIT = 3;
const S = { raw: {}, err: {}, stamp: {}, view: "proj", filter: "active", alert: null, open: new Set(), feedAll: new Set(), taskFeed: new Set(), noteOpen: new Set(), forms: {}, drafts: {}, kbProj: "", tProj: "", tSort: ["due", 1], tShowDone: false, pending: false };
function loadPrefs() { S.open = new Set(); S.tOpen = new Set(); try { const o = JSON.parse(localStorage.getItem(PKEY) || "{}"); if (o.view) S.view = o.view; if (o.filter) S.filter = o.filter; (o.open || []).forEach(x => S.open.add(x)); (o.tOpen || []).forEach(x => S.tOpen.add(x)); } catch (e) {} }
loadPrefs();
const persist = () => { try { localStorage.setItem(PKEY, JSON.stringify({ view: S.view, filter: S.filter, open: [...S.open], tOpen: [...S.tOpen] })); } catch (e) {} };

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = (() => { try { const [y, mo, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-").map(Number); if (y) return new Date(y, mo - 1, d); } catch (e) {} const d = new Date(); d.setHours(0, 0, 0, 0); return d; })();
const iso = d => d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "";
const TODAY = iso(today);
const pDate = s => { const m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(String(s || "")); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const pPct = s => { if (s == null || s === "") return null; const v = parseFloat(String(s).replace("%", "")); if (isNaN(v)) return null; return String(s).includes("%") ? v / 100 : (v > 1 ? v / 100 : v); };
const days = d => Math.round((d - today) / 86400000);
const md = d => d ? (d.getFullYear() !== today.getFullYear() ? d.getFullYear() + "/" : "") + (d.getMonth() + 1) + "/" + d.getDate() : "";
const isoWeek = d => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const w0 = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - w0); const y = t.getUTCFullYear(); return "W" + (y % 10) + String(Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7)).padStart(2, "0"); };
const pTs = s => { const m = /(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(s || "")); return m ? +new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : 0; };
const nowTs = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()); };
const id4 = s => String(s || "").slice(0, 4);
const OPEN = s => !["完成", "取消"].includes(s), LIVE = s => !["完成", "取消", "暫停"].includes(s);
const pct = v => v == null ? "—" : Math.round(v * 100) + "%";
const trk = v => { const x = v == null ? 0 : Math.max(0, Math.min(1, v)); return `<span class="trk"><span class="${x >= 1 ? "full" : ""}" style="width:${Math.round(x * 100)}%"></span></span>`; };
const stEl = s => `<span class="st s-${esc(s || "待開始")}"><i></i>${esc(s || "未設")}</span>`;
const opts = (list, cur, blank) => (blank ? `<option value="">${blank}</option>` : "") + list.map(o => `<option${o === cur ? " selected" : ""}>${esc(o)}</option>`).join("");
const pctOpts = cur => { const c = cur == null ? "" : String(Math.round(cur * 100)); let h = `<option value=""${c === "" ? " selected" : ""}>—</option>`; for (let i = 0; i <= 100; i += 10) h += `<option value="${i}"${String(i) === c ? " selected" : ""}>${i}%</option>`; return h; };
const dueTxt = (d, st) => { if (!d) return { t: "未設期限", late: false, sub: "" }; const k = days(d), lv = LIVE(st); return { t: md(d), sub: lv ? (k < 0 ? `逾期 ${-k} 天` : k === 0 ? "今天到期" : `剩 ${k} 天`) : "", late: lv && k < 0 }; };
const draft = (k, v) => (k in S.drafts ? S.drafts[k] : v);
const tLabel = t => t.id + "｜" + String(t.content).slice(0, 30) + "（" + t.pid + "）";

$("#wk").textContent = isoWeek(today) + " · " + (today.getMonth() + 1) + "/" + today.getDate() + " 週" + "日一二三四五六"[today.getDay()];
/* ===== v51 icon sets: A = rounded duotone (work), N = NieR hairline (personal) ===== */
const ICS = (() => {
  const A = (b) => `<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
  const D = 'class="d" fill="currentColor" fill-opacity=".18" stroke="none"';
  const N = (b) => `<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="square" stroke-linejoin="miter">${b}</svg>`;
  const sq = (x, y, s = 2) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="currentColor" stroke="none"/>`;
  return {
    A: {
      proj: A(`<rect x="2.8" y="3.2" width="14.4" height="5.6" rx="2.2" ${D}/><rect x="2.8" y="3.2" width="14.4" height="5.6" rx="2.2"/><rect x="2.8" y="11.2" width="14.4" height="5.6" rx="2.2"/><path d="M5.8 6h4M5.8 14h6"/>`),
      kanban: A(`<rect x="2.6" y="3" width="4.2" height="11" rx="1.6" ${D}/><rect x="2.6" y="3" width="4.2" height="11" rx="1.6"/><rect x="7.9" y="3" width="4.2" height="7.5" rx="1.6"/><rect x="13.2" y="3" width="4.2" height="14" rx="1.6" ${D}/><rect x="13.2" y="3" width="4.2" height="14" rx="1.6"/>`),
      table: A(`<rect x="2.6" y="3.4" width="14.8" height="13.2" rx="2.4"/><path d="M2.6 7.6h14.8" /><rect x="2.6" y="3.4" width="14.8" height="4.2" rx="2.2" ${D}/><path d="M2.6 12h14.8M8 7.6v9"/>`),
      gantt: A(`<rect x="2.6" y="3.4" width="9" height="3.2" rx="1.6" ${D}/><rect x="2.6" y="3.4" width="9" height="3.2" rx="1.6"/><rect x="6.4" y="8.4" width="11" height="3.2" rx="1.6"/><rect x="4.2" y="13.4" width="7.4" height="3.2" rx="1.6" ${D}/><rect x="4.2" y="13.4" width="7.4" height="3.2" rx="1.6"/>`),
      cmd: A(`<rect x="2.8" y="2.8" width="14.4" height="14.4" rx="4" ${D}/><rect x="2.8" y="2.8" width="14.4" height="14.4" rx="4"/><path d="M7 7.4l3 2.6-3 2.6M11 12.8h2.4"/>`),
      search: A(`<circle cx="8.6" cy="8.6" r="5.4" ${D}/><circle cx="8.6" cy="8.6" r="5.4"/><path d="M12.6 12.6l4.2 4.2"/>`),
      sun: A(`<circle cx="10" cy="10" r="3.6" ${D}/><circle cx="10" cy="10" r="3.6"/><path d="M10 2.6v1.6M10 15.8v1.6M2.6 10h1.6M15.8 10h1.6M4.8 4.8l1.1 1.1M14.1 14.1l1.1 1.1M15.2 4.8l-1.1 1.1M5.9 14.1l-1.1 1.1"/>`),
      moon: A(`<path d="M15.8 12.4A6.4 6.4 0 0 1 7.6 4.2a6.4 6.4 0 1 0 8.2 8.2z" ${D}/><path d="M15.8 12.4A6.4 6.4 0 0 1 7.6 4.2a6.4 6.4 0 1 0 8.2 8.2z"/>`),
      refresh: A(`<path d="M16.2 9.4a6.2 6.2 0 0 0-11-3.6M3.8 10.6a6.2 6.2 0 0 0 11 3.6"/><path d="M5 2.8v3.2h3.2M15 17.2V14h-3.2"/>`),
      more: A(`<rect x="2.6" y="6.6" width="14.8" height="6.8" rx="3.4" ${D}/><circle cx="6.4" cy="10" r=".9" fill="currentColor"/><circle cx="10" cy="10" r=".9" fill="currentColor"/><circle cx="13.6" cy="10" r=".9" fill="currentColor"/>`),
      palette: A(`<path d="M10 2.8a7.2 7.2 0 0 0 0 14.4c1.2 0 1.6-.8 1.3-1.7-.4-1.1.3-2.1 1.5-2.1h1.7a2.7 2.7 0 0 0 2.7-2.7A7.6 7.6 0 0 0 10 2.8z" ${D}/><path d="M10 2.8a7.2 7.2 0 0 0 0 14.4c1.2 0 1.6-.8 1.3-1.7-.4-1.1.3-2.1 1.5-2.1h1.7a2.7 2.7 0 0 0 2.7-2.7A7.6 7.6 0 0 0 10 2.8z"/><circle cx="6.6" cy="9.4" r=".9" fill="currentColor"/><circle cx="9" cy="6.3" r=".9" fill="currentColor"/><circle cx="12.6" cy="6.8" r=".9" fill="currentColor"/>`),
      weekly: A(`<rect x="3.6" y="2.6" width="12.8" height="14.8" rx="2.4" ${D}/><rect x="3.6" y="2.6" width="12.8" height="14.8" rx="2.4"/><path d="M6.8 7h6.4M6.8 10h6.4M6.8 13h3.8"/>`),
      export: A(`<path d="M3.4 12.6v2.2a2 2 0 0 0 2 2h9.2a2 2 0 0 0 2-2v-2.2" /><rect x="3.4" y="12.6" width="13.2" height="4.2" rx="2" ${D}/><path d="M10 3v9M6.6 8.8L10 12.2l3.4-3.4"/>`),
      sheet: A(`<rect x="3" y="3" width="14" height="14" rx="2.6" ${D}/><rect x="3" y="3" width="14" height="14" rx="2.6"/><path d="M3 8h14M3 12.6h14M8.4 8v9"/>`),
    },
    N: {
      proj: N(`<rect x="2.5" y="3.5" width="15" height="5"/><rect x="2.5" y="11.5" width="15" height="5"/>${sq(4.5, 5)}${sq(4.5, 13)}<path d="M8 6h7M8 14h5"/>`),
      kanban: N(`<rect x="2.5" y="3.5" width="4" height="11"/><rect x="8" y="3.5" width="4" height="7"/><rect x="13.5" y="3.5" width="4" height="13"/>${sq(3.5, 15.6, 2)}`),
      table: N(`<rect x="2.5" y="3.5" width="15" height="13"/><path d="M2.5 7.5h15M2.5 12h15M8 3.5v13"/>${sq(3.6, 4.6, 2)}`),
      gantt: N(`<path d="M2.5 2.5v15M2.5 17.5h15"/><path d="M5 5.5h7M8 10h8M6 14.5h5"/>${sq(11.5, 4.5)}${sq(15.5, 9)}${sq(10.5, 13.5)}`),
      cmd: N(`<rect x="2.5" y="2.5" width="15" height="15"/><path d="M6.5 7l3 3-3 3M11 13.5h3"/>`),
      search: N(`<rect x="3.5" y="3.5" width="9" height="9" transform="rotate(45 8 8)"/><path d="M12.5 12.5l4.5 4.5"/>${sq(7, 7)}`),
      sun: N(`<rect x="6.5" y="6.5" width="7" height="7" transform="rotate(45 10 10)"/><path d="M10 1.8v2.4M10 15.8v2.4M1.8 10h2.4M15.8 10h2.4"/>${sq(9, 9)}`),
      moon: N(`<path d="M15.5 12.5A6 6 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8z"/>${sq(14.5, 3.5, 1.6)}`),
      refresh: N(`<path d="M16 8V4h-4M16 4l-3 3M4 12v4h4M4 16l3-3"/><path d="M15.5 10.5a5.5 5.5 0 0 1-9.4 3.4M4.5 9.5a5.5 5.5 0 0 1 9.4-3.4"/>`),
      more: N(`${sq(4, 9, 2.2)}${sq(9, 9, 2.2)}${sq(14, 9, 2.2)}<path d="M2.5 6.5h15M2.5 13.5h15"/>`),
      palette: N(`<rect x="3" y="3" width="6" height="6"/><rect x="11" y="3" width="6" height="6"/><rect x="3" y="11" width="6" height="6"/>${sq(12, 12, 4)}`),
      weekly: N(`<path d="M4 2.5h9l3 3v12H4z"/><path d="M13 2.5v3h3"/><path d="M7 9h6M7 12h6M7 15h3.5"/>`),
      export: N(`<path d="M10 2.5v9M6.5 8l3.5 3.5L13.5 8"/><path d="M3 12.5v4.5h14v-4.5"/>${sq(9, 14.2, 2)}`),
      sheet: N(`<rect x="2.5" y="2.5" width="15" height="15"/><path d="M2.5 7.5h15M2.5 12.5h15M7.5 7.5v10"/>${sq(3.4, 3.4, 3.2)}`),
    }
  };
})();
Object.assign(ICS.A, { sun: "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"10\" cy=\"10\" r=\"3.3\" class=\"d\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><circle cx=\"10\" cy=\"10\" r=\"3.3\"/><path d=\"M15.60 10.00L17.30 10.00M13.96 13.96L15.16 15.16M10.00 15.60L10.00 17.30M6.04 13.96L4.84 15.16M4.40 10.00L2.70 10.00M6.04 6.04L4.84 4.84M10.00 4.40L10.00 2.70M13.96 6.04L15.16 4.84\"/></svg>", moon: "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M14.8 13.6A6.2 6.2 0 0 1 8.2 3.9a6.4 6.4 0 1 0 6.6 9.7z\" class=\"d\" fill=\"currentColor\" fill-opacity=\".18\" stroke=\"none\"/><path d=\"M14.8 13.6A6.2 6.2 0 0 1 8.2 3.9a6.4 6.4 0 1 0 6.6 9.7z\"/><path d=\"M14.6 3.4v2.6M13.3 4.7h2.6\"/></svg>", refresh: "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M13.56 4.92A6.2 6.2 0 1 0 15.62 12.62\"/><path d=\"M15.53 6.30L14.27 2.86L11.86 6.30z\" fill=\"currentColor\" stroke-width=\"1\"/></svg>" });
Object.assign(ICS.N, { sun: "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.15\" stroke-linecap=\"square\" stroke-linejoin=\"miter\"><circle cx=\"10\" cy=\"10\" r=\"3.2\"/><circle cx=\"10\" cy=\"10\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M15.20 10.00L17.60 10.00M13.68 13.68L15.37 15.37M10.00 15.20L10.00 17.60M6.32 13.68L4.63 15.37M4.80 10.00L2.40 10.00M6.32 6.32L4.63 4.63M10.00 4.80L10.00 2.40M13.68 6.32L15.37 4.63\" /><path d=\"M15.27 12.18L16.01 12.49M12.18 15.27L12.49 16.01M7.82 15.27L7.51 16.01M4.73 12.18L3.99 12.49M4.73 7.82L3.99 7.51M7.82 4.73L7.51 3.99M12.18 4.73L12.49 3.99M15.27 7.82L16.01 7.51\" stroke-width=\".7\"/></svg>", moon: "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.15\" stroke-linecap=\"square\" stroke-linejoin=\"miter\"><path d=\"M14.6 13.8A6.3 6.3 0 0 1 8.4 3.6a6.6 6.6 0 1 0 6.2 10.2z\"/><path d=\"M12.9 11.6A4.2 4.2 0 0 1 8.3 6.1\" stroke-width=\".7\"/><rect x=\"14.2\" y=\"3.8\" width=\"1.4\" height=\"1.4\" fill=\"currentColor\" stroke=\"none\"/><rect x=\"16.4\" y=\"7\" width=\"1\" height=\"1\" fill=\"currentColor\" stroke=\"none\"/></svg>", refresh: "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.15\" stroke-linecap=\"square\" stroke-linejoin=\"miter\"><path d=\"M13.56 4.92A6.2 6.2 0 1 0 15.62 12.62\"/><path d=\"M15.69 6.41L14.22 2.94L11.92 6.21z\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"10\" cy=\"10\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M7.60 12.40L6.75 13.25M7.60 7.60L6.75 6.75\" stroke-width=\".8\"/></svg>" });
function nsysTick() { const b = document.getElementById("nclock"), s = document.getElementById("nsub"); if (!b) return; const d = new Date(); b.textContent = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); if (s) s.textContent = (PERSONAL ? "PERSONAL" : "WORK") + " · " + isoWeek(today) + " · " + ["SUN","MON","TUE","WED","THU","FRI","SAT"][d.getDay()]; }
setInterval(nsysTick, 30000);
const ICN = () => ICS[PERSONAL ? "N" : "A"];
function applyIcons() {
  nsysTick();
  const I = ICN(), set = (sel, k) => document.querySelectorAll(sel).forEach(el => { const old = el.querySelector("svg"); const tmp = document.createElement("span"); tmp.innerHTML = I[k]; const nw = tmp.firstElementChild; if (old) old.replaceWith(nw); else el.prepend(nw); });
  set('.views button[data-v="proj"]', "proj"); set('.views button[data-v="kanban"]', "kanban"); set('.views button[data-v="table"]', "table"); set('.views button[data-v="gantt"]', "gantt");
  set("#mCmd", "cmd"); set("#mSearch", "search"); set("#mRefresh", "refresh"); set("#mMore", "more"); set("#setBtn", "palette");
  set("#openWeekly", "weekly"); set("#expWeekly", "export"); set("#openSheet", "sheet");
  const mb = document.getElementById("mMode"); if (mb && typeof syncModeIcon === "function") syncModeIcon();
}

function spaceUI() {
  applyIcons();
  $("#openSheet").href = SHEET_URL; $("#openWeekly").href = SHEET_URL + "#gid=214";
  const nm = (MYNAME ? MYNAME + " " : "") + "工作看板"; $("#bname").textContent = nm; document.title = nm; $("#blogo").textContent = (MYNAME || "W").trim().charAt(0).toUpperCase(); const sn = $("#sheetnm"); if (sn) sn.textContent = PERSONAL ? "個人追蹤" : "工作項目追蹤";
  document.querySelectorAll("button[data-space]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.space === SPACE)));
  const o = document.querySelector('#hdr option[value="single"]'); if (o) o.textContent = PERSONAL ? "Brick" : "Teal";
  if (window.syncSkin) window.syncSkin();
}
spaceUI();
/* Nocturne 配圖：四天一輪，每天三張。h＝首頁橫幅、t＝Today 下方、p＝側欄（高）。圖檔在 art/
   h、t：[檔名, 取景位置, 出處, 油畫線網]；p：[檔名, 高度, 出處] */
const ART = [
  { h: ["pandem.jpg", "50% 45%", "John Martin《萬魔殿》", 1], t: ["vesuv.jpg", "center", "Joseph Wright《維蘇威火山爆發》", 1], p: ["goblet.jpg", 222, "Thomas Cole《泰坦的酒杯》"] },
  { h: ["sombrero.jpg", "center", "草帽星系（NASA/ESA 哈伯）"], t: ["helix.jpg", "center", "螺旋星雲（NASA/ESA 哈伯）"], p: ["pillars.jpg", 400, "創生之柱（NASA/ESA 哈伯）"] },
  { h: ["wrath.jpg", "50% 60%", "John Martin《神怒之日》", 1], t: ["nightmare.jpg", "center", "Füssli《夢魘》", 1], p: ["titania.png", 400, "Füssli《泰坦妮亞》"] },
  { h: ["butterfly.jpg", "center", "蝴蝶星雲（NASA/ESA 哈伯）"], t: ["jupiter.jpg", "center", "木星（NASA/JPL 朱諾號）"], p: ["lagoon.jpg", 400, "礁湖星雲（NASA, ESA, STScI；CC BY 4.0，經裁切調色）"] }
];
const artDay = () => Math.floor((Date.now() + 288e5) / 864e5) % ART.length; // 台北日期
let artOn = -1, artFonts = false;
function artApply(on) {
  const st = document.documentElement.style, i = on ? artDay() : -1; if (i === artOn) return; artOn = i;
  const cr = $("#artcr"); if (i < 0) { ["h", "t", "p"].forEach(k => ["", "-r", "-p", "-l"].forEach(x => st.removeProperty("--a" + k + x))); if (cr) cr.textContent = ""; return; }
  // 寫在 <html> 的 style，網址以頁面為準（artifact 的樣式在頁面內、公開版在 css/ 底下，路徑不同）
  Object.entries(ART[i]).forEach(([k, [f, n, , line]]) => { st.setProperty("--a" + k, `url("${new URL("art/" + f, document.baseURI).href}")`);
    if (k === "p") { st.setProperty("--ap-r", f.endsWith(".png") ? "pixelated" : "auto"); st.setProperty("--ap-h", n + "px"); }
    else { st.setProperty("--a" + k + "-p", n); st.setProperty("--a" + k + "-l", line ? "var(--ln)" : "none"); } });
  if (cr) cr.textContent = "今日配圖：" + Object.values(ART[i]).map(x => x[2]).join("、");
  if (!artFonts && window.FontFace) { artFonts = true; [["Fraunces", "fraunces"], ["IBM Plex Mono", "ibm-plex-mono"]].forEach(([n, f]) => fetch("art/" + f + ".woff2").then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new FontFace(n, b).load()).then(x => document.fonts.add(x)).catch(() => {})); }
}
const lsVal = k => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
const lsPut = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
(() => { let sk = "", dn = "", md2 = ""; try { sk = localStorage.getItem("kb.skin") || ""; dn = localStorage.getItem("kb.dens") || ""; md2 = localStorage.getItem("kb.mode") || ""; } catch (e) {}
  // 已移除的舊配色：深色的換成 Redwood Dark，淺色的換成 Redwood Light
  if (sk && sk !== "nocturne") { md2 = ["navy", "graphite"].includes(sk) ? "dark" : "light"; sk = ""; lsPut("kb.skin", ""); lsPut("kb.mode", md2); }
  const cur = () => PERSONAL ? "" : sk; // 個人版固定 NieR，不套配色
  let ap = () => { const r = document.documentElement, k = cur(); k ? r.dataset.skin = k : delete r.dataset.skin; dn ? r.dataset.density = dn : delete r.dataset.density; md2 ? r.dataset.mode = md2 : delete r.dataset.mode; $("#skin").value = k; $("#skin").disabled = PERSONAL; $("#dens").value = dn; artApply(!!k); const ho = $('#hdr option[value="single"]'); if (ho) ho.textContent = k ? "Default" : PERSONAL ? "Brick" : "Teal";
    const seg = $("#modeseg"); seg.setAttribute("aria-disabled", String(!!k)); seg.title = k ? "Nocturne 只有深色；切回 Redwood 才能選深淺" : ""; seg.querySelectorAll("button").forEach(b => { b.setAttribute("aria-pressed", String(k ? b.dataset.mode === "dark" : b.dataset.mode === md2)); b.disabled = !!k; }); };
  const isDark = () => cur() ? true : (md2 ? md2 === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches));
  const SUN = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 1.8v2.2M10 16v2.2M1.8 10H4M16 10h2.2M4.2 4.2l1.6 1.6M14.2 14.2l1.6 1.6M4.2 15.8l1.6-1.6M14.2 5.8l1.6-1.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const MOON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.5 12.5A7 7 0 0 1 7.5 3.5a7 7 0 1 0 9 9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  const upIcon = () => { const d = isDark(), b = $("#mMode"); b.innerHTML = d ? ICN().sun : ICN().moon; b.setAttribute("aria-label", d ? "Switch to light" : "Switch to dark"); b.title = b.getAttribute("aria-label"); };
  window.syncModeIcon = upIcon;
  const ap0 = ap; ap = () => { ap0(); upIcon(); };
  // 從 Nocturne 切到淺色時記住（含原本的深淺設定，Personal 也用它），下次在 Work 切回深色就回到 Nocturne
  let back = lsVal("kb.skinDark"), backMode = lsVal("kb.modeDark");
  const keep = (b, m) => { back = b; backMode = m; lsPut("kb.skinDark", b); lsPut("kb.modeDark", m); };
  $("#mMode").addEventListener("click", () => { const d = !isDark();
    if (cur()) { keep(sk, md2); sk = ""; md2 = "light"; }
    else if (!PERSONAL && d && back === "nocturne") { sk = back; md2 = backMode; keep("", ""); }
    else md2 = d ? "dark" : "light";
    lsPut("kb.skin", sk); lsPut("kb.mode", md2); ap(); });
  try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", upIcon); } catch (er) {}
  upIcon();
  $("#mSearch").addEventListener("click", () => { const b = $(".bar"), on = b.classList.toggle("searching"); $("#mSearch").setAttribute("aria-pressed", String(on)); if (on) $("#q").focus(); else if (S.q) { S.q = ""; $("#q").value = ""; render(true); } });
  $("#mRefresh").addEventListener("click", () => $("#refresh").click());
  $("#mMore").addEventListener("click", () => { const sd = $(".side"); sd.classList.toggle("more"); $("#mMore").setAttribute("aria-pressed", String(sd.classList.contains("more"))); });
  $("#modeseg").addEventListener("click", e => { const b = e.target.closest("[data-mode]"); if (!b || cur()) return; md2 = b.dataset.mode; try { localStorage.setItem("kb.mode", md2); } catch (er) {} ap(); });
  ap();
  $("#skin").addEventListener("change", e => { sk = e.target.value; lsPut("kb.skin", sk); keep("", ""); ap(); });
  window.syncSkin = () => ap();
  setInterval(() => artApply(!!cur()), 60000); document.addEventListener("visibilitychange", () => { if (!document.hidden) artApply(!!cur()); }); // 過了午夜換圖
  $("#dens").addEventListener("change", e => { dn = e.target.value; try { localStorage.setItem("kb.dens", dn); } catch (er) {} ap(); });
})();
try { S.hdr = localStorage.getItem("kb.hdr2") || "single"; } catch (e) { S.hdr = "single"; }
$("#hdr").value = S.hdr;
$("#setBtn").addEventListener("click", e => { e.stopPropagation(); const pop = $("#setPop"), on = pop.hidden; pop.hidden = !on; $("#setBtn").setAttribute("aria-expanded", String(on)); });
document.addEventListener("click", e => { const pop = $("#setPop"); if (!pop.hidden && !e.target.closest("#setPop") && !e.target.closest("#setBtn")) { pop.hidden = true; $("#setBtn").setAttribute("aria-expanded", "false"); } });
$("#hdr").addEventListener("change", e => { S.hdr = e.target.value; try { localStorage.setItem("kb.hdr2", S.hdr); } catch (er) {} render(true); });
const rows = k => (S.raw[k] && Array.isArray(S.raw[k].values)) ? S.raw[k].values.slice(1) : [];

function model() {
  const P = rows("p").map((r, i) => ({ row: i + 2, id: r[0] || "", name: r[1] || "", goal: r[2] || "", topic: r[3] || "", type: r[4] || "", machine: r[5] || "", client: r[6] || "", collab: r[7] || "", prio: r[8] || "", status: r[9] || "", start: pDate(r[10]), due: pDate(r[11]), done: pDate(r[12]), prog: pPct(r[14]), next: r[16] || "", notes: r[17] || "", folder: r[18] || "", wkSkip: r[19] || "" })).filter(p => p.id);
  const pName = {}; P.forEach(p => { pName[p.id] = p.name; p.inbox = p.type === "Inbox"; });
  const T = rows("t").map((r, i) => ({ row: i + 2, id: r[0] || "", pid: id4(r[1]), content: r[3] || "", cat: r[4] || "", collab: r[5] || "", status: r[6] || "", progRaw: pPct(r[7]), start: pDate(r[8]), due: pDate(r[9]), done: pDate(r[10]), note: r[12] || "", prog: pPct(r[13]), rep: r[14] || "", plan: pDate(r[15]), rem: r[16] || "", wkInc: (r[11] || "") !== "否", wkSkip: r[17] || "" })).filter(t => t.id && t.pid);
  const tById = {}; T.forEach(t => tById[t.id] = t);
  const L = rows("l").map((r, i) => ({ row: i + 2, src: "工作", date: pDate(r[0]), target: id4(r[1]), text: r[2] || "", pid: r[5] || "", ts: pTs(r[6]), wk: (r[7] || "") !== "否" }));
  const C = rows("c").map((r, i) => ({ row: i + 2, src: "溝通", date: pDate(r[0]), target: id4(r[1]), type: r[3] || "", contact: r[4] || "", text: r[6] || "", waiting: r[7] === "是", replied: r[7] === "否", follow: pDate(r[8]), waited: r[9] !== undefined && r[9] !== "" ? +r[9] : null, pid: r[11] || "", wk: r[10] === "是", ts: pTs(r[12]) }));
  const issues = rows("q").filter(r => r[0]).map(r => ({ sheet: r[0], ref: r[1] || "", name: r[2] || "", what: r[3] || "" }));
  const lastL = L.reduce((m, x, i) => (rows("l")[i] || []).slice(0, 3).some(v => v !== "" && v != null) ? x.row : m, 1);
  const lastC = C.reduce((m, x, i) => (rows("c")[i] || []).filter((v, j) => j !== 2 && j < 11).some(v => v !== "" && v != null) ? x.row : m, 1);
  const lastT = rows("t").reduce((m, r, i) => (r[1] || r[3]) ? i + 2 : m, 1);
  const Lf = L.filter(x => x.text && x.target), Cf = C.filter(x => x.text && x.target);
  P.forEach(p => {
    p.label = p.id + "｜" + p.name;
    p.tasks = T.filter(t => t.pid === p.id);
    p.feed = [...Lf, ...Cf].filter(x => x.pid === p.id).sort((a, b) => ((b.date ? +b.date : -1) - (a.date ? +a.date : -1)) || (a.ts && b.ts ? b.ts - a.ts : a.ts ? -1 : b.ts ? 1 : 0) || (b.row - a.row));
    const lt = p.tasks.filter(t => LIVE(t.status)), pl = LIVE(p.status);
    p.late = (pl && p.due && days(p.due) < 0 ? 1 : 0) + lt.filter(t => t.due && days(t.due) < 0).length;
    p.soon = (pl && p.due && days(p.due) >= 0 && days(p.due) <= SOON ? 1 : 0) + lt.filter(t => t.due && days(t.due) >= 0 && days(t.due) <= SOON).length;
    p.stuck = (p.status === "卡住" ? 1 : 0) + p.tasks.filter(t => t.status === "卡住").length;
    p.wait = Cf.filter(x => x.pid === p.id && (x.waiting || (!x.replied && x.follow && days(x.follow) <= SOON))).length;
    p.longWait = Cf.some(x => x.pid === p.id && x.waiting && (x.waited ?? 0) > LONG_WAIT);
    p.flags = { stuck: p.stuck > 0, overdue: p.late > 0, soon: p.soon > 0, waiting: p.wait > 0 };
  });
  return { P, T, C: Cf, pName, tById, issues, nextRow: { t: lastT + 1, l: lastL + 1, c: lastC + 1 } };
}

const qn = () => (S.q || "").trim().toLowerCase();
function tMatch(t, m) { const q = qn(); if (!q) return true; return [t.id, t.content, t.note, t.collab, t.cat, m.pName[t.pid]].join(" ").toLowerCase().includes(q); }
function pMatch(p, m) { const q = qn(); if (!q) return true; return [p.id, p.name, p.goal, p.notes, p.next, p.topic, p.client, p.machine, p.collab].join(" ").toLowerCase().includes(q) || p.tasks.some(t => tMatch(t, m)) || p.feed.some(x => (x.text + " " + (x.contact || "")).toLowerCase().includes(q)); }
const STATS = [["stuck", "Blocked", "--stuck"], ["overdue", "Overdue", "--stuck"], ["soon", "Due in " + SOON + " days", "--run"], ["waiting", "Waiting / follow-up", "--wait"], ["check", "Data issues", "--pause"]];

function render(force) {
  if (S.dragging) { S.pending = true; return; }
  const ae = document.activeElement;
  if (!force && ae && ae.closest && ae.closest("#view, #qtodo, #today") && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) { S.pending = true; return; }
  S.pending = false;
  renderBanner();
  document.querySelectorAll(".views button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === S.view)));
  if (!["p", "t", "l", "c"].some(k => S.raw[k])) return;
  const m = model(); S.m = m;
  const live = m.P.filter(p => OPEN(p.status) && (PERSONAL || !p.inbox));
  const n = { stuck: live.reduce((a, p) => a + p.stuck, 0), overdue: live.reduce((a, p) => a + p.late, 0), soon: live.reduce((a, p) => a + p.soon, 0), waiting: live.reduce((a, p) => a + p.wait, 0), check: m.issues.length };
  $("#stats").innerHTML = STATS.map(([k, l, c]) => `<button type="button" class="stat${n[k] ? "" : " zero"}" style="--c:var(${c})" data-a="${k}" aria-pressed="${S.alert === k}"><span class="k"><i></i>${esc(l)}</span><span class="v">${n[k]}</span></button>`).join("");
  const sy = window.scrollY;
  if (S.view === "weekly" && PERSONAL) S.view = "proj";
  if (S.view === "proj") viewProj(m, live); else if (S.view === "kanban") viewKanban(m); else if (S.view === "gantt") viewGantt(m); else if (S.view === "weekly") viewWeekly(m); else viewTable(m);
  $("#vtitle").textContent = { proj: "Projects", kanban: "Board", table: "Table", gantt: "Gantt", weekly: "Weekly · " + isoWeek(today) }[S.view] || "";
  const isP = S.view === "proj"; $("#content").classList.toggle("norail", !isP || PERSONAL); $("#rail").hidden = !isP || PERSONAL; $("#ptop").hidden = !(isP && PERSONAL); $("#today").hidden = !isP || PERSONAL; $("#stats").hidden = PERSONAL || isP || S.view === "weekly";
  if (isP) { if (!PERSONAL) renderPlan(m, n); renderRail(m); }
  placeQT(); renderQT(m, isP);
  fmtDates();
  window.scrollTo(0, sy);
  const ck = $("#checks");
  if (m.issues.length) { const was = ck.open; ck.hidden = false; ck.innerHTML = `<summary>Data issues (${m.issues.length})</summary><ul class="iss">` + m.issues.map(i => { const ref = String(i.ref || "").trim(), tk = /^T\d+$/.test(ref) ? m.tById[ref] : null, pid = /^P\d+$/.test(ref) ? ref : tk ? tk.pid : "", pn = pid ? m.pName[pid] || "" : "";
      return `<li><span class="a">${esc(i.sheet)}</span><span class="iref">${esc(ref)}</span><span class="iwhat"><b>${esc(i.name)}</b>${tk && pn ? `<span class="ipj">所屬專案：${esc(pid)} ${esc(pn)}</span>` : ""}<span class="iw">${esc(i.what)}</span></span>${pid ? `<button type="button" class="btn sm" data-goto="${esc(pid)}"${tk ? ` data-gotask="${esc(ref)}"` : ""}>Go</button>` : "<span></span>"}</li>`; }).join("") + `</ul>`; ck.open = was; } else ck.hidden = true;
  const st = Object.values(S.stamp).filter(Boolean);
  if (st.length) { const t = new Date(Math.min(...st)); $("#updated").textContent = "Updated " + t.getHours() + ":" + String(t.getMinutes()).padStart(2, "0"); }
}

/* ---------- 專案 ---------- */
function viewProj(m, live) {
  $("#tools").innerHTML = `<div class="seg" role="group" aria-label="專案狀態">${[["active", "Active"], ["done", "Done"], ["all", "All"]].map(([k, l]) => `<button type="button" data-f="${k}" aria-pressed="${!S.alert && S.filter === k}">${l}</button>`).join("")}</div><button type="button" class="btn dark sm" data-edit="new:p" style="margin-left:4px">+ New project</button>${S.open.size ? `<button type="button" class="btn sm" data-collapseall>Collapse all</button>` : ""}<span class="hint" id="hint"></span>`;
  let list = (S.alert && S.alert !== "check" ? live.filter(p => p.flags[S.alert]) : m.P.filter(p => qn() || S.filter === "all" ? true : S.filter === "done" ? !OPEN(p.status) : OPEN(p.status))).filter(p => pMatch(p, m) && !p.inbox);
  const rank = p => p.flags.stuck ? 0 : p.flags.overdue ? 1 : p.flags.waiting ? 2 : p.flags.soon ? 3 : OPEN(p.status) ? 4 : 5;
  list.sort((a, b) => rank(a) - rank(b) || ((a.due ? +a.due : 9e15) - (b.due ? +b.due : 9e15)));
  $("#hint").textContent = S.alert && S.alert !== "check" ? "篩選：" + STATS.find(s => s[0] === S.alert)[1] + " · 再點一次取消" : list.length + " 個專案";
  $("#view").innerHTML = `<div class="plist">${"new:p" in S.forms ? newProjForm(m) : ""}${list.length ? list.map(p => pCard(p, m)).join("") : `<p class="empty">沒有符合的專案。</p>`}</div>`;
}
function hdrColor(p, m) {
  const mode = S.hdr || "single", H = i => `var(--h${(i % 8) + 1})`;
  if (mode === "single") return "var(--hdr)";
  if (mode === "status") return SCOL[p.status] || "var(--todo)";
  if (mode === "prio") return p.prio === "高" ? "var(--h4)" : p.prio === "低" ? "var(--h5)" : "var(--h2)";
  if (mode === "project") return H(m.P.indexOf(p));
  const topics = [...new Set(["TEM", "Proposal", "Seminar", "SOP", "ISO", ...m.P.map(x => x.topic).filter(Boolean)])];
  return p.topic ? H(topics.indexOf(p.topic)) : "var(--todo)";
}
function pCard(p, m) {
  const open = S.open.has(p.id), d = dueTxt(p.due, p.status), b = [];
  if (p.stuck) b.push(`<span class="bd r">卡住 ${p.stuck}</span>`);
  if (p.late) b.push(`<span class="bd r">逾期 ${p.late}</span>`);
  if (p.wait) b.push(`<span class="bd o">等待 ${p.wait}${p.longWait ? " · 久候" : ""}</span>`);
  if (!p.late && p.soon) b.push(`<span class="bd b">將到期 ${p.soon}</span>`);
  const head = `<button type="button" class="ch" data-open="${esc(p.id)}" aria-expanded="${open}" style="--pc:${hdrColor(p, m)}">
    <span class="ct">${stEl(p.status)}${p.topic ? `<span class="tag">${esc(p.topic)}</span>` : ""}<span class="nm">${esc(p.name)}</span><span class="pid">${esc(p.id)}</span><svg class="chev" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
    <span class="ci"><span class="nx">${p.next ? `<b>下一步</b>${esc(p.next)}` : `<span class="empty">沒有未完成的任務</span>`}</span>
    <span class="pg">${trk(p.prog)}${pct(p.prog)}</span>
    <span class="du${d.late ? " late" : ""}">${esc(d.t)}<small>${esc(d.sub)}</small></span>
    <span class="bds">${b.join("")}</span></span></button>`;
  const pcv = ` style="--pc:${hdrColor(p, m)}"`;
  if (!open) return `<article class="card"${pcv}>${head}</article>`;
  return `<article class="card open"${pcv}>${head}<div class="cb">${pLeft(p)}${pRight(p, m)}</div><button type="button" class="cfoot" data-open="${esc(p.id)}" aria-label="收合 ${esc(p.name)}">Collapse <span aria-hidden="true">▲</span></button></article>`;
}
function textEditor(k, val, ph, cls) {
  const editing = k in S.forms;
  if (!editing) return `<div class="${cls || "txt"}${val ? "" : " ph"}" data-edit="${esc(k)}" title="點一下編輯" style="cursor:text">${val ? esc(val) : `<span class="empty">${esc(ph)}</span>`}</div>`;
  return `<textarea class="f" data-k="${esc(k)}" aria-label="${esc(ph)}">${esc(draft(k, val))}</textarea><div class="edrow"><button type="button" class="btn sm" data-cancel="${esc(k)}">Cancel</button><button type="button" class="btn sm dark" data-save="${esc(k)}">Save</button></div>`;
}
function pLeft(p) {
  const fold = /^https?:\/\//.test(p.folder) ? `<a class="btn dark" href="${esc(p.folder)}" target="_blank" rel="noopener">Open Drive folder</a>` : `<span class="btn dis" title="到專案總表最右欄貼上資料夾連結">No Drive folder</span>`;
  return `<section>
    <div class="blk">${("p:" + p.id + ":goal") in S.forms ? `<h3>目標／驗收標準</h3>${textEditor("p:" + p.id + ":goal", p.goal, "目標／驗收標準", "goal")}` : `<div class="goalline" data-edit="p:${esc(p.id)}:goal" title="${esc(p.goal)}（點一下編輯）"><b>目標</b><span class="gt">${p.goal ? esc(p.goal) : `<span class="empty">點一下填寫目標／驗收標準</span>`}</span></div>`}</div>
    <div class="blk"><h3>專案設定</h3><div class="grid2">
      <div class="fld wide pname-f"><span>專案名稱</span>${textEditor("p:" + p.id + ":name", p.name, "點一下輸入專案名稱", "txt pname")}</div>
      <label class="fld"><span>狀態</span><select class="f" data-set="p:${esc(p.id)}:status">${opts(ST_P, p.status, p.status ? "" : "未設")}</select></label>
      <label class="fld"><span>開始日</span><button type="button" class="f dbtn" data-dp="set" data-dpkey="p:${esc(p.id)}:start" data-val="${iso(p.start)}"></button></label>
      <label class="fld"><span>期限</span><button type="button" class="f dbtn" data-dp="set" data-dpkey="p:${esc(p.id)}:due" data-val="${iso(p.due)}"></button></label>
      <div class="fld"><span>${PERSONAL ? "分類／類型" : "週報主題／類型"}</span><div class="ro">${esc([p.topic, p.type].filter(Boolean).join("／") || "—")}</div></div>
      <div class="fld wo"><span>機台／客戶</span><div class="ro">${esc([p.machine, p.client].filter(Boolean).join("／") || "—")}</div></div>
      <div class="fld wo"><span>協作者</span><div class="ro">${esc(p.collab || "—")}</div></div>
      <div class="fld"><span>完成日</span><div class="ro">${p.done ? md(p.done) : "—"}</div></div>
    </div></div>
    <div class="blk"><h3>備註</h3>${textEditor("p:" + p.id + ":notes", p.notes, "點一下新增備註")}</div>
    <div class="blk acts">${fold}<a class="btn" href="${SHEET_URL}#gid=${GID.p}&range=A${p.row}" target="_blank" rel="noopener">Open in sheet</a></div>
  </section>`;
}
function wkBtn(x) { if (x.src !== "溝通" || PERSONAL) return ""; return `<button type="button" class="btn link del wkb${x.wk ? " on" : ""}" style="margin-left:0" data-wk="${x.row}" data-text="${esc(String(x.text).slice(0, 40))}" aria-pressed="${!!x.wk}" title="${x.wk ? "已列入週報，點一下取消" : "點一下列入週報（Status／History）"}">${x.wk ? "✓ Weekly" : "+ Weekly"}</button>`; }
function feditBtn(x) { const key = (x.src === "工作" ? "l" : "c") + ":" + x.row; return `<button type="button" class="btn link del" data-fedit="${key}" style="margin-left:0">Edit</button>`; }
function feedEditForm(x) {
  const key = (x.src === "工作" ? "l" : "c") + ":" + x.row, k = "fe:" + key, dv = (f, d) => esc(draft(k + ":" + f, d));
  const ws = draft(k + ":wait", x.waiting ? "是" : x.replied ? "否" : "");
  return `<li class="${x.src === "溝通" ? "c" : ""}"><div class="addf" style="margin-top:2px">
    <div class="row"><button type="button" class="f dbtn" data-dp="k" data-dpkey="${k}:date" data-val="${dv("date", x.date ? iso(x.date) : "")}" aria-label="date"></button>${x.src === "溝通" ? `<input class="f" data-k="${k}:contact" placeholder="聯絡人" value="${dv("contact", x.contact || "")}">` : ""}</div>
    <textarea class="f" data-k="${k}:text">${dv("text", x.text)}</textarea>
    ${x.src === "溝通" ? `<div class="row"><select class="f" data-k="${k}:wait">${[["是", "等待回覆中"], ["否", "已回覆"], ["", "不需回覆"]].map(([v, l]) => `<option value="${v}"${ws === v ? " selected" : ""}>${l}</option>`).join("")}</select><button type="button" class="f dbtn" data-dp="k" data-dpkey="${k}:follow" data-val="${dv("follow", x.follow ? iso(x.follow) : "")}" aria-label="follow-up"></button></div>` : ""}
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn sm" data-cancel="${k}">Cancel</button><button type="button" class="btn sm dark" data-fsave="${key}" data-text="${esc(String(x.text).slice(0, 40))}">Save</button></div></div></li>`;
}
function delBtn(x) { const key = (x.src === "工作" ? "l" : "c") + ":" + x.row, on = S.confirmDel === key; return `<button type="button" class="btn link del${on ? " on" : ""}" data-del="${key}" data-text="${esc(String(x.text).slice(0, 40))}">${on ? "Confirm delete" : "Delete"}</button>`; }
function feedLi(x, m, showTarget) {
  if (("fe:" + (x.src === "工作" ? "l" : "c") + ":" + x.row) in S.forms) return feedEditForm(x);
  const w = x.src === "溝通" && x.waiting, tgt = showTarget && x.target.startsWith("T") && m.tById[x.target] ? x.target + " " + m.tById[x.target].content : "";
  const due = x.src === "溝通" && !x.replied && x.follow && days(x.follow) <= 0, dt = esc(x.text.slice(0, 40));
  const fb = due ? `<button type="button" class="btn sm fbtn" data-fdone="${x.row}" data-text="${dt}" title="清除追蹤日，不再提醒">Done</button><button type="button" class="btn sm fbtn" data-fsnooze="${x.row}" data-text="${dt}" title="追蹤日改成 7 天後">+7d</button>` : "";
  const wn = w ? `<div class="wn">等待回覆${x.waited != null ? " · 已等 " + x.waited + " 天" : ""}${x.follow ? ` · <span class="${due ? "fdue" : ""}">追蹤日 ${md(x.follow)}${due && days(x.follow) < 0 ? "（已過）" : ""}</span>` : ""}<button type="button" class="btn sm" data-replied="${x.row}" data-text="${dt}">Mark replied</button>${fb}</div>` : (x.src === "溝通" && !x.replied && x.follow ? `<div class="sub${due ? " fsub" : ""}"><span class="${due ? "fdue" : ""}">追蹤日 ${md(x.follow)}${due && days(x.follow) < 0 ? "（已過）" : due ? "（今天）" : ""}</span>${fb}</div>` : "");
  return `<li class="${x.src === "溝通" ? "c" : ""}${w ? " w" : ""}"><div class="when">${x.date ? md(x.date) : "未填日期"}<span class="src">${x.src}</span>${x.contact ? esc(x.contact) : ""}<span style="margin-left:auto;display:inline-flex;gap:10px">${wkBtn(x)}${feditBtn(x)}${delBtn(x).replace(' class="btn link del', ' style="margin-left:0" class="btn link del')}</span></div><div class="tx">${esc(x.text)}</div>${tgt ? `<div class="sub">${esc(tgt)}</div>` : ""}${wn}</li>`;
}
function taskLogForm(t) {
  const k = "new:tl:" + t.id, kind = draft(k + ":kind", "l"), dv = (f, d) => esc(draft(k + ":" + f, d));
  return `<div class="tlf"><div class="row"><span class="seg2" role="group" aria-label="type"><button type="button" data-tlkind="${esc(t.id)}:l" aria-pressed="${kind === "l"}">Work log</button><button type="button" data-tlkind="${esc(t.id)}:c" aria-pressed="${kind === "c"}">Communication</button></span><button type="button" class="f dbtn" data-dp="k" data-dpkey="${k}:date" data-val="${dv("date", TODAY)}" aria-label="date"></button></div>
    ${kind === "c" ? `<div class="row"><select class="f" data-k="${k}:type" aria-label="對象類型">${opts(CTYPES, draft(k + ":type", CTYPES[0]))}</select><input class="f" data-k="${k}:contact" placeholder="聯絡人" value="${dv("contact", "")}"></div>` : ""}
    <textarea class="f" data-k="${k}:text" placeholder="${kind === "c" ? "溝通內容摘要" : "做了什麼／進度"}">${dv("text", "")}</textarea>
    ${kind === "c" ? `<div class="row"><label style="display:flex;gap:6px;align-items:center;font-size:13px;flex:0 0 auto"><input type="checkbox" data-k="${k}:wait"${draft(k + ":wait", false) ? " checked" : ""}>等待對方回覆</label><button type="button" class="f dbtn" data-dp="k" data-dpkey="${k}:follow" data-val="${dv("follow", "")}" aria-label="follow-up"></button></div>` : ""}
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn sm" data-cancel="${k}">Cancel</button><button type="button" class="btn sm dark" data-addtl="${esc(t.id)}">${kind === "c" ? "Add communication" : "Add log"}</button></div></div>`;
}
function taskLog(t, p, m) {
  const fe = p.feed.filter(x => x.target === t.id), open = S.taskFeed.has(t.id), last = fe[0];
  if (("new:tl:" + t.id) in S.forms) return `<div class="lg">${taskLogForm(t)}${fe.length ? `<div class="sub" style="font-size:11.5px;color:var(--muted)">過去紀錄（${fe.length}）</div><ul class="tl" style="max-height:220px;overflow:auto">${fe.map(x => feedLi(x, m, false)).join("")}</ul>` : ""}</div>`;
  const waits = fe.filter(x => x.src === "溝通" && x.waiting).length;
  const add = "";
  if (!fe.length) return `<div class="lg"><div class="acts"><span class="empty" style="font-size:12px">尚無紀錄，按上面的「＋ Log」新增</span></div></div>`;
  return `<div class="lg">${open ? `<ul class="tl">${fe.map(x => feedLi(x, m, false)).join("")}</ul>` : (("fe:" + (last.src === "工作" ? "l" : "c") + ":" + last.row) in S.forms ? `<ul class="tl">${feedEditForm(last)}</ul>` : `<div class="last${last.src === "溝通" && last.waiting ? " w" : ""}"><span class="dt">${last.date ? md(last.date) : "未填日期"} · ${last.src}</span><span class="tx2">${esc(last.text)}</span><span style="margin-left:auto;display:inline-flex;gap:10px;flex:none">${wkBtn(last)}${feditBtn(last)}${delBtn(last).replace(' class="btn link del', ' style="margin-left:0" class="btn link del')}</span></div>`)}
    <div class="acts">${fe.length > 1 || (last.src === "溝通" && last.waiting) ? `<button type="button" class="btn link" style="font-size:12px" data-taskfeed="${esc(t.id)}">${open ? "Hide logs" : "All " + fe.length + " logs"}</button>` : ""}${waits ? `<span class="bd o">等待回覆 ${waits}</span>` : ""}${add}</div></div>`;
}
function tdelBtn(t, p) { const on = S.confirmTDel === t.id, n = p ? p.feed.filter(x => x.target === t.id).length : 0; return `<button type="button" class="btn link tdel${on ? " on" : ""}" data-tdel="${esc(t.id)}" title="清空這列任務；若只是不做了，建議把狀態改成「取消」">${on ? (n ? `Delete with ${n} log(s)?` : "Confirm delete") : "Delete"}</button>`; }
const MICO = {
  edit: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16h3l8.2-8.2a1.8 1.8 0 0 0 0-2.6l-.4-.4a1.8 1.8 0 0 0-2.6 0L4 13v3zM11.2 5.8l3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  log: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4.5v11M4.5 10h11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  del: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 6h11M8 6V4.4h4V6M6 6l.6 9.2a1 1 0 0 0 1 .9h4.8a1 1 0 0 0 1-.9L14 6M8.5 9v4M11.5 9v4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
function taskActs(t, p, tnk, tnEd) {
  const on = S.confirmTDel === t.id, n = p ? p.feed.filter(x => x.target === t.id).length : 0;
  const lab = on ? (n ? `Delete with ${n} log(s)?` : "Confirm delete") : "Delete";
  return `<span class="tacts">${tnEd ? "" : `<button type="button" class="tib tn-e" data-edit="${esc(tnk)}" aria-label="Edit name" title="Edit name">${MICO.edit}</button>`}${("new:tl:" + t.id) in S.forms ? "" : `<button type="button" class="tib hlog" data-logfor="${esc(t.id)}" aria-label="Add log" title="Add log">${MICO.log}</button>`}<button type="button" class="tib tdel${on ? " on" : ""}" data-tdel="${esc(t.id)}" aria-label="${lab}" title="${on ? lab : "清空這列任務；若只是不做了，建議把狀態改成「取消」"}">${MICO.del}${on ? `<span class="tib-t">${lab}</span>` : ""}</button></span>`;
}
function taskItem(t, p, m) {
  if (!S.tOpen.has(t.id) && !Object.keys(S.forms).some(k => k.includes(t.id))) {
    const d0 = dueTxt(t.due, t.status), last = p.feed.find(x => x.target === t.id), wait = p.feed.some(x => x.target === t.id && x.src === "溝通" && x.waiting);
    return `<div class="ti tc${OPEN(t.status) ? "" : " dim"}" style="--c:${SCOL[t.status] || "var(--todo)"}"><button type="button" class="trow" data-topen="${esc(t.id)}" aria-expanded="false">
      <span class="tst">${esc(t.status || "未設")}</span><span class="tnm">${esc(t.content)}</span>
      <span class="tmeta">${wait ? `<span class="twait">等待回覆</span>` : ""}${t.prog != null && OPEN(t.status) ? `<span>${Math.round((t.prog || 0) * 100)}%</span>` : ""}${t.due ? `<span class="${d0.late ? "late" : ""}">${esc(md(t.due))}</span>` : ""}</span>
      <span class="tchev" aria-hidden="true"><svg class="tchv" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>${last ? `<span class="tlast">${esc(md(last.date) || "")}　${esc(String(last.text || "").split("\n")[0])}</span>` : ""}</button></div>`;
  }
  const d = dueTxt(t.due, t.status), nk = "t:" + t.id + ":note", nOpen = S.noteOpen.has(t.id); const tnk = "t:" + t.id + ":content", tnEd = tnk in S.forms;
  const note = (nk in S.forms) ? textEditor(nk, t.note, "備註") : (t.note ? `<div class="nt">${esc(t.note)}</div><button type="button" class="btn link" data-edit="${esc(nk)}" style="font-size:12px;align-self:flex-start">Edit note</button>` : "");
  return `<div class="ti${OPEN(t.status) ? "" : " dim"}" style="--c:${SCOL[t.status] || "var(--todo)"}">
    <div class="h" data-thead="${esc(t.id)}" title="點一下空白處收合任務"><span class="tst">${esc(t.status || "未設")}</span><span class="n">${esc(t.content)}</span><span class="id">${esc(t.id)}${t.cat ? " · " + esc(t.cat) : ""}${t.collab ? " · " + esc(t.collab) : ""}</span>${taskActs(t, p, tnk, tnEd)}<button type="button" class="tcol" data-topen="${esc(t.id)}" aria-expanded="true" aria-label="收合任務"><svg class="tchv" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
    ${tnEd ? `<div class="tn-ed"><span class="tn-lb">任務名稱</span>${textEditor(tnk, t.content, "任務名稱", "txt")}</div>` : ""}
    <div class="ctl">
      <label>狀態<select class="f" data-set="t:${esc(t.id)}:status">${opts(ST_T, t.status, t.status ? "" : "未設")}</select></label>
      <label>進度<select class="f" data-set="t:${esc(t.id)}:prog">${pctOpts(t.progRaw)}</select></label>
      <label>開始<button type="button" class="f dbtn" data-dp="set" data-dpkey="t:${esc(t.id)}:start" data-val="${iso(t.start)}"></button></label>
      <label class="${d.late ? "late" : ""}">期限<button type="button" class="f dbtn" data-dp="set" data-dpkey="t:${esc(t.id)}:due" data-val="${iso(t.due)}"></button>${d.sub ? `<span>${esc(d.sub)}</span>` : ""}</label>
      <button type="button" class="btn link calbtn" data-calfor="${esc(t.id)}" title="在 Google 日曆建立有時間的行程，手機會準時提醒">${ICO.bell}Calendar</button>
    </div>${note}${taskLog(t, p, m)}<button type="button" class="tfoot" data-topen="${esc(t.id)}" aria-label="收合 ${esc(t.content)}">Collapse <span aria-hidden="true">▲</span></button></div>`;
}
function pRight(p, m) {
  const ts = p.tasks.slice().sort((a, b) => (OPEN(a.status) ? 0 : 1) - (OPEN(b.status) ? 0 : 1) || ((a.due ? +a.due : 9e15) - (b.due ? +b.due : 9e15)));
  const fk = "new:t:" + p.id, lk = "new:l:" + p.id, ck = "new:c:" + p.id;
  const targets = `<option value="${esc(p.label)}">${esc(p.name)}（專案）</option>` + p.tasks.filter(t => OPEN(t.status)).map(t => `<option value="${esc(tLabel(t))}">${esc(t.id)} ${esc(String(t.content).slice(0, 24))}</option>`).join("");
  const addT = fk in S.forms ? `<div class="addf addt"><div class="addt-hd">${ICO.plus || "＋"}<b>新增任務</b><span class="addt-meta">進度 0%・開始日 ${esc(md(today))}</span></div><input class="f addt-in" data-k="${fk}:content" placeholder="要做什麼？按 Enter 加入" enterkeyhint="done" value="${esc(draft(fk + ":content", ""))}" aria-label="任務內容">
      <div class="row"><select class="f" data-k="${fk}:cat" aria-label="類別">${opts(CATS, draft(fk + ":cat", ""), "類別")}</select><button type="button" class="f dbtn" data-dp="k" data-dpkey="${fk}:due" data-val="${esc(draft(fk + ":due", ""))}" aria-label="期限"></button><button type="button" class="btn sm" data-cancel="${fk}">Cancel</button><button type="button" class="btn sm dark" data-addtask="${esc(p.id)}">加入任務</button></div></div>`
    : `<button type="button" class="addt-btn" data-edit="${fk}"><span class="addt-plus" aria-hidden="true">＋</span>新增任務<span class="addt-hint">到 ${esc(p.name)}</span></button>`;
  const addL = lk in S.forms ? `<div class="addf"><div class="row"><button type="button" class="f dbtn" data-dp="k" data-dpkey="${lk}:date" data-val="${esc(draft(lk + ":date", TODAY))}" aria-label="日期"></button><select class="f" data-k="${lk}:target" aria-label="對象">${targets.replace(`value="${esc(draft(lk + ":target", ""))}"`, `value="${esc(draft(lk + ":target", ""))}" selected`)}</select></div>
      <textarea class="f" data-k="${lk}:text" placeholder="今天做了什麼／進度" aria-label="內容">${esc(draft(lk + ":text", ""))}</textarea>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn sm" data-cancel="${lk}">Cancel</button><button type="button" class="btn sm dark" data-addlog="${esc(p.id)}">Add log</button></div></div>` : "";
  const addC = ck in S.forms ? `<div class="addf"><div class="row"><button type="button" class="f dbtn" data-dp="k" data-dpkey="${ck}:date" data-val="${esc(draft(ck + ":date", TODAY))}" aria-label="日期"></button><select class="f" data-k="${ck}:target" aria-label="對象">${targets.replace(`value="${esc(draft(ck + ":target", ""))}"`, `value="${esc(draft(ck + ":target", ""))}" selected`)}</select></div>
      <div class="row"><select class="f" data-k="${ck}:type" aria-label="對象類型">${opts(CTYPES, draft(ck + ":type", CTYPES[0]))}</select><input class="f" data-k="${ck}:contact" placeholder="聯絡人" value="${esc(draft(ck + ":contact", ""))}" aria-label="聯絡人"></div>
      <textarea class="f" data-k="${ck}:text" placeholder="內容摘要" aria-label="內容摘要">${esc(draft(ck + ":text", ""))}</textarea>
      <div class="row"><label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" data-k="${ck}:wait"${draft(ck + ":wait", false) ? " checked" : ""}>等待對方回覆</label><label class="fld" style="flex:1 1 140px"><span>追蹤日</span><button type="button" class="f dbtn" data-dp="k" data-dpkey="${ck}:follow" data-val="${esc(draft(ck + ":follow", ""))}"></button></label></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn sm" data-cancel="${ck}">Cancel</button><button type="button" class="btn sm dark" data-addcomm="${esc(p.id)}">Add communication</button></div></div>` : "";
  const pf = p.feed.filter(x => !x.target.startsWith("T") || !m.tById[x.target] || m.tById[x.target].pid !== p.id);
  const all = S.feedAll.has(p.id), feed = all ? pf : pf.slice(0, 5);
  const fh = pf.length ? `<ul class="tl">` + feed.map(x => feedLi(x, m, true)).join("") + `</ul>` + (pf.length > 5 ? `<button type="button" class="btn link" data-feedall="${esc(p.id)}" style="font-size:12px">${all ? "Collapse" : "Show all " + pf.length}</button>` : "") : `<p class="empty">專案層級還沒有紀錄；任務的紀錄顯示在各任務底下。</p>`;
  return `<section>
    <div class="plog-top">${lk in S.forms ? "" : `<button type="button" class="btn sm" data-edit="${lk}">＋ 專案 Work log</button>`}${ck in S.forms ? "" : `<button type="button" class="btn sm" data-edit="${ck}">＋ 專案 Communication</button>`}</div>${addL}${addC}
    <div class="blk"><h3>任務 ${p.tasks.length}<span class="sp"></span></h3><div class="tasks">${ts.map(t => taskItem(t, p, m)).join("") || `<p class="empty">還沒有任務。</p>`}${addT}</div></div>
    <div class="blk"><h3>專案紀錄<span class="sp"></span></h3>${fh}</div>
  </section>`;
}

/* ---------- 今天要處理 ＋ 右欄 ---------- */
let CALW = { key: "", uns: [], data: {} };
const CALCOL = ["var(--pause)", "#039BE5", "#33B679", "#E67C73", "#F4511E", "#8E24AA", "#616161"];
function calShowList() { if (Array.isArray(S.calShow) && S.calShow.length) return S.calShow; let v = null; try { v = JSON.parse(localStorage.getItem("kb.calShow") || "null"); } catch (e) {} return Array.isArray(v) && v.length ? v : ["primary"]; }
const calNameOf = cid => cid === "primary" ? "主要日曆" : (((CM.all || []).find(c => c.id === cid) || {}).summary || cid);
function calMerge() {
  const out = [], raw = [], map = {};
  calShowList().forEach((cid, ci) => {
    const pl = CALW.data[cid]; if (!pl) return;
    if (pl.accessRole) CM.role[cid] = pl.accessRole;
    if (cid === "primary") { if (pl.defaultReminders) CM.defRem = pl.defaultReminders; if (pl.summary) CM.primary = pl.summary; }
    (pl.events || []).forEach(e => {
      if (e.status === "cancelled") return; e._cal = cid; raw.push(e); if (isRemEv(e)) return;
      const sd = e.start && (e.start.dateTime || e.start.date), ed = e.end && (e.end.dateTime || e.end.date); if (!sd) return;
      const allDay = !(e.start && e.start.dateTime), s0 = pDate(sd); if (!s0) return;
      const key = cid + "|" + e.id; map[key] = e;
      let n = 1; if (allDay && ed) { const e0 = pDate(ed); if (e0) n = Math.max(1, Math.min(31, Math.round((e0 - s0) / 864e5))); }
      const time = allDay ? "" : (() => { const dt = new Date(sd); return P2(dt.getHours()) + ":" + P2(dt.getMinutes()); })();
      const s1 = allDay ? s0 : (() => { const dt = new Date(sd); return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()); })();
      for (let i = 0; i < n; i++) out.push({ d: addD(s1, i), kind: "cal", text: (time ? time + " " : "") + (e.summary || "（無標題）"), link: e.htmlLink || "", loc: e.location || "", ev: key, cal: cid, col: CALCOL[ci % CALCOL.length] });
    });
  });
  S.calRaw = raw; S.cal = out; S.evMap = map;
}
function watchCal() {
  if (!MCP) return;
  const cm = S.calM || new Date(today.getFullYear(), today.getMonth(), 1);
  const a = addD(cm < today ? cm : today, -7), endM = new Date(cm.getFullYear(), cm.getMonth() + 1, 0), b = addD(endM > addD(today, 15) ? endM : addD(today, 15), 7);
  const shows = calShowList(), key = iso(a) + "_" + iso(b) + "_" + shows.join(","); if (CALW.key === key) return;
  CALW.uns.forEach(u => { try { u(); } catch (e) {} }); CALW.uns = []; CALW.key = key; CALW.data = {};
  shows.forEach(cid => {
    const args = { startTime: iso(a) + "T00:00:00", endTime: iso(b) + "T00:00:00", orderBy: "startTime", pageSize: 250 }; if (cid !== "primary") args.calendarId = cid;
    CALW.uns.push(MCP.watchTool("Google Calendar", "list_events", args, ev => {
      if (ev.type === "data") { CALW.data[cid] = ev.result.payload || {}; if (cid === "primary" || !S.calErr) S.calErr = null; calMerge(); }
      else if (cid !== "primary") { if (!CALW.warned) CALW.warned = {}; if (!CALW.warned[cid]) { CALW.warned[cid] = 1; toast("讀不到「" + calNameOf(cid) + "」的行程", true); } }
      else if (cid === "primary") { S.calErr = ev.error && ev.error.code; if (["needs_reauth", "server_not_connected", "not_in_manifest", "approval_required", "blocked_by_policy", "selection_required"].includes(S.calErr)) { S.cal = []; S.evMap = {}; } }
      render();
    }, { cache: { staleTime: 60000 }, refetchInterval: 300000 }));
  });
}
function calPickHTML() {
  if (!CM.all) { loadCalMeta(); return `<div class="calpk"><p class="cp-hint">讀取你的日曆清單中…</p></div>`; }
  const on = calShowList(), ids = [["primary", "主要日曆" + (CM.primary ? "・" + CM.primary : "")], ...CM.all.filter(c => !c.primary && c.id !== CM.primary && c.id !== ((CALW.data.primary || {}).summary)).map(c => [c.id, c.summary || c.id])];
  return `<div class="calpk" role="group" aria-label="要顯示的日曆">${ids.map(([id, nm], i) => `<label><input type="checkbox" data-calshow="${esc(id)}"${on.includes(id) ? " checked" : ""}><i style="background:${on.includes(id) ? CALCOL[on.indexOf(id) % CALCOL.length] : "var(--line-2)"}"></i><span>${esc(nm)}</span></label>`).join("")}</div>`;
}
function dayEvents(m) {
  const ev = (S.cal || []).slice();
  m.P.filter(p => LIVE(p.status) && p.due).forEach(p => ev.push({ d: p.due, kind: "due", text: p.name + "（專案期限）", pid: p.id }));
  m.T.filter(t => LIVE(t.status) && t.due).forEach(t => ev.push({ d: t.due, kind: "due", text: t.content, pid: t.pid, tid: t.id }));
  m.C.filter(c => !c.replied && c.follow).forEach(c => ev.push({ d: c.follow, kind: "follow", text: (c.contact ? c.contact + "：" : "") + c.text, pid: c.pid, tid: /^T\d+$/.test(c.target) ? c.target : "", frow: "c:" + c.row }));
  return ev;
}
const MYN = () => (typeof MYNAME !== "undefined" ? MYNAME : "") || "";
const greet = () => { const h = new Date().getHours(); return h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
const WD = "日一二三四五六";
function planList(m) {
  const pl = m.T.filter(t => t.plan && ((LIVE(t.status) && days(t.plan) <= 0) || (t.status === "完成" && t.done && days(t.done) === 0 && days(t.plan) <= 0)));
  return pl.sort((a, b) => (a.status === "完成") - (b.status === "完成") || (a.due ? +a.due : 9e15) - (b.due ? +b.due : 9e15) || a.row - b.row);
}
const SUGG = [["t", "Tasks"], ["f", "Follow-up"], ["s", "Schedule"]];
function planSuggest(m) {
  const it = [], seen = new Set(), planned = t => t.plan && days(t.plan) <= 0;
  m.P.forEach(p => { if (!OPEN(p.status) || p.inbox) return;
    if (LIVE(p.status) && p.due && days(p.due) <= 0) it.push({ o: 1, k: days(p.due) < 0 ? "逾期 " + -days(p.due) + " 天" : "今天到期", c: days(p.due) < 0 ? "r" : "t", tx: p.name + "（專案期限）", pid: p.id });
    p.tasks.forEach(t => { if (!LIVE(t.status) || planned(t)) return;
      let o = null, k = "", c = "t";
      if (t.status === "卡住") { o = 0; k = "卡住"; c = "r"; }
      else if (t.due && days(t.due) < 0) { o = 1; k = "逾期 " + -days(t.due) + " 天"; c = "r"; }
      else if (t.due && days(t.due) === 0) { o = 2; k = "今天到期"; }
      else if (t.due && days(t.due) <= 2) { o = 5; k = days(t.due) === 1 ? "明天到期" : "後天到期"; }
      else if (t.status === "進行中" && !t.due) { o = 7; k = "進行中"; c = "g"; }
      if (o !== null && !seen.has(t.id)) { seen.add(t.id); it.push({ o, k, c, tx: t.content, pid: p.id, tid: t.id, plan: true }); }
    });
  });
  m.C.forEach(c => { if (c.replied) return; const ct = /^T\d+$/.test(c.target) ? c.target : "", fr = "c:" + c.row;
    if (c.follow && days(c.follow) <= 0) it.push({ o: 3, k: days(c.follow) < 0 ? "追蹤日已過" : "今天追蹤", c: "y", tx: (c.contact ? c.contact + "：" : "") + c.text, pid: c.pid, tid: ct, frow: fr, crow: c.row, ctext: c.text.slice(0, 40) });
    else if (c.waiting && !c.follow && (c.waited ?? 0) > LONG_WAIT) it.push({ o: 4, k: "久候 " + c.waited + " 天", c: "y", tx: (c.contact ? c.contact + "：" : "") + c.text, pid: c.pid, tid: ct, frow: fr });
  });
  (S.cal || []).filter(e => iso(e.d) === TODAY).forEach(e => it.push({ o: 6, k: "今天行程", c: "p", tx: e.text, link: e.link, ev: e.ev }));
  return it.sort((a, b) => a.o - b.o);
}
const tInbox = (m, t) => { const p = m.P.find(x => x.id === t.pid); return !!(p && p.inbox); };
function tdAddHTML(m) {
  if (!m.P.some(p => p.inbox)) return `<p class="pl-empty">要直接輸入今天的待辦，需要一個放零碎事項的清單。</p><button type="button" class="btn sm dark" data-qtsetup style="margin-bottom:8px">Set up Today list</button>`;
  return `<div class="td-add"><input class="td-in" id="tdIn" data-k="td:text" value="${esc(S.drafts["td:text"] || "")}" placeholder="今天要做什麼？按 Enter 加入（可加 #專案、明天、週五）" autocomplete="off" enterkeyhint="done" aria-label="新增今天的待辦"><button type="button" class="qt-go" data-tdadd aria-label="加入 Today" title="加入 Today">${ICO.up}</button></div>`;
}
function tdAdd() {
  const m = S.m, text = (S.drafts["td:text"] || "").trim(), ib = m && m.P.find(p => p.inbox);
  if (!ib || !MCP) return; if (!text) { $("#tdIn") && $("#tdIn").focus(); return; }
  const q = qaParse(text, m), hit = /[#＃]\S/.test(text) && q.pid && m.P.find(x => x.id === q.pid && !x.inbox), pr = hit || ib, tg = /[#＃]\S+/.exec(text), content = ((q.content + (!hit && tg ? " " + tg[0] : "")).trim()) || text, due = q.due ? iso(q.due) : "";
  const vals = [pr.label, null, content, null, null, "待開始", "0%", TODAY, due || null];
  localAppend("t", [1, 3], row => ["T" + String(row - 1).padStart(3, "0"), pr.label, pr.name, content, "", "", "待開始", "0%", TODAY, due, "", "", "", 0, "", TODAY]);
  delete S.drafts["td:text"]; render(true); const ti = $("#tdIn"); if (ti) ti.focus();
  bg(KT, async () => { const row = await appendRow("t", "B", "J", vals, [1, 3]); await put(`'任務細項'!P${row}`, [[TODAY]]); }, "已加入 Today：" + content);
}
function weekLogs(m) { const mon = addD(today, -((today.getDay() + 6) % 7)); let n = 0; m.P.forEach(p => p.feed.forEach(x => { if (x.src === "工作" && x.date && x.date >= mon) n++; })); return n; }
function renderPlan(m, n) {
  const el = $("#today"); el.className = "plan"; el.hidden = false;
  const sug = planSuggest(m), all = S.sugAll, shown = all ? sug : sug.slice(0, 7);
  const W = wkRows(m), N = wkSum(W), miss = W.filter(r => r.cat === "todo"), quiet = W.filter(r => r.cat === "wait" || r.cat === "skip"), hot = wkUrgent();
  const tile = (attr, lab, v, cls, sub) => `<button type="button" class="tile ${cls}" ${attr}><span class="tl-k">${lab}</span><span class="tl-v">${v}</span><span class="tl-s">${sub}</span><span class="tl-ar" aria-hidden="true"><svg viewBox="0 0 20 20" focusable="false"><path d="M6.5 13.5l7-7M7.5 6.5h6v6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>`;
  const tdl = planList(m);
  const todayItem = t => { const dn = t.status === "完成"; return `<li class="pi${dn ? " done" : ""}"><button type="button" class="qt-ck" data-planck="${esc(t.id)}" aria-label="${dn ? "Reopen" : "Done"}" title="${dn ? "Reopen" : "Done"}">${ICO.ck}</button><div class="pi-main"><button type="button" class="pi-tx" data-goto="${esc(t.pid)}" data-gotask="${esc(t.id)}">${esc(t.content)}</button><div class="pi-meta">${tInbox(m, t) ? "" : `<span class="sg-pj">${esc(m.pName[t.pid] || "")}</span>`}${t.due && !dn ? `<span class="kd ${days(t.due) < 0 ? "r" : "t"}">${days(t.due) < 0 ? "逾期 " + -days(t.due) + " 天" : days(t.due) === 0 ? "今天到期" : "期限 " + esc(md(t.due))}</span>` : ""}</div></div><button type="button" class="pi-x" data-unplan="${esc(t.id)}" aria-label="Remove from Today" title="Remove from Today">${ICO.x}</button></li>`; };
  const qp = qaParse(S.drafts["qa:text"] || "", m);
  const sg = x => x.link !== undefined
    ? `<li class="sg"><span class="kd ${x.c}">${esc(x.k)}</span>${x.ev ? `<button type="button" class="sg-tx" data-evedit="${esc(x.ev)}">${esc(x.tx)}</button>` : `<a class="sg-tx" ${x.link ? `href="${esc(x.link)}" target="_blank" rel="noopener"` : ""}>${esc(x.tx)}</a>`}<span class="sg-pj">Google 日曆</span><span></span></li>`
    : `<li class="sg"><span class="kd ${x.c}">${esc(x.k)}</span><button type="button" class="sg-tx" data-goto="${esc(x.pid)}" data-goupd="1" title="打開並新增進度"${x.tid ? ` data-gotask="${esc(x.tid)}"` : ""}${x.frow ? ` data-gofeed="${esc(x.frow)}"` : ""}>${esc(x.tx)}</button><span class="sg-pj">${esc(m.pName[x.pid] || "")}</span>${x.crow ? `<button type="button" class="btn sm sg-add" data-fdone="${x.crow}" data-text="${esc(x.ctext)}">Done</button>` : x.plan && x.tid ? `<button type="button" class="btn sm sg-add" data-planadd="${esc(x.tid)}" title="Add to Today">+ Today</button>` : "<span></span>"}</li>`;
  const cw = isoWeek(today);
  const wkItem = r => `<li class="wkc-li"><button type="button" class="wkc-i" data-wkgo="${esc(r.id)}"><span class="wkc-tx">${esc(r.desc)}</span><span class="wkc-pj">${r.kind === "T" ? esc(m.pName[r.pid] || "") : "專案"}・${r.wk ? "上次 " + esc(r.wk) : "沒有紀錄"}</span></button><button type="button" class="btn link wkc-skip" data-wkskip="${esc(r.id)}" title="這週不用寫，下週自動恢復">略過</button></li>`;
  const qItem = r => `<button type="button" class="wkc-q" data-wkgo="${esc(r.id)}">${esc(r.desc)}<small>${r.cat === "wait" ? "⏳ 等 " + esc(r.waitOn) : "略過"}</small></button>`;
  const seg = (k, v) => v ? `<span class="wkb ${k}" style="flex:${v}"></span>` : "";
  el.innerHTML = `<div class="plan-hd"><div><h2 class="hello">${greet()}${MYN() ? ", " + esc(MYN()) : ""}</h2><p class="hello-s">週${WD[today.getDay()]} ${md(today)} · ${cw}${N.done + N.todo ? " · 週報已寫 " + N.done + "/" + (N.done + N.todo) : ""}</p></div></div>
    <div class="qa${qp.err && (S.drafts["qa:text"] || "").trim() ? " bad" : ""}"><span class="qa-plus" aria-hidden="true">+</span><input class="qa-in" id="qaIn" data-k="qa:text" value="${esc(S.drafts["qa:text"] || "")}" placeholder="新增任務，例如：週五前回 供應商報價 #P002" autocomplete="off" enterkeyhint="done" aria-label="快速新增任務"><button type="button" class="qt-go" data-qaadd aria-label="加入">${ICO.up}</button></div>
    <div class="qa-prev" id="qaPrev">${qaPrevHTML(qp, S.drafts["qa:text"] || "")}</div>
    <div class="tiles">${tile('data-v="weekly"', "Weekly", `${N.done}<small>/${N.done + N.todo}</small>`, "tc1", N.todo ? "待寫 " + N.todo + " 項" : "本週都寫了")}${tile(`data-a="overdue" aria-pressed="${S.alert === "overdue"}"`, "Overdue", n.overdue, "tc2", "逾期的任務與專案")}${tile(`data-a="waiting" aria-pressed="${S.alert === "waiting"}"`, "Waiting", n.waiting, "tc3", "等待回覆／追蹤")}${tile('data-v="weekly"', "This week", weekLogs(m), "tc4", "本週工作紀錄")}</div>
    <div class="plan-cols"><div class="pl-left"><section class="pl-today"><h3>Today<span class="n">${tdl.length || ""}</span><span class="sp"></span><button type="button" class="btn link" data-planfocus>+ Add</button></h3>${tdAddHTML(m)}${tdl.length ? `<ul class="pl">${tdl.map(todayItem).join("")}</ul>` : `<p class="pl-empty">今天還沒排事情。在上面輸入就能加，或把任務排進來（任務項目的「+ Today」）。</p>`}</section>
      <section class="pl-sug"><h3>Needs attention<span class="n">${sug.length || ""}</span><span class="sp"></span>${sug.length > 7 ? `<button type="button" class="btn link" data-sugall>${all ? "Collapse" : "Show all"}</button>` : ""}</h3>${sug.length ? SUGG.map(g => { const xs = shown.filter(x => (x.o === 3 || x.o === 4 ? "f" : x.o === 6 ? "s" : "t") === g[0]); return xs.length ? `<div class="sgg"><h4 class="sgh">${g[1]}<span class="n">${xs.length}</span></h4><ul class="sgl">${xs.map(sg).join("")}</ul></div>` : ""; }).join("") : `<p class="pl-empty">沒有急事，很好。</p>`}</section></div>
      <section class="pl-wk${hot && miss.length ? " hot" : ""}"><h3>Weekly ${esc(cw)}<span class="n${hot && miss.length ? " warn" : " soft"}">${miss.length ? "待寫 " + miss.length : "✓"}</span><span class="sp"></span><button type="button" class="btn link" data-v="weekly">Open</button></h3>
        <div class="wkb-bar" role="img" aria-label="已寫 ${N.done}、待寫 ${N.todo}、等待中 ${N.wait}、略過 ${N.skip}">${seg("done", N.done)}${seg("todo", N.todo)}${seg("wait", N.wait + N.skip)}</div>
        <div class="wkb-lg"><span><i class="done"></i>已寫 ${N.done}</span><span><i class="todo"></i>待寫 ${N.todo}</span><span><i class="wait"></i>等待／略過 ${N.wait + N.skip}</span></div>
        ${miss.length ? `<p class="wkc-h">${hot ? "週報快交了，這些還沒寫：" : "這週還沒寫進度的（週四前不用急）："}</p><ul class="wkc">${miss.slice(0, 7).map(wkItem).join("")}</ul>${miss.length > 7 ? `<button type="button" class="btn link" data-v="weekly" style="margin-top:6px">還有 ${miss.length - 7} 項 →</button>` : ""}` : `<p class="pl-empty">需要寫的都寫了 ✓</p>`}
        ${quiet.length ? `<div class="wkc-qs"><span class="wkc-ql">等待中／略過</span>${quiet.map(qItem).join("")}</div>` : ""}</section></div>`;
}
const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 0, 天: 0 };
function qaParse(raw, m) {
  let txt = " " + String(raw || "") + " ", due = null, pid = "", plab = "";
  const tag = /[#＃](\S+)/.exec(txt);
  if (tag && m) { const q = tag[1].toLowerCase(), live = m.P.filter(p => OPEN(p.status) && !p.inbox);
    const hit = live.find(p => p.id.toLowerCase() === q) || live.find(p => p.name.toLowerCase().includes(q)) || live.find(p => (p.topic || "").toLowerCase() === q);
    if (hit) { pid = hit.id; plab = hit.name; } txt = txt.replace(tag[0], " "); }
  const set = (re, fn) => { if (due) return; const mm = re.exec(txt); if (mm) { due = fn(mm); txt = txt.replace(mm[0], " "); } };
  set(/大後天/, () => addD(today, 3)); set(/後天/, () => addD(today, 2)); set(/明天/, () => addD(today, 1)); set(/今天/, () => today);
  set(/(\d+)\s*天後/, x => addD(today, +x[1]));
  set(/下(?:週|周|星期|禮拜)([一二三四五六日天])(?:前)?/, x => { const wd = CN[x[1]], base = addD(today, 7 - ((today.getDay() + 6) % 7)); return addD(base, (wd + 6) % 7); });
  set(/(?:本|這)?(?:週|周|星期|禮拜)([一二三四五六日天])(?:前)?/, x => { const wd = CN[x[1]]; let d = (wd - today.getDay() + 7) % 7; return addD(today, d); });
  set(/(?:^|\s)(\d{1,2})\/(\d{1,2})(?:前)?(?=\s|$)/, x => { let d = new Date(today.getFullYear(), +x[1] - 1, +x[2]); if (days(d) < -60) d = new Date(today.getFullYear() + 1, +x[1] - 1, +x[2]); return d; });
  const content = txt.replace(/\s+/g, " ").trim();
  if (!pid && S.lastQA && m && m.P.some(p => p.id === S.lastQA && OPEN(p.status))) { pid = S.lastQA; plab = m.pName[pid] + "（上次的專案）"; }
  return { content, due, pid, plab, err: !content ? "請輸入任務內容" : !pid ? "加上 #專案編號或名稱，例如 #P002 或 #SOP" : "" };
}
function qaPrevHTML(q, raw) {
  if (!String(raw).trim()) return `<span class="qa-hint">支援：#專案（編號或名稱）、今天／明天／後天、週五、下週二、11/28、3天後</span>`;
  return `${q.err ? `<span class="qa-err">${esc(q.err)}</span>` : ""}${q.content ? `<span class="chip">${esc(q.content)}</span>` : ""}${q.pid ? `<span class="chip pj">${esc(q.pid)} ${esc(q.plab)}</span>` : ""}${q.due ? `<span class="chip t">期限 ${esc(md(q.due))}（週${WD[q.due.getDay()]}）</span>` : ""}${!q.err ? `<span class="qa-ok">按 Enter 新增任務</span>` : ""}`;
}
function qaAdd() {
  const m = S.m, raw = S.drafts["qa:text"] || "", q = qaParse(raw, m);
  if (q.err || !MCP) { const pv = $("#qaPrev"); if (pv) pv.innerHTML = qaPrevHTML(q, raw || " "); $("#qaIn") && $("#qaIn").focus(); return; }
  const p = m.P.find(x => x.id === q.pid), due = q.due ? iso(q.due) : "";
  const vals = [p.label, null, q.content, null, null, "待開始", "0%", TODAY, due || null];
  localAppend("t", [1, 3], row => ["T" + String(row - 1).padStart(3, "0"), p.label, p.name, q.content, "", "", "待開始", "0%", TODAY, due, "", "", "", 0, ""]);
  S.lastQA = q.pid; delete S.drafts["qa:text"]; render(true); const qi = $("#qaIn"); if (qi) qi.focus();
  bg(KT, () => appendRow("t", "B", "J", vals, [1, 3]), "已新增任務：" + q.content + "（" + p.name + "）");
}
/* ----- shutdown ----- */
function openShutdown() {
  const m = S.m; if (!m) return; const ids = new Set(planList(m).map(t => t.id));
  m.P.forEach(p => p.feed.forEach(x => { if (x.date && days(x.date) === 0 && /^T\d+$/.test(x.target) && m.tById[x.target]) ids.add(x.target); }));
  S.sd = { ids: [...ids], busy: false }; drawShutdown();
}
function drawShutdown() {
  let sc = document.getElementById("sdScrim"), el = document.getElementById("sdpop");
  if (!S.sd) { sc && sc.remove(); el && el.remove(); return; }
  if (!sc) { sc = document.createElement("div"); sc.id = "sdScrim"; sc.className = "cal-scrim"; document.body.appendChild(sc); }
  if (!el) { el = document.createElement("div"); el.id = "sdpop"; el.className = "calpop sdpop"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "收工"); document.body.appendChild(el); }
  const m = S.m, g = k => S.drafts["sd:" + k] || "";
  const todayLogs = id => m.P.flatMap(p => p.feed).filter(x => x.target === id && x.date && days(x.date) === 0);
  const items = S.sd.ids.map(id => m.tById[id]).filter(Boolean);
  el.innerHTML = `<div class="cp-hd">${ICO.moon}<b>收工｜今天做了什麼？</b></div>
    <p class="sd-sub">每個任務寫一句，按儲存後會變成今天的工作紀錄，週報的 Status 會自動帶到。不用寫的留空就好。</p>
    ${items.length ? `<div class="sd-list">${items.map(t => { const lg = todayLogs(t.id); return `<div class="sd-i"><div class="sd-h"><b>${esc(t.content)}</b><span class="chip pj">${esc(m.pName[t.pid] || "")}</span>${lg.length ? `<span class="chip ok">今天已記 ${lg.length} 筆</span>` : ""}</div>
      <textarea class="f" data-k="sd:${esc(t.id)}" rows="2" placeholder="例如：完成 200kV EELS alignment">${esc(g(t.id))}</textarea>
      ${t.status !== "完成" ? `<label class="sd-done"><input type="checkbox" data-k="sd:${esc(t.id)}:done"${S.drafts["sd:" + t.id + ":done"] ? " checked" : ""}> 這個任務完成了</label>` : `<span class="chip ok">已完成</span>`}</div>`; }).join("")}</div>`
      : `<p class="pl-empty">今天沒有規劃的任務，也還沒有紀錄。可以先關掉，在 Today 加任務後再收工。</p>`}
    <div class="cp-ft"><button type="button" class="btn sm" data-sdclose>Cancel</button><button type="button" class="btn sm dark" data-sdsave${S.sd.busy || !items.length ? " disabled" : ""}>Save</button></div>`;
}
function saveShutdown() {
  const m = S.m; if (!m || !S.sd) return; let n = 0, dn = 0;
  S.sd.ids.forEach(id => { const t = m.tById[id]; if (!t) return; const txt = (S.drafts["sd:" + id] || "").trim(), fin = !!S.drafts["sd:" + id + ":done"] && t.status !== "完成";
    if (txt) { const ts = nowTs(), vals = [TODAY, tLabel(t), txt]; localAppend("l", [0, 1, 2], [...vals, "", t.content, t.pid, ts]); bg(KL, () => appendRow("l", "A", "G", [...vals, null, null, null, ts], [0, 1, 2]), null); n++; }
    if (fin) { saveField("t:" + id + ":status", "完成"); dn++; }
    delete S.drafts["sd:" + id]; delete S.drafts["sd:" + id + ":done"]; });
  S.sd = null; drawShutdown(); render(true);
  const msg = n || dn ? `已記錄 ${n} 筆${dn ? "、完成 " + dn + " 個任務" : ""}，辛苦了` : "沒有填寫內容";
  if (n || dn) bg([], async () => {}, msg); else toast(msg);
}
/* ----- command palette ----- */
function cmdItems() {
  const m = S.m, A = [];
  const act = (label, sub, fn, kw = "") => A.push({ label, sub, fn, kw, kind: "act" });
  act("新增專案", "New project", () => { S.view = "proj"; S.forms["new:p"] = 1; render(true); const el = document.querySelector('[data-k^="new:p"]'); el && el.focus(); }, "new project add");
  if (!PERSONAL) { act("快速新增任務", "Quick add", () => { S.view = "proj"; render(true); const q = $("#qaIn"); q && q.focus(); }, "add task quick");
    act("匯出週報", "Export weekly (.xlsx)", () => { const b = $("#expWeekly"); b && b.click(); }, "export weekly report excel"); }
  [["proj", "Projects"], ["kanban", "Board"], ["table", "Table"], ["gantt", "Gantt"], ...(PERSONAL ? [] : [["weekly", "Weekly"]])].forEach(([v, l]) => act("切換到 " + l, "View", () => { S.view = v; persist(); render(true); }, "view " + l));
  if (typeof setSpace === "function" && document.querySelector("button[data-space]") && getComputedStyle(document.querySelector(".spaceseg")).display !== "none") act(PERSONAL ? "切換到 Work" : "切換到 Personal", "Space", () => setSpace(PERSONAL ? "work" : "personal"), "space switch work personal");
  act("新增日曆行程", "Google Calendar event", () => openEvent(S.calDay || ""), "calendar event meeting 行程 會議 日曆");
  act("深淺色切換", "Theme", () => { const b = $("#mMode"); b && b.click(); }, "dark light mode theme");
  if (m) { m.P.forEach(p => A.push({ label: p.name, sub: p.id + " · " + (p.status || ""), kind: "p", fn: () => goTo(p.id), kw: [p.id, p.topic, p.goal].join(" ") }));
    m.T.forEach(t => A.push({ label: t.content, sub: t.id + " · " + (m.pName[t.pid] || "") + " · " + (t.status || ""), kind: "t", fn: () => goTo(t.pid, t.id), kw: [t.id, t.note, t.cat].join(" "), dim: !OPEN(t.status) })); }
  return A;
}
function goTo(pid, tid) { const b = document.createElement("button"); b.dataset.goto = pid; if (tid) b.dataset.gotask = tid; b.style.display = "none"; document.body.appendChild(b); b.click(); b.remove(); }
function openCmd() { S.cmd = { q: "", i: 0 }; drawCmd(); const inp = $("#cmdIn"); inp && inp.focus(); }
function cmdFilter() { const q = S.cmd.q.trim().toLowerCase(), toks = q.split(/\s+/).filter(Boolean), all = cmdItems();
  if (!toks.length) return all.filter(x => x.kind === "act").concat(all.filter(x => x.kind === "p" && !x.sub.endsWith("完成") && !x.sub.endsWith("取消")).slice(0, 8));
  return all.filter(x => { const h = (x.label + " " + x.sub + " " + x.kw).toLowerCase(); return toks.every(t => h.includes(t)); }).sort((a, b) => (a.dim ? 1 : 0) - (b.dim ? 1 : 0)).slice(0, 40); }
function drawCmd() {
  let sc = document.getElementById("cmdScrim"), el = document.getElementById("cmdk");
  if (!S.cmd) { sc && sc.remove(); el && el.remove(); return; }
  if (!sc) { sc = document.createElement("div"); sc.id = "cmdScrim"; sc.className = "cal-scrim"; document.body.appendChild(sc); }
  if (!el) { el = document.createElement("div"); el.id = "cmdk"; el.className = "cmdk"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "搜尋與指令"); el.innerHTML = `<div class="cmd-in"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12.6 12.6L17 17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><input id="cmdIn" placeholder="搜尋專案、任務，或輸入指令…" autocomplete="off" aria-label="搜尋與指令"><kbd>Esc</kbd></div><ul class="cmd-l" id="cmdL" role="listbox"></ul>`; document.body.appendChild(el); }
  const L = cmdFilter(); S.cmd.list = L; if (S.cmd.i >= L.length) S.cmd.i = Math.max(0, L.length - 1);
  const ic = k => k === "act" ? "›" : k === "p" ? "P" : "T";
  $("#cmdL").innerHTML = L.length ? L.map((x, i) => `<li role="option" class="ci-${x.kind}${i === S.cmd.i ? " on" : ""}${x.dim ? " dim" : ""}" data-cmdi="${i}" aria-selected="${i === S.cmd.i}"><span class="cmd-ic">${ic(x.kind)}</span><span class="cmd-lb">${esc(x.label)}</span><span class="cmd-sb">${esc(x.sub)}</span></li>`).join("") : `<li class="cmd-none">找不到「${esc(S.cmd.q)}」</li>`;
  const on = $("#cmdL .on"); on && on.scrollIntoView({ block: "nearest" });
}
function runCmd(i) { const x = S.cmd && S.cmd.list && S.cmd.list[i]; S.cmd = null; drawCmd(); if (x) x.fn(); }
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); S.cmd ? (S.cmd = null, drawCmd()) : openCmd(); return; }
  if (S.cmd) { if (e.key === "Escape") { S.cmd = null; drawCmd(); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = (S.cmd.list || []).length; if (n) { S.cmd.i = (S.cmd.i + (e.key === "ArrowDown" ? 1 : n - 1)) % n; drawCmd(); } return; }
    if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); runCmd(S.cmd.i); return; } }
  if (e.target.id === "tdIn" && e.key === "Enter" && !e.isComposing) { e.preventDefault(); tdAdd(); return; }
  if (e.target.id === "qaIn" && e.key === "Enter" && !e.isComposing) { e.preventDefault(); qaAdd(); return; }
  if (S.sd && e.key === "Escape") { S.sd = null; drawShutdown(); }
});
document.addEventListener("input", e => {
  if (e.target.id === "cmdIn" && S.cmd) { S.cmd.q = e.target.value; S.cmd.i = 0; drawCmd(); }
  if (e.target.id === "qaIn") { const pv = $("#qaPrev"); if (pv) pv.innerHTML = qaPrevHTML(qaParse(e.target.value, S.m), e.target.value); }
});
document.addEventListener("click", e => {
  const t = e.target;
  if (t.closest("#mCmd")) { openCmd(); return; }
  const ci = t.closest("[data-cmdi]"); if (ci) { runCmd(+ci.dataset.cmdi); return; }
  if (t.id === "cmdScrim") { S.cmd = null; drawCmd(); return; }
  if (t.closest("[data-shutdown]")) { openShutdown(); return; }
  if (t.id === "sdScrim" || t.closest("[data-sdclose]")) { S.sd = null; drawShutdown(); return; }
  if (t.closest("[data-sdsave]")) { saveShutdown(); return; }
  if (t.closest("[data-qaadd]")) { qaAdd(); return; }
  if (t.closest("[data-sugall]")) { S.sugAll = !S.sugAll; render(true); return; }
  if (t.closest("[data-tdadd]")) { tdAdd(); return; }
  if (t.closest("[data-planfocus]")) { const q = $("#tdIn") || $("#qaIn"); q && q.focus(); return; }
  const pa = t.closest("[data-planadd]"); if (pa) { saveField("t:" + pa.dataset.planadd + ":plan", TODAY); return; }
  const up = t.closest("[data-unplan]"); if (up) { saveField("t:" + up.dataset.unplan + ":plan", ""); return; }
  const pc = t.closest("[data-planck]"); if (pc && S.m) { const tk = S.m.tById[pc.dataset.planck]; if (!tk) return; if (tk.status === "完成") { saveField("t:" + tk.id + ":status", "進行中"); return; } const li = pc.closest(".pi"); li && li.classList.add("closing"); setTimeout(() => saveField("t:" + tk.id + ":status", "完成"), 320); return; }
}, true);
function renderToday(m) {
  const it = [];
  m.P.forEach(p => { if (!OPEN(p.status) || p.inbox) return;
    if (p.status === "卡住") it.push({ o: 0, k: "卡住", c: "r", tx: p.name, pid: p.id });
    if (LIVE(p.status) && p.due && days(p.due) <= 0) it.push({ o: days(p.due) < 0 ? 1 : 2, k: days(p.due) < 0 ? "逾期 " + -days(p.due) + " 天" : "今天到期", c: days(p.due) < 0 ? "r" : "t", tx: p.name + "（專案）", pid: p.id });
    p.tasks.forEach(t => {
      if (t.status === "卡住") it.push({ o: 0, k: "卡住", c: "r", tx: t.content, pid: p.id, tid: t.id });
      if (LIVE(t.status) && t.due && days(t.due) <= 0) it.push({ o: days(t.due) < 0 ? 1 : 2, k: days(t.due) < 0 ? "逾期 " + -days(t.due) + " 天" : "今天到期", c: days(t.due) < 0 ? "r" : "t", tx: t.content, pid: p.id, tid: t.id });
    });
  });
  m.C.forEach(c => { if (c.replied) return;
    const ct = /^T\d+$/.test(c.target) ? c.target : "", fr = "c:" + c.row;
    if (c.follow && days(c.follow) <= 0) it.push({ o: 3, k: days(c.follow) < 0 ? "追蹤日已過" : "今天追蹤", c: "y", tx: (c.contact ? c.contact + "：" : "") + c.text, pid: c.pid, tid: ct, frow: fr });
    else if (c.waiting && !c.follow && (c.waited ?? 0) > LONG_WAIT) it.push({ o: 4, k: "久候 " + c.waited + " 天", c: "y", tx: (c.contact ? c.contact + "：" : "") + c.text, pid: c.pid, tid: ct, frow: fr });
  });
  (S.cal || []).filter(e => iso(e.d) === TODAY).forEach(e => it.push({ o: 5, k: "今天行程", c: "p", tx: e.text, link: e.link }));
  it.sort((a, b) => a.o - b.o);
  const all = S.todayAll, show = all ? it : it.slice(0, 6);
  $("#today").innerHTML = `<h2>今天要處理<span class="n">${it.length ? it.length + " 項" : ""}</span><span class="sp"></span>${it.length > 6 ? `<button type="button" class="btn link" data-todayall style="font-size:12px">${all ? "Collapse" : "Show all"}</button>` : ""}</h2>` +
    (it.length ? `<div class="tdl">${show.map(x => x.link !== undefined ? `<a class="tdi" ${x.link ? `href="${esc(x.link)}" target="_blank" rel="noopener"` : ""} style="text-decoration:none;color:inherit"><span class="kd ${x.c}">${esc(x.k)}</span><span class="tx">${esc(x.tx)}</span><span class="pj">Google 日曆</span></a>` : `<button type="button" class="tdi" data-goto="${esc(x.pid)}"${x.tid ? ` data-gotask="${esc(x.tid)}"` : ""}${x.frow ? ` data-gofeed="${esc(x.frow)}"` : ""}><span class="kd ${x.c}">${esc(x.k)}</span><span class="tx">${esc(x.tx)}</span><span class="pj">${esc(m.pName[x.pid] || "")}</span></button>`).join("")}</div>` : `<p class="empty" style="margin:0">今天沒有逾期、到期或要追蹤的項目。</p>`);
}
function renderRail(m) {
  watchCal();
  const ev = dayEvents(m), key = d => iso(d), map = {};
  ev.forEach(e => (map[key(e.d)] = map[key(e.d)] || []).push(e));
  const cm = S.calM || new Date(today.getFullYear(), today.getMonth(), 1);
  const first = new Date(cm.getFullYear(), cm.getMonth(), 1), off = (first.getDay() + 6) % 7, startD = addD(first, -off);
  let cells = "";
  for (let i = 0; i < 42; i++) {
    const d = addD(startD, i), k = key(d), es = map[k] || [];
    const hasDue = es.some(e => e.kind === "due"), late = hasDue && d < today, hasF = es.some(e => e.kind === "follow"), hasC = es.some(e => e.kind === "cal");
    cells += `<button type="button" class="d${d.getMonth() !== cm.getMonth() ? " o" : ""}${k === TODAY ? " td" : ""}${S.calDay === k ? " sel" : ""}" data-day="${k}" aria-label="${d.getMonth() + 1}月${d.getDate()}日${es.length ? "，" + es.length + " 項" : ""}">${d.getDate()}${es.length ? `<span class="dots">${hasDue ? `<i class="${late ? "r" : "t"}"></i>` : ""}${hasF ? `<i class="y"></i>` : ""}${hasC ? `<i class="p"></i>` : ""}</span>` : ""}</button>`;
  }
  const cal = `<section class="panel cal"><div class="hd"><b>${cm.getFullYear()} 年 ${cm.getMonth() + 1} 月</b><button type="button" class="ib" data-cal="-1" aria-label="上個月">‹</button><button type="button" class="btn sm" data-cal="0">Today</button><button type="button" class="ib" data-cal="1" aria-label="下個月">›</button></div>
      <button type="button" class="btn sm evbtn" data-newevent="${S.calDay || ""}" title="在 Google 日曆新增行程${S.calDay ? "（" + md(pDate(S.calDay)) + "）" : ""}">＋ Event${S.calDay ? "・" + md(pDate(S.calDay)) : ""}</button>
    <div class="grid">${"一二三四五六日".split("").map(w => `<span class="wd">${w}</span>`).join("")}${cells}</div>
    <div class="lg"><span><i style="background:var(--accent)"></i>期限</span><span><i style="background:var(--stuck)"></i>已逾期</span><span><i style="background:var(--sand)"></i>追蹤日</span><span><i style="background:var(--pause)"></i>行程</span><button type="button" class="calpk-btn" data-calpick aria-expanded="${!!S.calPick}">日曆 ${calShowList().length > 1 ? calShowList().length + " 個" : ""}▾</button></div>${S.calPick ? calPickHTML() : ""}${S.calErr ? `<p class="empty" style="margin:6px 0 0;font-size:11.5px">${S.calErr === "server_not_connected" || S.calErr === "needs_reauth" ? "Google 日曆未連線，請到 claude.ai 設定 → 連接器連接。" : S.calErr === "approval_required" || S.calErr === "not_in_manifest" ? "需要允許讀取 Google 日曆：按 Refresh 並在跳出視窗按允許。" : "暫時讀不到 Google 日曆。"}</p>` : ""}</section>`;
  let title, groups = [];
  if (S.calDay) { title = md(pDate(S.calDay)) + " 的項目"; groups = [[S.calDay, map[S.calDay] || []]]; }
  else { title = "接下來 14 天"; for (let i = 0; i <= 14; i++) { const k = key(addD(today, i)); if (map[k]) groups.push([k, map[k]]); } }
  const lab = k => { const d = pDate(k), n = days(d); return md(d) + "（週" + "日一二三四五六"[d.getDay()] + "）" + (n === 0 ? " · 今天" : n === 1 ? " · 明天" : ""); };
  const list = groups.some(g => g[1].length) ? groups.map(([k, es]) => `<div class="upd-day">${lab(k)}</div>` + es.slice().sort((a, b) => (a.kind === "cal" ? 0 : 1) - (b.kind === "cal" ? 0 : 1)).map(e => e.kind === "cal" ? `<button type="button" class="upi" data-evedit="${esc(e.ev || "")}" title="點一下修改行程"><span class="kd p" style="--evk:${e.col || "var(--pause)"}">行程</span><span class="tx">${esc(e.text)}${e.loc || e.cal !== "primary" ? `<span class="pj">${e.cal && e.cal !== "primary" ? esc(calNameOf(e.cal)) + (e.loc ? "・" : "") : ""}${e.loc ? esc(e.loc.split("\n")[0]) : ""}</span>` : ""}</span></button>` : `<button type="button" class="upi" data-goto="${esc(e.pid)}"${e.tid ? ` data-gotask="${esc(e.tid)}"` : ""}${e.frow ? ` data-gofeed="${esc(e.frow)}"` : ""}><span class="kd ${e.kind === "follow" ? "y" : (e.d < today ? "r" : "t")}">${e.kind === "follow" ? "追蹤" : "期限"}</span><span class="tx">${esc(e.text)}<span class="pj">${esc(m.pName[e.pid] || "")}</span></span></button>`).join("")).join("") : `<p class="empty" style="margin:6px 0 0">${S.calDay ? "這天沒有項目。" : "未來 14 天沒有期限或追蹤日。"}</p>`;
  if (PERSONAL) { $("#pcal").innerHTML = cal + (S.calDay ? `<section class="panel"><h2>${title}<span class="sp"></span><button type="button" class="btn link" data-day="" style="font-size:12px">Close</button></h2><div class="upl">${list}</div></section>` : ""); return; }
  $("#railin").innerHTML = cal + `<section class="panel"><h2>${title}<span class="sp"></span>${S.calDay ? `<button type="button" class="btn link" data-day="" style="font-size:12px">Next 14 days</button>` : ""}</h2><div class="upl">${list}</div></section>`;
}
function newProjForm(m) {
  const k = "new:p", topics = [...new Set([...TOPICS, ...m.P.map(p => p.topic).filter(Boolean)])], types = [...new Set([...TYPES, ...m.P.map(p => p.type).filter(Boolean)])];
  const pick = (f, list, label) => { const sel = draft(k + ":" + f + "Sel", ""); return `<select class="f" data-k="${k}:${f}Sel">${opts(list, sel, "—")}<option value="__new"${sel === "__new" ? " selected" : ""}>+ New…</option></select>${sel === "__new" ? `<input class="f" data-k="${k}:${f}" placeholder="輸入新的${label}" value="${esc(draft(k + ":" + f, ""))}" style="margin-top:6px">` : ""}`; };
  const v = (f, d) => esc(draft(k + ":" + f, d));
  return `<div class="newp"><b>新增專案</b><div class="g">
    <label class="fld wide"><span>專案名稱（必填）</span><input class="f" data-k="${k}:name" value="${v("name", "")}"></label>
    <div class="fld"><span>${PERSONAL ? "分類" : "週報主題"}</span>${pick("topic", topics, "主題")}</div>
    <div class="fld"><span>類型</span>${pick("type", types, "類型")}</div>
    <label class="fld wo"><span>機台／設備</span><input class="f" data-k="${k}:machine" value="${v("machine", "")}"></label>
    <label class="fld wo"><span>客戶／單位</span><input class="f" data-k="${k}:client" value="${v("client", "")}"></label>
    <label class="fld"><span>優先度</span><select class="f" data-k="${k}:prio">${opts(["高", "中", "低"], draft(k + ":prio", "中"))}</select></label>
    <label class="fld"><span>狀態</span><select class="f" data-k="${k}:status">${opts(["待開始", "進行中"], draft(k + ":status", "進行中"))}</select></label>
    <label class="fld"><span>開始日</span><button type="button" class="f dbtn" data-dp="k" data-dpkey="${k}:start" data-val="${v("start", TODAY)}"></button></label>
    <label class="fld"><span>期限</span><button type="button" class="f dbtn" data-dp="k" data-dpkey="${k}:due" data-val="${v("due", "")}"></button></label>
    <label class="fld wide"><span>目標／驗收標準</span><input class="f" data-k="${k}:goal" value="${v("goal", "")}"></label>
  </div><div class="acts" style="justify-content:flex-end"><button type="button" class="btn sm" data-cancel="${k}">Cancel</button><button type="button" class="btn sm dark" data-addproj>Create project</button></div></div>`;
}

/* ---------- 日期選擇器 ---------- */
function fmtDates() { document.querySelectorAll(".dbtn:not(.qtd)").forEach(b => { const d = pDate(b.dataset.val); b.classList.toggle("empty-d", !d); b.textContent = d ? md(d) + "（週" + "日一二三四五六"[d.getDay()] + "）" : (b.getAttribute("aria-label") ? "Pick date" : "Pick date"); }); }
const DP = { open: false };
function openDP(btn) { const r = btn.getBoundingClientRect(), v = pDate(btn.dataset.val); DP.open = true; DP.mode = btn.dataset.dp; DP.key = btn.dataset.dpkey; DP.val = btn.dataset.val || ""; const b = v || today; DP.m = new Date(b.getFullYear(), b.getMonth(), 1); DP.x = Math.min(r.left, window.innerWidth - 284); DP.y = r.bottom + 6 + 330 > window.innerHeight ? Math.max(8, r.top - 336) : r.bottom + 6; drawDP(); }
function drawDP() {
  let sc = document.getElementById("dpScrim"), el = document.getElementById("dp");
  if (!DP.open) { sc && sc.remove(); el && el.remove(); return; }
  if (!sc) { sc = document.createElement("div"); sc.id = "dpScrim"; sc.className = "dp-scrim"; document.body.appendChild(sc); }
  if (!el) { el = document.createElement("div"); el.id = "dp"; el.className = "dp"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "選擇日期"); document.body.appendChild(el); }
  el.style.left = DP.x + "px"; el.style.top = DP.y + "px";
  const f = DP.m, off = (f.getDay() + 6) % 7, st = addD(f, -off); let cells = "";
  for (let i = 0; i < 42; i++) { const d = addD(st, i); const k = iso(d); cells += `<button type="button" class="d${d.getMonth() !== f.getMonth() ? " o" : ""}${k === TODAY ? " td" : ""}${k === DP.val ? " sel" : ""}" data-dpday="${k}">${d.getDate()}</button>`; }
  el.innerHTML = `<div class="hd"><b>${f.getFullYear()} 年 ${f.getMonth() + 1} 月</b><button type="button" class="ib" data-dpnav="-1" aria-label="上個月">‹</button><button type="button" class="ib" data-dpnav="1" aria-label="下個月">›</button></div><div class="grid">${"一二三四五六日".split("").map(w => `<span class="wd">${w}</span>`).join("")}${cells}</div><div class="ft"><button type="button" class="btn sm" data-dptoday>Today</button><button type="button" class="btn sm" data-dpclear>Clear</button><button type="button" class="btn sm" data-dpclose>Close</button></div>`;
}
function pickDP(v) {
  const { mode, key } = DP; DP.open = false; drawDP();
  if (mode === "set") saveField(key, v); else { S.drafts[key] = v; if (String(key).startsWith("cal:")) drawCal(); else render(true); }
}

/* ---------- 看板 ---------- */
function viewKanban(m) {
  $("#tools").innerHTML = `<label style="display:flex;gap:8px;align-items:center;font-size:13px">專案<select class="f" id="kbProj"><option value="">全部進行中專案</option>${m.P.filter(p => OPEN(p.status) && (PERSONAL || !p.inbox)).map(p => `<option value="${esc(p.id)}"${S.kbProj === p.id ? " selected" : ""}>${esc(p.id)} ${esc(p.name)}</option>`).join("")}</select></label><span class="hint">拖曳卡片到別的欄位就會改狀態；也可以用卡片上的選單</span>`;
  const open = new Set(m.P.filter(p => OPEN(p.status) && (PERSONAL || !p.inbox)).map(p => p.id));
  const ts = m.T.filter(t => S.kbProj ? t.pid === S.kbProj : open.has(t.pid)).filter(t => t.status !== "取消" && tMatch(t, m));
  $("#view").innerHTML = `<div class="kb">` + KB_COLS.map(c => {
    const list = ts.filter(t => (t.status || "待開始") === c).sort((a, b) => (a.due ? +a.due : 9e15) - (b.due ? +b.due : 9e15));
    return `<div class="col" data-col="${c}"><h3>${stEl(c)}<span class="n">${list.length}</span></h3>${list.map(t => { const d = dueTxt(t.due, t.status); return `<div class="kc" draggable="true" data-drag="${esc(t.id)}">
      <span class="n">${esc(t.content)}</span>
      <span class="m"><span class="tag">${esc(t.pid)}</span><span>${esc(m.pName[t.pid] || "")}</span></span>
      <span class="pg">${trk(t.prog)}${pct(t.prog)}</span>
      <span class="m"><span class="${d.late ? "late" : ""}">${t.due ? esc(d.t + (d.sub ? " · " + d.sub : "")) : "未設期限"}</span><span style="flex:1"></span><select class="f" data-set="t:${esc(t.id)}:status" aria-label="狀態">${opts(ST_T, t.status || "待開始")}</select></span>
    </div>`; }).join("") || `<p class="empty" style="padding:4px">—</p>`}</div>`;
  }).join("") + `</div>`;
}

/* ---------- 表格 ---------- */
const TW = { id: 70, pid: 64, content: 280, cat: 130, status: 112, progRaw: 92, start: 150, due: 150, collab: 160 };
const TCOLS_ALL = [["id", "編號"], ["pid", "專案"], ["content", "任務"], ["cat", "類別"], ["status", "狀態"], ["progRaw", "進度"], ["start", "開始"], ["due", "期限"], ["collab", "協作者"], ["note", "備註"]];
/* ---------- v58 Weekly ---------- */
const wkPct = v => v == null ? "" : Math.round(v * 100) + "%";
const wkDue = d => { if (!d) return ""; const eom = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() === d.getDate(); return (d.getFullYear() !== today.getFullYear() ? d.getFullYear() + "/" : "") + (d.getMonth() + 1) + "/" + (eom ? "E" : d.getDate() === 15 ? "M" : d.getDate()); };
function wkStat(logs) {
  const inc = logs.filter(x => x.wk && x.date).sort((a, b) => (a.date - b.date) || (a.ts && b.ts ? a.ts - b.ts : 0) || (a.row - b.row));
  if (!inc.length) return { st: "", hist: "", wk: "", curRows: new Set() };
  const mx = inc[inc.length - 1].date, ws = addD(mx, -((mx.getDay() + 6) % 7)), wk = isoWeek(mx);
  const cur = inc.filter(x => x.date >= ws), old = inc.filter(x => x.date < ws);
  const st = cur.length === 1 ? wk + ": " + cur[0].text : wk + ":\n" + cur.map(x => (x.date.getMonth() + 1) + "/" + x.date.getDate() + " " + x.text).join("\n");
  return { st, hist: old.slice().reverse().map(x => isoWeek(x.date) + ": " + x.text).join("\n"), wk, curRows: new Set(cur.map(x => x.src + x.row)) };
}
function wkRows(m) {
  if (S.wkCache && S.wkCache.m === m) return S.wkCache.rows;
  const logs = {}; m.P.forEach(p => p.feed.forEach(x => { if (x.target) (logs[x.target] = logs[x.target] || []).push(x); }));
  const inc = x => x.status !== "取消" && (x.status !== "完成" || !x.done || days(x.done) >= -14);
  const tOrd = {}; m.P.forEach(p => { const k = p.topic || "（未分類）"; if (!(k in tOrd)) tOrd[k] = p.topic ? p.row : 9999; });
  const cw = isoWeek(today), out = [];
  m.P.filter(p => !p.inbox && inc(p)).sort((a, b) => (tOrd[a.topic || "（未分類）"] - tOrd[b.topic || "（未分類）"]) || a.row - b.row).forEach(p => {
    const tasks = p.tasks.filter(t => inc(t) && t.wkInc).sort((a, b) => a.row - b.row), topic = p.topic || "（未分類）";
    const mk = (x, kind, desc, prog) => { const lg = logs[x.id] || []; return { kind, id: x.id, pid: p.id, topic, desc, collab: x.collab || "", start: x.start, due: x.due, prog: x.status === "完成" ? "100% Done" : wkPct(prog), status: x.status, row: x.row, skipW: x.wkSkip || "", logs: lg, ...wkStat(lg) }; };
    out.push({ ...mk(p, "P", p.name, p.prog), todo: p.next || "", hasTasks: tasks.length > 0 });
    tasks.forEach(t => out.push(mk(t, "T", t.content, t.prog)));
  });
  const waitOf = id => { const w = m.C.filter(c => c.target === id && c.waiting && !c.replied).sort((a, b) => (b.date ? +b.date : 0) - (a.date ? +a.date : 0))[0]; return w ? (w.contact || "對方") : ""; };
  out.forEach(r => {
    r.fresh = r.wk === cw; r.need = ["進行中", "卡住"].includes(r.status) && !(r.kind === "P" && r.hasTasks);
    r.waitOn = r.need && !r.fresh ? waitOf(r.id) : ""; r.skipped = r.need && !r.fresh && r.skipW === cw;
    r.cat = !r.need ? "" : r.fresh ? "done" : r.skipped ? "skip" : r.waitOn ? "wait" : "todo";
    r.missing = r.cat === "todo";
  });
  S.wkCache = { m, rows: out }; return out;
}
const wkHasLH = () => !!(((S.raw.l && S.raw.l.values) || [])[0] || [])[7];
const wkStHTML = t => esc(t).replace(/(W\d{3}\s*:)/g, "<b class=\"wkw\">$1</b>");
const wkUrgent = () => [4, 5, 6, 0].includes(today.getDay());
const wkCanSkip = r => !!((((S.raw[r.kind === "P" ? "p" : "t"] || {}).values || [])[0] || [])[r.kind === "P" ? 19 : 17]);
function wkSum(rows) { const n = { done: 0, todo: 0, wait: 0, skip: 0 }; rows.forEach(r => { if (r.cat) n[r.cat]++; }); return n; }
function wkFlagHTML(r) {
  if (r.cat === "done") return `<span class="wkf ok">✓ 本週</span>`;
  if (r.cat === "wait") return `<span class="wkf wait" title="有「等待對方回覆」的溝通紀錄">⏳ 等 ${esc(r.waitOn)}</span>`;
  if (r.cat === "skip") return `<span class="wkf skip">本週略過</span>`;
  if (r.cat === "todo") return `<span class="wkf todo${wkUrgent() ? " hot" : ""}">本週還沒寫</span>`;
  return "";
}
function wkSkip(id, on) {
  const m = S.m; if (!m || !MCP) return; const r = wkRows(m).find(x => x.id === id); if (!r) return;
  const k = r.kind === "P" ? "p" : "t", col = k === "p" ? "T" : "R", idx = k === "p" ? 19 : 17, cw = isoWeek(today), row = r.row;
  if (!wkCanSkip(r)) { toast("試算表還沒有「週報略過週別」欄，無法略過", true); return; }
  localSet(k, row, idx, on ? cw : ""); S.wkCache = null; render(true);
  bg(k === "p" ? KP : KT, async () => { await verifyId(k, row, id); await put(`'${SH[k]}'!${col}${row}`, [[on ? cw : ""]]); }, on ? "本週略過：" + r.desc : "已取消略過");
}
function viewWeekly(m) {
  if (!S.wkOpen) S.wkOpen = new Set(); if (!S.wkMore) S.wkMore = new Set();
  const rows = wkRows(m), cw = isoWeek(today), N = wkSum(rows), only = !!S.wkMiss;
  const mon = addD(today, -((today.getDay() + 6) % 7));
  $("#tools").innerHTML = `<div class="seg" role="group" aria-label="顯示"><button type="button" data-wkmiss="0" aria-pressed="${!only}">全部</button><button type="button" data-wkmiss="1" aria-pressed="${only}">只看待寫（${N.todo}）</button></div><button type="button" class="btn sm" data-wkexp>${ICO.up}Export weekly</button><button type="button" class="btn sm" data-wkcollapse${S.wkOpen.size ? "" : " hidden"}>Collapse all</button><span class="hint">${esc(cw)}：${md(mon)}–${md(addD(mon, 6))}・已寫 ${N.done}・待寫 ${N.todo}・等待中 ${N.wait}・略過 ${N.skip}</span>`;
  const show = rows.filter(r => !only || r.missing || (r.kind === "P" && rows.some(x => x.pid === r.id && x.missing)));
  let html = "", lastTopic = null, lastP = null;
  const close = () => { if (lastP !== null) html += `</div>`; };
  show.forEach(r => {
    if (r.topic !== lastTopic) { close(); lastP = null; html += `<h3 class="wk-topic">${esc(r.topic)}</h3>`; lastTopic = r.topic; }
    if (r.kind === "P") { close(); html += `<div class="wk-card">`; lastP = r.id; }
    const open = S.wkOpen.has(r.id), lg = r.logs.slice().sort((a, b) => ((b.date ? +b.date : 0) - (a.date ? +a.date : 0)) || (b.ts && a.ts ? b.ts - a.ts : 0) || (b.row - a.row)), more = S.wkMore.has(r.id), LIM = 8;
    const ex = open ? `<div class="wk-ex">
        <div class="wk-add"><input class="f" data-k="wk:add:${esc(r.id)}" value="${esc(S.drafts["wk:add:" + r.id] || "")}" placeholder="新增本週進度（存成今天的工作紀錄）" enterkeyhint="done"><button type="button" class="btn sm dark" data-wkadd="${esc(r.id)}">加入</button></div>
        ${lg.length ? `<ul class="wk-logs">${(more ? lg : lg.slice(0, LIM)).map(x => { const cur = r.curRows.has(x.src + x.row); return `<li class="${x.wk ? "on" : ""}${cur ? " cur" : ""}"><label><input type="checkbox" data-wkinc="${x.src === "工作" ? "l" : "c"}:${x.row}"${x.wk ? " checked" : ""}${x.src === "工作" && !wkHasLH() ? ' disabled title="試算表「工作紀錄」需要 H 欄「列入週報」才能取消"' : ""}><span class="wl-d">${x.date ? esc(md(x.date)) : "—"}</span><span class="wl-w">${x.date ? esc(isoWeek(x.date)) : ""}</span><span class="wl-s ${x.src === "工作" ? "w" : "c"}">${x.src}</span><span class="wl-t">${esc(x.text)}</span>${cur ? `<span class="wl-in">Status</span>` : ""}</label></li>`; }).join("")}</ul>${lg.length > LIM ? `<button type="button" class="btn link" data-wkmore="${esc(r.id)}">${more ? "收起" : "顯示全部 " + lg.length + " 筆"}</button>` : ""}` : `<p class="wk-none">還沒有任何紀錄。</p>`}
        ${r.hist ? `<details class="wk-hist"><summary>History（較早的週）</summary><div>${wkStHTML(r.hist)}</div></details>` : ""}
        <div class="wk-ft">${r.cat === "todo" || r.cat === "wait" ? `<button type="button" class="btn link" data-wkskip="${esc(r.id)}" title="這週沒有進度也沒關係，下週會自動恢復">本週略過</button>` : r.cat === "skip" ? `<button type="button" class="btn link" data-wkunskip="${esc(r.id)}">取消略過</button>` : ""}<span class="sp"></span><button type="button" class="btn link" data-goto="${esc(r.pid)}"${r.kind === "T" ? ` data-gotask="${esc(r.id)}"` : ""}>在專案中開啟 →</button></div></div>` : "";
    html += `<div class="wk-row ${r.kind === "P" ? "p" : "t"}${r.missing && wkUrgent() ? " miss" : ""}${open ? " open" : ""}" id="wk-${esc(r.id)}">
      <button type="button" class="wk-main" data-wktog="${esc(r.id)}" aria-expanded="${open}">
        <span class="wk-desc"><b>${esc(r.desc)}</b><small>${esc(r.id)}${r.collab ? "・" + esc(r.collab) : ""}${r.due ? "・Due " + esc(wkDue(r.due)) : ""}${r.status ? "・" + esc(r.status) : ""}</small>${r.todo ? `<small class="wk-todo">代辦：${esc(r.todo)}</small>` : ""}</span>
        <span class="wk-prog">${esc(r.prog)}</span>
        <span class="wk-st">${r.st ? wkStHTML(r.st) : `<i class="wk-empty">（沒有入週報的紀錄）</i>`}</span>
        <span class="wk-flag">${wkFlagHTML(r)}</span>
        <span class="wk-car" aria-hidden="true">${open ? "▴" : "▾"}</span></button>${ex}</div>`;
  });
  close();
  $("#view").innerHTML = `<div class="wk">${html || `<p class="empty">${only ? "需要寫的都寫了 ✓" : "沒有要放進週報的專案。"}</p>`}</div>`;
}
async function verifyLog(k, row, text) { const col = k === "l" ? "C" : "G", v = await get(`'${SH[k]}'!${col}${row}`); if (String((v[0] || [])[0] || "").trim() !== String(text).trim()) throw { code: "verify", message: `「${SH[k]}」第 ${row} 列內容已變動，已重新讀取，請再操作一次。` }; }
function wkToggle(spec, on) {
  const [k, rs] = spec.split(":"), row = +rs, m = S.m; if (!m) return;
  let x = null; m.P.some(p => (x = p.feed.find(f => f.row === row && (k === "l" ? f.src === "工作" : f.src === "溝通"))));
  if (!x) return; const text = x.text;
  if (k === "l") localSet("l", row, 7, on ? "" : "否"); else localSet("c", row, 10, on ? "是" : "");
  S.wkCache = null; render(true);
  bg(k === "l" ? KL : KC, async () => { await verifyLog(k, row, text); await put(`'${SH[k]}'!${k === "l" ? "H" : "K"}${row}`, [[on ? (k === "l" ? "" : "是") : (k === "l" ? "否" : "")]]); }, on ? "已加入週報" : "已從週報移除");
}
function wkAdd(id) {
  const m = S.m, key = "wk:add:" + id, text = (S.drafts[key] || "").trim(); if (!m || !MCP) return;
  const inp = document.querySelector(`[data-k="${CSS.escape(key)}"]`); if (!text) { inp && inp.focus(); return; }
  const t = m.tById[id], p = m.P.find(x => x.id === id), label = t ? tLabel(t) : p ? p.label : ""; if (!label) return;
  const name = t ? t.content : p.name, pid = t ? t.pid : p.id, ts = nowTs(), vals = [TODAY, label, text];
  localAppend("l", [0, 1, 2], [...vals, "", name, pid, ts]); delete S.drafts[key]; S.wkCache = null; render(true);
  const ni = document.querySelector(`[data-k="${CSS.escape(key)}"]`); ni && ni.focus();
  bg(KL, () => appendRow("l", "A", "G", [...vals, null, null, null, ts], [0, 1, 2]), "已加入本週進度");
}
function viewTable(m) {
  const TCOLS = TCOLS_ALL.filter(([k]) => !(PERSONAL && k === "collab"));
  $("#tools").innerHTML = `<label style="display:flex;gap:8px;align-items:center;font-size:13px">專案<select class="f" id="tProj"><option value="">全部</option>${m.P.map(p => `<option value="${esc(p.id)}"${S.tProj === p.id ? " selected" : ""}>${esc(p.id)} ${esc(p.name)}</option>`).join("")}</select></label>
    <label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" id="tDone"${S.tShowDone ? " checked" : ""}>Show done / cancelled</label><span class="hint">點欄名排序；文字改完按該列「儲存」</span>`;
  const [sk, sd] = S.tSort;
  let ts = m.T.filter(t => (!S.tProj || t.pid === S.tProj) && (S.tShowDone || OPEN(t.status)) && tMatch(t, m));
  ts.sort((a, b) => { let x = a[sk], y = b[sk]; if (x instanceof Date || y instanceof Date) { x = x ? +x : 9e15; y = y ? +y : 9e15; } if (x == null) x = ""; if (y == null) y = ""; return (x > y ? 1 : x < y ? -1 : 0) * sd; });
  const txtCell = (t, f, ph) => { const k = "t:" + t.id + ":" + f, v = draft(k, t[f]); const str = String(v || ""), per = f === "note" ? 26 : f === "content" ? 20 : 12, rowsN = Math.min(10, Math.max(1, str.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / per)), 0))); return `<textarea class="f${k in S.drafts ? " dirty" : ""}" data-k="${k}" rows="${rowsN}" aria-label="${ph}" placeholder="${ph}">${esc(v)}</textarea>`; };
  $("#view").innerHTML = `<div class="tw"><table class="tt"><thead><tr>${TCOLS.map(([k, l]) => `<th data-sort="${k}" style="width:${TW[k] ? TW[k] + "px" : "auto"}"${sk === k ? ` aria-sort="${sd > 0 ? "ascending" : "descending"}"` : ""}>${l}<span class="ar">${sk === k ? (sd > 0 ? " ↑" : " ↓") : ""}</span></th>`).join("")}<th style="width:76px"></th></tr></thead><tbody>` +
    (ts.length ? ts.map(t => { const d = dueTxt(t.due, t.status); const dirty = ["content", "collab", "note"].some(f => ("t:" + t.id + ":" + f) in S.drafts); return `<tr class="${OPEN(t.status) ? "" : "dim"}">
      <td class="idc">${esc(t.id)}</td><td class="idc">${esc(t.pid)}</td>
      <td>${txtCell(t, "content", "任務內容")}</td>
      <td><select class="f" data-set="t:${esc(t.id)}:cat">${opts(CATS.includes(t.cat) || !t.cat ? CATS : [t.cat, ...CATS], t.cat, "—")}</select></td>
      <td><select class="f" data-set="t:${esc(t.id)}:status">${opts(ST_T, t.status, t.status ? "" : "未設")}</select></td>
      <td><select class="f" data-set="t:${esc(t.id)}:prog">${pctOpts(t.progRaw)}</select></td>
      <td><button type="button" class="f dbtn" data-dp="set" data-dpkey="t:${esc(t.id)}:start" data-val="${iso(t.start)}"></button></td>
      <td class="${d.late ? "late" : ""}"><button type="button" class="f dbtn" data-dp="set" data-dpkey="t:${esc(t.id)}:due" data-val="${iso(t.due)}"></button></td>
      ${PERSONAL ? "" : `<td>${txtCell(t, "collab", "協作者")}</td>`}
      <td>${txtCell(t, "note", "備註")}</td>
      <td>${dirty ? `<button type="button" class="btn sm dark" data-rowsave="${esc(t.id)}">Save</button>` : tdelBtn(t, m.P.find(x => x.id === t.pid))}</td></tr>`; }).join("") : `<tr><td colspan="11" class="empty" style="padding:14px">沒有符合的任務。</td></tr>`) + `</tbody></table></div>`;
}

/* ---------- 甘特圖 ---------- */
const SCOL = { "進行中": "var(--run)", "卡住": "var(--stuck)", "完成": "var(--done)", "待開始": "var(--todo)", "暫停": "var(--pause)", "取消": "var(--done)" };
const DAY = 864e5, LABW = 250;
const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const G = { start: today, px: 30, N: 0 };
const dIdx = d => Math.round((d - G.start) / DAY);
function viewGantt(m) {
  const z = S.gZoom || "week";
  $("#tools").innerHTML = `<label style="display:flex;gap:8px;align-items:center;font-size:13px">專案<select class="f" id="gProj"><option value="">全部進行中專案</option>${m.P.filter(p => OPEN(p.status) && (PERSONAL || !p.inbox)).map(p => `<option value="${esc(p.id)}"${S.gProj === p.id ? " selected" : ""}>${esc(p.id)} ${esc(p.name)}</option>`).join("")}</select></label>
    <div class="seg" role="group" aria-label="縮放">${[["week", "Week"], ["month", "Month"]].map(([k, l]) => `<button type="button" data-gz="${k}" aria-pressed="${z === k}">${l}</button>`).join("")}</div>
    <label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" id="gDone"${S.gDone ? " checked" : ""}>Show done</label>
    <span class="legend">${["待開始", "進行中", "卡住", "暫停", "完成"].map(s => `<span><i style="--c:${SCOL[s]}"></i>${s}</span>`).join("")}<span>◆ 只有期限</span></span>
    <span class="hint">拖曳時間條移動日期，拖兩端調整長度</span>`;
  const px = z === "week" ? 30 : 8; G.px = px;
  const projs = m.P.filter(p => (S.gProj ? p.id === S.gProj : OPEN(p.status) && (PERSONAL || !p.inbox)) && pMatch(p, m));
  const groups = [], uns = [], ds = [today];
  projs.forEach(p => {
    [p.start, p.due].forEach(d => d && ds.push(d));
    const ts = p.tasks.filter(t => (S.gDone || OPEN(t.status)) && t.status !== "取消" && tMatch(t, m)).sort((a, b) => ((a.start || a.due) ? +(a.start || a.due) : 9e15) - ((b.start || b.due) ? +(b.start || b.due) : 9e15));
    ts.forEach(t => { [t.start, t.due].forEach(d => d && ds.push(d)); if (!t.start && !t.due) uns.push(t); });
    groups.push({ p, ts: ts.filter(t => t.start || t.due) });
  });
  let min = addD(new Date(Math.min(...ds)), -7), max = addD(new Date(Math.max(...ds)), 21);
  if (min > addD(today, -7)) min = addD(today, -7);
  if (max < addD(today, 56)) max = addD(today, 56);
  min = addD(min, -((min.getDay() + 6) % 7));
  G.start = min; const N = Math.round((max - min) / DAY) + 1; G.N = N; const W = N * px;
  const days = []; for (let i = 0; i < N; i++) days.push(addD(min, i));
  const segs = []; days.forEach(d => { const k = d.getFullYear() * 12 + d.getMonth(); if (!segs.length || segs[segs.length - 1].k !== k) segs.push({ k, d, n: 1 }); else segs[segs.length - 1].n++; });
  const hm = segs.map(s => `<div style="width:${s.n * px}px">${s.d.getFullYear()}/${s.d.getMonth() + 1}</div>`).join("");
  const isWE = d => d.getDay() === 0 || d.getDay() === 6;
  let hd = "", bg = "";
  if (z === "week") { hd = days.map(d => `<div class="${isWE(d) ? "we" : ""}${+d === +today ? " td" : ""}" style="width:${px}px">${d.getDate()}</div>`).join(""); bg = days.map(d => `<div class="${isWE(d) ? "we" : ""}" style="width:${px}px"></div>`).join(""); }
  else { for (let i = 0; i < N; i += 7) { const w = Math.min(7, N - i) * px; hd += `<div style="width:${w}px">${isoWeek(days[i])}</div>`; bg += `<div style="width:${w}px"></div>`; } }
  const tipTxt = it => esc(it.content || it.name) + "：" + (it.start ? md(it.start) : "？") + " → " + (it.due ? md(it.due) : "？");
  const item = (it, ro) => {
    const c = SCOL[it.status] || "var(--todo)";
    if (it.start && it.due) {
      const a = dIdx(it.start), b = dIdx(it.due), l = Math.min(a, b), w = Math.abs(b - a) + 1;
      return `<div class="gbar${ro ? " ro" : ""}" style="--c:${c};left:${l * px}px;width:${w * px}px" ${ro ? "" : `data-gb="${esc(it.id)}"`} title="${tipTxt(it)}">${ro ? "" : `<span class="pf" style="width:${Math.round((it.prog || 0) * 100)}%"></span><span class="h l" data-h="l"></span>${w * px > 70 ? esc(it.content) : ""}<span class="h r" data-h="r"></span>`}</div>`;
    }
    if (it.due) return `<div class="gms${ro ? " ro" : ""}" style="--c:${c};left:${dIdx(it.due) * px + px / 2 - 8}px" ${ro ? "" : `data-gm="${esc(it.id)}"`} title="${tipTxt(it)}"></div>`;
    if (it.start) return `<div class="gbar${ro ? " ro" : ""}" style="--c:${c};left:${dIdx(it.start) * px}px;width:${px}px" ${ro ? "" : `data-gb="${esc(it.id)}" data-only="s"`} title="${tipTxt(it)}（未設期限，拖右端設定）">${ro ? "" : `<span class="h r" data-h="r"></span>`}</div>`;
    return "";
  };
  let rowsH = "";
  groups.forEach(({ p, ts }) => {
    rowsH += `<div class="grow prj"><div class="glab"><span class="st s-${esc(p.status || "待開始")}"><i></i></span><span class="t" title="${esc(p.name)}">${esc(p.id)} ${esc(p.name)}</span></div><div class="gtrk" style="width:${W}px"><div class="gbg">${bg}</div>${item(p, true)}</div></div>`;
    ts.forEach(t => { rowsH += `<div class="grow"><div class="glab ind"><span class="st s-${esc(t.status || "待開始")}"><i></i></span><span class="t" title="${esc(t.content)}">${esc(t.content)}</span></div><div class="gtrk" data-row="${esc(t.id)}" style="width:${W}px"><div class="gbg">${bg}</div>${item(t, false)}</div></div>`; });
    if (!ts.length) rowsH += `<div class="grow"><div class="glab ind"><span class="empty">還沒有排日期的任務</span></div><div class="gtrk" style="width:${W}px"><div class="gbg">${bg}</div></div></div>`;
  });
  const todayX = dIdx(today) * px + px / 2;
  $("#view").innerHTML = (groups.length ? `<div class="gw" id="gw"><div class="gin" style="width:${LABW + W}px">
      <div class="grow ghead"><div class="glab">專案／任務</div><div class="gtrk" style="width:${W}px"><div class="hm">${hm}</div><div class="hd">${hd}</div></div></div>
      ${rowsH}<div class="gtoday" style="left:${LABW + todayX - 1}px"></div></div></div>` : `<p class="empty">沒有進行中的專案。</p>`) +
    (uns.length ? `<div class="unsch" style="margin-top:12px"><h3>未排程（${uns.length}）· 把任務拖到上方時間軸，會以落點為開始日、一週後為期限</h3><div class="chips">${uns.map(t => `<span class="uchip" data-uchip="${esc(t.id)}" title="${esc(t.content)}">${stEl(t.status)} ${esc(t.content)} <span style="color:var(--faint)">${esc(t.pid)}</span></span>`).join("")}</div></div>` : "");
  const gw = $("#gw");
  if (gw) gw.scrollLeft = S.gScroll != null ? S.gScroll : Math.max(0, todayX - 160);
}
let D = null;
const tip = (() => { const el = document.createElement("div"); el.className = "gtip"; el.hidden = true; document.body.appendChild(el); return el; })();
function showTip(x, y, txt) { tip.textContent = txt; tip.hidden = false; tip.style.left = (x + 12) + "px"; tip.style.top = (y - 30) + "px"; }
function dragDates() {
  const t = D.t, dd = D.dd || 0;
  if (D.mode === "move") return { s: t.start ? addD(t.start, dd) : null, d: t.due ? addD(t.due, dd) : null };
  if (D.mode === "ms") return { s: t.start, d: addD(t.due, dd) };
  if (D.mode === "l") { let s = addD(t.start, dd); if (t.due && s > t.due) s = t.due; return { s, d: t.due }; }
  if (D.mode === "r") { const base = t.due || t.start; let d = addD(base, dd); if (t.start && d < t.start) d = t.start; return { s: t.start, d }; }
  return { s: t.start, d: t.due };
}
document.addEventListener("pointerdown", e => {
  if (S.view !== "gantt" || !S.m || e.button > 0) return;
  const b = e.target.closest("[data-gb],[data-gm]"), u = e.target.closest("[data-uchip]");
  if (b) {
    const id = b.dataset.gb || b.dataset.gm, t = S.m.tById[id]; if (!t) return;
    let mode = b.dataset.gm ? "ms" : (e.target.dataset.h === "l" ? "l" : e.target.dataset.h === "r" ? "r" : "move");
    if (b.dataset.only === "s" && mode === "move" && e.offsetX > b.offsetWidth - 10) mode = "r";
    D = { el: b, id, t, mode, x0: e.clientX, left0: parseFloat(b.style.left), w0: parseFloat(b.style.width || 0), dd: 0 };
    try { b.setPointerCapture(e.pointerId); } catch (er) {}
    b.classList.add("drag"); S.dragging = true; e.preventDefault();
  } else if (u) {
    const t = S.m.tById[u.dataset.uchip]; if (!t) return;
    D = { chip: u, id: t.id, t, mode: "new", day: null };
    try { u.setPointerCapture(e.pointerId); } catch (er) {}
    u.classList.add("drag"); S.dragging = true; e.preventDefault();
  }
});
document.addEventListener("pointermove", e => {
  if (!D) return;
  if (D.mode === "new") {
    const el = document.elementFromPoint(e.clientX, e.clientY), tr = el && el.closest(".gtrk[data-row], .gtrk");
    if (tr && tr.closest("#gw") && !tr.closest(".ghead")) { const r = tr.getBoundingClientRect(); const i = Math.floor((e.clientX - r.left) / G.px); D.day = addD(G.start, Math.max(0, Math.min(G.N - 1, i))); showTip(e.clientX, e.clientY, "開始 " + md(D.day) + " → 期限 " + md(addD(D.day, 6))); }
    else { D.day = null; showTip(e.clientX, e.clientY, "拖到時間軸上"); }
    return;
  }
  const dd = Math.round((e.clientX - D.x0) / G.px); D.dd = dd; const px = G.px, el = D.el;
  if (D.mode === "move" || D.mode === "ms") el.style.left = (D.left0 + dd * px) + "px";
  else if (D.mode === "l") { const w = Math.max(px, D.w0 - dd * px); el.style.left = (D.left0 + D.w0 - w) + "px"; el.style.width = w + "px"; }
  else if (D.mode === "r") el.style.width = Math.max(px, D.w0 + dd * px) + "px";
  const r = dragDates(); showTip(e.clientX, e.clientY, (r.s ? md(r.s) : "？") + " → " + (r.d ? md(r.d) : "？"));
});
async function endDrag(e, cancel) {
  if (!D) return;
  const d0 = D; D = null; tip.hidden = true; S.dragging = false;
  (d0.el || d0.chip).classList.remove("drag");
  if (cancel) { render(true); return; }
  if (d0.mode === "new") { if (d0.day) await saveDates(d0.id, d0.day, addD(d0.day, 6)); else render(true); return; }
  if (!d0.dd) { if (S.pending) render(true); return; }
  D = d0; const r = dragDates(); D = null;
  await saveDates(d0.id, r.s, r.d);
}
document.addEventListener("pointerup", e => endDrag(e, false));
document.addEventListener("pointercancel", e => endDrag(e, true));
document.addEventListener("scroll", e => { if (e.target && e.target.id === "gw") S.gScroll = e.target.scrollLeft; }, true);
async function saveDates(id, s, d) {
  const t = S.m && S.m.tById[id]; if (!t || !MCP) return;
  const row = t.row, si = s ? iso(s) : null, di = d ? iso(d) : null;
  if (si) localSet("t", row, 8, si); if (di) localSet("t", row, 9, di);
  render(true);
  bg(KT, async () => { await verifyId("t", row, id); await put(`'任務細項'!I${row}:J${row}`, [[si, di]]); }, "已更新日期 " + (s ? md(s) : "？") + " → " + (d ? md(d) : "？"));
}

/* ---------- 寫入 ---------- */
let MCP = null;
const COL = { p: { name: "B", goal: "C", status: "J", start: "K", due: "L", done: "M", notes: "R" }, t: { content: "D", cat: "E", collab: "F", status: "G", prog: "H", start: "I", due: "J", done: "K", note: "M", rep: "O", plan: "P" } };
function toast(msg, err) { const t = $("#toast"); t.textContent = msg; t.className = "toast" + (err ? " err" : ""); t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, err ? 6000 : 2200); }
function writeErr(e) {
  const c = e && e.code;
  if (c === "approval_required" || c === "not_in_manifest") return "需要你允許這個頁面寫入 Google Sheets，再試一次並在跳出視窗按允許。";
  if (c === "needs_reauth") return "Google Sheets 需要重新連線（claude.ai 設定 → 連接器）。";
  if (c === "server_unavailable" || c === "upstream_error") return "不確定有沒有存成功，已重新讀取；請確認內容後再試。";
  if (c === "verify") return e.message;
  return "儲存失敗：" + (e && e.message ? e.message : c || "未知錯誤");
}
async function get(range) { const r = await MCP.callTool(SERVER, "get_values", { spreadsheetId: SID, range }, { cache: false }); return (r.payload && r.payload.values) || []; }
async function put(range, values) { await MCP.callTool(SERVER, "update_values", { spreadsheetId: SID, range, values }); }
async function verifyId(sheetKey, row, id) {
  const v = await get(`'${SH[sheetKey]}'!A${row}`);
  if (((v[0] || [])[0] || "") !== id) throw { code: "verify", message: `試算表第 ${row} 列已經不是 ${id}（可能插入或刪除過列），已重新讀取，請再操作一次。` };
}
const Q = { chain: Promise.resolve(), n: 0, keys: new Set(), bad: false };
function pendUI() { const el = $("#saving"); if (el) { el.hidden = !Q.n; el.textContent = "Saving" + (Q.n > 1 ? " " + Q.n : "") + "…"; } }
async function refetch(ks) { try { await Promise.all(ks.map(k => MCP.invalidate(SERVER, "get_values", { spreadsheetId: SID, range: RANGES[k] }))); } catch (e) { try { await MCP.invalidate(SERVER, "get_values"); } catch (e2) {} } }
function bg(keys, fn, ok) {
  Q.n++; keys.forEach(k => Q.keys.add(k)); pendUI();
  Q.chain = Q.chain.then(() => fn()).then(r => { if (ok) toast(typeof ok === "function" ? ok(r) : ok); }, er => { Q.bad = true; toast(writeErr(er), true); })
    .then(async () => { Q.n--; pendUI(); if (!Q.n) { const ks = Q.bad ? Object.keys(RANGES) : [...Q.keys]; Q.keys.clear(); Q.bad = false; await refetch(ks); } });
}
window.addEventListener("beforeunload", e => { if (Q.n) { e.preventDefault(); e.returnValue = ""; } });
function localAppend(key, checkCols, build) {
  const R0 = S.raw[key]; if (!R0) return 0; const v = R0.values || (R0.values = []);
  let last = 1; v.forEach((r, i) => { if (i && r && checkCols.some(j => r[j] !== undefined && r[j] !== null && r[j] !== "")) last = i + 1; });
  const row = last + 1, arr = typeof build === "function" ? build(row) : build;
  while (v.length < row) v.push([]); v[row - 1] = arr.map(x => x ?? ""); return row;
}
const pidOf = label => { const id = id4(label); return id[0] === "P" ? id : ((S.m && S.m.tById[id] && S.m.tById[id].pid) || ""); };
const nameOf = label => { const id = id4(label); if (!S.m) return ""; if (id[0] === "P") return S.m.pName[id] || ""; return (S.m.tById[id] && S.m.tById[id].content) || ""; };
const KT = ["t", "p", "q"], KP = ["p", "q"], KL = ["l", "q"], KC = ["c", "q"];
async function afterWrite(ok) { try { await MCP.invalidate(SERVER, "get_values"); } catch (e) {} if (ok) toast(ok); }
function localSet(key, idx, col, val) { const v = S.raw[key] && S.raw[key].values; if (!v) return; const r = v[idx - 1] || (v[idx - 1] = []); r[col] = val; }
const colIdx = L => L.charCodeAt(0) - 65;

async function saveField(spec, value) {
  const [kind, id, field] = spec.split(":");
  if (!MCP) return;
  const m = S.m, item = kind === "p" ? m.P.find(x => x.id === id) : m.T.find(x => x.id === id);
  if (!item) return;
  const sheet = kind, row = item.row, c = COL[kind][field];
  let range, vals, out = value;
  if (field === "name") { out = String(value || "").replace(/\s*\n+\s*/g, " ").trim(); if (!out) { toast("專案名稱不能空白", true); return; } if (out === item.name) return; }
  if (field === "content") { out = String(value || "").replace(/\s*\n+\s*/g, " ").trim(); if (!out) { toast("任務名稱不能空白", true); return; } if (out === item.content) return; }
  if (field === "prog") out = value === "" ? "" : value + "%";
  if (field === "status") {
    const dc = COL[kind].done, doneVal = value === "完成" ? (item.done ? null : TODAY) : (item.done ? "" : null);
    const span = colIdx(dc) - colIdx(c) + 1, arr = new Array(span).fill(null); arr[0] = value; arr[span - 1] = doneVal;
    range = `'${SH[sheet]}'!${c}${row}:${dc}${row}`; vals = [arr];
    if (doneVal !== null) localSet(sheet, row, colIdx(dc), doneVal);
    if (kind === "t" && value === "完成" && item.rep && item.status !== "完成") scheduleNext(item);
  } else { range = `'${SH[sheet]}'!${c}${row}`; vals = [[out]]; }
  localSet(sheet, row, colIdx(c), out);
  render(true);
  bg(kind === "p" ? KP : KT, async () => { await verifyId(sheet, row, id); await put(range, vals); }, "已儲存");
  if (kind === "t" && remOf(item)) {
    if (field === "status" && (value === "完成" || value === "取消") && item.status !== value) remDrop(item);
    else if (field === "due" || field === "content") { const fr = S.m && S.m.tById[id]; if (fr) setRem(id, fr.due ? remOf(item).tm : null, null); }
  }
}
const REPS = ["", "每週", "每月", "每年"];
function stepRep(x, rep) { if (rep === "每週") return addD(x, 7); const y = x.getFullYear() + (rep === "每年" ? 1 : 0), mo = x.getMonth() + (rep === "每月" ? 1 : 0); const last = new Date(y, mo + 1, 0).getDate(); return new Date(y, mo, Math.min(x.getDate(), last)); }
function nextDue(d, rep) { let n = stepRep(d || today, rep), g = 0; while (n < today && g++ < 400) n = stepRep(n, rep); return n; }
function scheduleNext(t) {
  const p = S.m && S.m.P.find(x => x.id === t.pid); if (!p) return;
  const nd = iso(nextDue(t.due, t.rep)), rep = t.rep, orow = t.row, oid = t.id;
  const vals = [p.label, null, t.content, t.cat || null, t.collab || null, "待開始", "0%", TODAY, nd];
  localSet("t", orow, 14, "");
  const rm = remOf(t);
  localAppend("t", [1, 3], row => ["T" + String(row - 1).padStart(3, "0"), p.label, p.name, t.content, t.cat, t.collab, "待開始", "0%", TODAY, nd, "", "", "", 0, rep, "", rm ? rm.tm + "|pending" : ""]);
  bg(KT, async () => { await verifyId("t", orow, oid); await put(`'任務細項'!O${orow}`, [[""]]); const row = await appendRow("t", "B", "J", vals, [1, 3]);
    let v = ""; if (rm) { try { v = rm.tm + "|" + await remMake({ id: "T" + String(row - 1).padStart(3, "0"), content: t.content }, pDate(nd), rm.tm); } catch (e) { await put(`'任務細項'!O${row}:Q${row}`, [[rep, "", ""]]); throw e; } }
    await put(`'任務細項'!O${row}:Q${row}`, [[rep, "", v]]); }, "下一次 " + md(pDate(nd)) + "（" + rep + "）" + (rm ? "・🔔 " + rm.tm : ""));
}
const ICO = {
  cal: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 8.5h14M7 2.8v3.4M13 2.8v3.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  rep: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 9a6 6 0 0 1 10.4-3.6L16 7M16 3.5V7h-3.5M16 11a6 6 0 0 1-10.4 3.6L4 13M4 16.5V13h3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  ck: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  x: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  moon: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15.5 12.3A6.5 6.5 0 0 1 7.7 4.5a6.5 6.5 0 1 0 7.8 7.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
  bell: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3a4.5 4.5 0 0 0-4.5 4.5v2.7L4 13.5h12l-1.5-3.3V7.5A4.5 4.5 0 0 0 10 3zM8.3 15.8a1.8 1.8 0 0 0 3.4 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  up: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 15.5v-11M5.5 9L10 4.5 14.5 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
const relLab = d => { if (!d) return ""; const n = days(d); return n === 0 ? "今天" : n === 1 ? "明天" : n === -1 ? "昨天" : n > 1 && n < 7 ? "週" + "日一二三四五六"[d.getDay()] : md(d); };
const WIDE = window.matchMedia ? matchMedia("(min-width:1281px)") : { matches: false };
function placeQT() {}
try { WIDE.addEventListener("change", () => { const a = document.activeElement, f = a && a.id === "qtIn"; placeQT(); if (f) $("#qtIn").focus(); }); } catch (e) {}
function renderQT(m, isP) {
  const el = $("#qtodo"); if (!el) return;
  if (!PERSONAL || !isP) { el.hidden = true; return; }
  el.hidden = false;
  const ib = m.P.find(p => p.inbox);
  if (!ib) { el.innerHTML = `<div class="qt-hd"><h2>Quick to-do</h2></div><p class="empty" style="margin:0 0 6px">還沒有 Quick to-do 清單。</p><button type="button" class="btn sm dark" data-qtsetup>Set up Quick to-do</button>`; return; }
  const all = m.T.filter(t => t.pid === ib.id && t.status !== "取消");
  const ext = [...m.T.filter(t => t.pid !== ib.id && LIVE(t.status) && t.due && days(t.due) <= 0).map(t => ({ ...t, ext: true })),
    ...m.P.filter(p => !p.inbox && LIVE(p.status) && p.due && days(p.due) <= 0).map(p => ({ id: p.id, pid: p.id, content: p.name + "（專案期限）", due: p.due, row: 0, ext: true }))];
  const open = [...all.filter(t => t.status !== "完成"), ...ext].sort((a, b) => (a.due ? +a.due : 9e15) - (b.due ? +b.due : 9e15) || (a.ext ? 1 : 0) - (b.ext ? 1 : 0) || a.row - b.row);
  const LIM = 5, shown = S.qtAll ? open : open.slice(0, LIM);
  const done = all.filter(t => t.status === "完成").sort((a, b) => (b.done ? +b.done : 0) - (a.done ? +a.done : 0) || b.row - a.row).slice(0, 12);
  const grp = t => !t.due ? 4 : days(t.due) < 0 ? 0 : days(t.due) === 0 ? 1 : days(t.due) <= 7 ? 2 : 3, GN = ["逾期", "今天", "這週", "之後", "無期限"];
  const extItem = t => { const dl = days(t.due); return `<li class="qt-i ext"><span class="qt-dot" aria-hidden="true"></span><button type="button" class="qt-tx qt-lnk" data-goto="${esc(t.pid)}" title="開啟專案">${esc(t.content)}</button><span class="qt-meta"><span class="qt-tag ${dl < 0 ? "late" : "now"}">${ICO.cal}${esc(relLab(t.due))}</span><button type="button" class="qt-tag pj" data-goto="${esc(t.pid)}">${esc(m.pName[t.pid] || t.pid)}</button></span><span class="qt-x" aria-hidden="true" style="visibility:hidden"></span></li>`; };
  const item = (t, isDone) => {
    const k = "qte:" + t.id, dl = t.due ? days(t.due) : null, dc = isDone ? "" : dl === null ? "" : dl < 0 ? " late" : dl === 0 ? " now" : "";
    const tx = k in S.forms ? `<input class="qt-edit" data-qtedit="${esc(t.id)}" value="${esc(t.content)}" aria-label="編輯待辦">` : `<span class="qt-tx" data-qtedt="${esc(t.id)}" title="點一下編輯">${esc(t.content)}</span>`;
    const on = S.confirmTDel === t.id;
    return `<li class="qt-i${isDone ? " done" : ""}" data-qti="${esc(t.id)}"><button type="button" class="qt-ck" data-qtck="${esc(t.id)}" aria-label="${isDone ? "標為未完成" : "完成"}" aria-pressed="${isDone}">${ICO.ck}</button>${tx}
      <span class="qt-meta">${t.rep ? `<button type="button" class="qt-tag rep" data-qtrep="${esc(t.id)}" title="點一下切換重複">${ICO.rep}<span class="rt">${esc(t.rep)}</span></button>` : ""}${isDone ? (t.done ? `<span class="qt-tag">${esc(md(t.done))} 完成</span>` : "") : `<button type="button" class="qt-tag qtd${dc}${t.due ? "" : " ghost"}" data-dp="set" data-dpkey="t:${esc(t.id)}:due" data-val="${iso(t.due)}" title="設定期限">${ICO.cal}${t.due ? esc(relLab(t.due)) : ""}</button>`}${!isDone && !t.rep ? `<button type="button" class="qt-tag ghost" data-qtrep="${esc(t.id)}" title="設定重複">${ICO.rep}</button>` : ""}${!isDone ? (remOf(t) ? `<button type="button" class="qt-tag rem${remOf(t).id === "pending" ? " pend" : ""}" data-rempop="${esc(t.id)}" title="手機提醒（Google 日曆）・點一下修改">${ICO.bell}${esc(remOf(t).tm)}</button>` : `<button type="button" class="qt-tag ghost" data-rempop="${esc(t.id)}" title="設定手機提醒">${ICO.bell}</button>`) : ""}</span>
      <button type="button" class="qt-x${on ? " on" : ""}" data-tdel="${esc(t.id)}" aria-label="刪除">${on ? "Delete?" : ICO.x}</button></li>`;
  };
  let list = "", last = -1;
  shown.forEach(t => { const g = grp(t); if (g !== last) { list += `${last === -1 ? "" : "</ul>"}<div class="qt-g g${g}">${GN[g]}</div><ul class="qt-list">`; last = g; } list += t.ext ? extItem(t) : item(t, false); });
  if (last !== -1) list += "</ul>";
  if (open.length > LIM) list += `<button type="button" class="qt-more" data-qtall>${S.qtAll ? "Show less" : "Show all (" + open.length + ")"}</button>`;
  const nd = draft("qt:due", ""), nr = draft("qt:rep", ""), ndd = pDate(nd), nrem = nd ? draft("qt:rem", "") : "";
  el.innerHTML = `<div class="qt-hd"><h2>Quick to-do</h2>${open.length ? `<span class="qt-n">${open.length}</span>` : ""}<span class="sp"></span>${done.length ? `<button type="button" class="btn link" data-qtdone style="font-size:12px">${S.qtDone ? "Hide done" : "Done (" + done.length + ")"}</button>` : ""}</div>
    <div class="qt-add"><input class="qt-in" id="qtIn" data-k="qt:text" value="${esc(draft("qt:text", ""))}" placeholder="新增待辦，按 Enter 加入" aria-label="新增待辦" enterkeyhint="done" autocomplete="off">
      <span class="qt-tools"><button type="button" class="qt-chip qtd${nd ? " on" : ""}" data-dp="k" data-dpkey="qt:due" data-val="${esc(nd)}" title="期限">${ICO.cal}<span class="${nd ? "" : "lb"}">${nd ? esc(relLab(ndd)) : "期限"}</span></button><button type="button" class="qt-chip${nr ? " on" : ""}" data-qtnrep title="重複">${ICO.rep}<span class="${nr ? "" : "lb"}">${nr || "重複"}</span></button><button type="button" class="qt-chip${nrem ? " on" : ""}" data-rempop="__new" title="手機提醒（Google 日曆）">${ICO.bell}<span class="${nrem ? "" : "lb"}">${nrem || "提醒"}</span></button><button type="button" class="qt-go" data-qtadd aria-label="加入">${ICO.up}</button></span></div>
    ${open.length ? list : `<div class="qt-empty"><span>${ICO.ck}</span>都清空了</div>`}
    ${S.qtDone && done.length ? `<div class="qt-g">已完成</div><ul class="qt-list">${done.map(t => item(t, true)).join("")}</ul>` : ""}`;
}
/* ---------- v55 Google 日曆行程表單（選項讀自 Google 日曆） ---------- */
const GCOL = [["1", "#7986CB", "薰衣草紫"], ["2", "#33B679", "鼠尾草綠"], ["3", "#8E24AA", "葡萄紫"], ["4", "#E67C73", "紅鶴粉"], ["5", "#F6BF26", "香蕉黃"], ["6", "#F4511E", "橘子橙"], ["7", "#039BE5", "孔雀藍"], ["8", "#616161", "石墨灰"], ["9", "#3F51B5", "藍莓藍"], ["10", "#0B8043", "羅勒綠"], ["11", "#D50000", "番茄紅"]];
const P2 = n => String(n).padStart(2, "0"), hm = x => P2(x.getHours()) + ":" + P2(x.getMinutes());
const CALH = Array.from({ length: 24 }, (_, i) => P2(i)), CALM = Array.from({ length: 12 }, (_, i) => P2(i * 5));
const durLab = m => m < 60 ? m + " 分鐘" : (m % 60 ? (m / 60).toFixed(1).replace(/\.0$/, "") : m / 60) + " 小時";
const CALDUR = [15, 30, 45, 60, 90, 120, 180, 240, 480].map(m => [String(m), durLab(m)]);
const REMMIN = [0, 5, 10, 15, 30, 60, 120, 1440, 2880, 10080];
const remLab = m => m === 0 ? "準時" : m % 10080 === 0 ? m / 10080 + " 週前" : m % 1440 === 0 ? m / 1440 + " 天前" : m % 60 === 0 ? m / 60 + " 小時前" : m + " 分鐘前";
const EMRE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const CM = { list: null, all: null, loading: false, err: "", hist: [], defRem: null, primary: "", role: {} };
async function loadCalMeta(force) {
  if (!MCP || CM.loading || (CM.list && !force)) return; CM.loading = true;
  const a = addD(today, -120), b = addD(today, 60), C = { cache: { staleTime: 600000, gcTime: 86400000 } };
  const [lc, le] = await Promise.allSettled([
    MCP.callTool("Google Calendar", "list_calendars", { pageSize: 100 }, C),
    MCP.callTool("Google Calendar", "list_events", { startTime: iso(a) + "T00:00:00", endTime: iso(b) + "T00:00:00", orderBy: "startTime", pageSize: 250 }, C)]);
  if (lc.status === "fulfilled") { const cs = (lc.value.payload && lc.value.payload.calendars) || []; CM.all = cs.filter(c => c.id); CM.list = cs.filter(c => c.id && !/#(holiday|contacts|weeknum)@|group\.v\.calendar/.test(c.id)); CM.err = ""; }
  else { CM.list = []; CM.err = (lc.reason && lc.reason.code) || "error"; }
  if (le.status === "fulfilled") { const pl = le.value.payload || {}; CM.hist = (pl.events || []).filter(e => e.status !== "cancelled"); if (pl.defaultReminders) CM.defRem = pl.defaultReminders; if (pl.summary) CM.primary = pl.summary; }
  CM.loading = false; if (S.calFor) drawCal(); if (S.calPick) render(true);
}
function calSug() {
  const ev = (CM.hist || []).concat(S.calRaw || []), seen = new Set(), tit = [], loc = [], gst = [], tpl = [];
  ev.slice().reverse().forEach(e => {
    if (isRemEv(e)) return;
    const s = (e.summary || "").trim(); if (s && !seen.has("t" + s)) { seen.add("t" + s); tit.push(s); tpl.push(e); }
    const l = (e.location || "").trim(); if (l && !seen.has("l" + l)) { seen.add("l" + l); loc.push(l); }
    (e.attendees || []).forEach(x => { if (x.self || x.resource || !x.email) return; const k = "g" + x.email.toLowerCase(); if (!seen.has(k)) { seen.add(k); gst.push(x); } });
  });
  return { tit: tit.slice(0, 40), loc: loc.slice(0, 30), gst: gst.slice(0, 40), tpl: tpl.slice(0, 15) };
}
function calTpl(id) {
  const e = calSug().tpl.find(x => x.id === id); if (!e) return;
  const D = S.drafts, sd = e.start && (e.start.dateTime || e.start.date), ed = e.end && (e.end.dateTime || e.end.date), all = !(e.start && e.start.dateTime);
  D["cal:title"] = e.summary || ""; D["cal:loc"] = e.location || ""; D["cal:allday"] = all; D["cal:color"] = e.colorId || "";
  if (!all && sd && ed) { const st = new Date(sd), en = new Date(ed); D["cal:h"] = P2(st.getHours()); D["cal:m"] = P2(st.getMinutes() - st.getMinutes() % 5); D["cal:dur"] = String(Math.max(5, Math.round((en - st) / 60000))); }
  else if (all && sd && ed) { const x = pDate(sd), y = pDate(ed); D["cal:days"] = String(Math.max(1, Math.min(14, Math.round((y - x) / 864e5)))); }
  S.calGuests = (e.attendees || []).filter(x => !x.self && !x.resource && x.email).map(x => x.email); if (S.calGuests.length) S.calMore = true;
  if (e.organizer && e.organizer.email && CM.list && CM.list.some(c => c.id === e.organizer.email)) D["cal:cal"] = e.organizer.email;
}
function calInit(o) {
  S.calErr = ""; S.calBusy = false; S.calMore = false; S.calGuests = []; S.calRemDef = true; S.calRems = [];
  let last = ""; try { last = localStorage.getItem("kb.calId") || ""; } catch (e) {}
  Object.keys(S.drafts).filter(k => k.startsWith("cal:")).forEach(k => delete S.drafts[k]);
  Object.assign(S.drafts, { "cal:h": "09", "cal:m": "00", "cal:dur": "60", "cal:days": "1", "cal:rep": "", "cal:cnt": "", "cal:cal": last, "cal:color": "", "cal:avail": "AVAILABILITY_BUSY", "cal:vis": "default", "cal:notif": "ALL", "cal:allday": false, "cal:loc": "", "cal:guest": "" }, o);
  drawCal(); loadCalMeta(); const t = $("#calTitle"); if (t) t.focus();
}
function openEvent(dIso) { S.calFor = "__evt"; S.calEdit = null; const d = pDate(dIso) || today; calInit({ "cal:title": "", "cal:date": iso(days(d) < 0 ? today : d), "cal:desc": "（由看板建立）" }); }
function openCal(id) { const tk = S.m && S.m.tById[id]; if (!tk) return; S.calFor = id; S.calEdit = null; const pj = S.m.pName[tk.pid] || "";
  calInit({ "cal:title": tk.content, "cal:date": iso(tk.due && days(tk.due) >= 0 ? tk.due : today), "cal:dur": "30", "cal:desc": tk.id + (pj ? "｜" + pj : "") + "（由看板建立）" }); }
const evMeet = e => !!(e.hangoutLink || e.conferenceUrl || (e.conferenceData && (e.conferenceData.entryPoints || e.conferenceData.videoEntryPoint)));
const evFree = e => e.availability === "AVAILABILITY_FREE" || e.transparency === "transparent";
function openEditEvent(key) {
  const e = S.evMap && S.evMap[key]; if (!e) return;
  const cid = e._cal || "primary", role = CM.role[cid] || "owner";
  if (!["owner", "writer"].includes(role) || (e.organizer && !e.organizer.self)) { if (e.htmlLink) window.open(e.htmlLink, "_blank", "noopener"); else toast("這個日曆是唯讀的，無法修改", true); return; }
  S.calFor = "__edit"; S.calEdit = { key, cid, id: e.id, recur: e.recurringEventId || "", e, scope: "one", del: false };
  const sd = e.start && (e.start.dateTime || e.start.date), ed = e.end && (e.end.dateTime || e.end.date), all = !(e.start && e.start.dateTime);
  const o = { "cal:title": e.summary || "", "cal:loc": e.location || "", "cal:desc": e.description || "", "cal:color": e.colorId || "", "cal:allday": all, "cal:cal": cid === "primary" ? (CM.primary || "") : cid, "cal:avail": evFree(e) ? "AVAILABILITY_FREE" : "AVAILABILITY_BUSY", "cal:vis": e.visibility || "default", "cal:meet": evMeet(e) };
  if (all) { const x = pDate(sd), y = pDate(ed) || addD(x, 1); o["cal:date"] = iso(x); o["cal:days"] = String(Math.max(1, Math.round((y - x) / 864e5))); }
  else { const st = new Date(sd), en = new Date(ed || sd); o["cal:date"] = iso(st); o["cal:h"] = P2(st.getHours()); o["cal:m"] = P2(st.getMinutes()); o["cal:dur"] = String(Math.max(5, Math.round((en - st) / 60000))); }
  calInit(o);
  S.calGuests = (e.attendees || []).filter(x => !x.self && !x.resource && x.email).map(x => x.email);
  const ov = e.overrideReminders || (e.reminders && e.reminders.overrides);
  if (e.useDefaultReminders === false || (e.reminders && e.reminders.useDefault === false) || (ov && ov.length)) { S.calRemDef = false; S.calRems = (ov || []).map(r => ({ method: r.method, minutes: +r.minutes })); }
  S.calMore = !!(S.calGuests.length || o["cal:desc"]);
  drawCal();
}
function calRR(d) {
  const r = S.drafts["cal:rep"]; if (!r) return "";
  const BY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][d.getDay()], nth = Math.ceil(d.getDate() / 7), nn = nth >= 5 ? -1 : nth;
  let x = r === "WEEKDAY" ? "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR" : r === "WEEKLY" ? "FREQ=WEEKLY;BYDAY=" + BY : r === "MONTHLY" ? "FREQ=MONTHLY;BYMONTHDAY=" + d.getDate() : r === "MONTHNTH" ? "FREQ=MONTHLY;BYDAY=" + nn + BY : r === "YEARLY" ? "FREQ=YEARLY" : "FREQ=DAILY";
  const c = S.drafts["cal:cnt"] || "";
  if (/^\d+$/.test(c)) x += ";COUNT=" + c;
  else if (/^U\d+$/.test(c)) { const u = new Date(d.getFullYear(), d.getMonth() + +c.slice(1), d.getDate()); x += ";UNTIL=" + iso(u).replace(/-/g, "") + (S.drafts["cal:allday"] ? "" : "T155959Z"); }
  return "RRULE:" + x;
}
function addGuest(v, quiet) {
  const raw = String(v ?? S.drafts["cal:guest"] ?? "").trim(); if (!raw) return true;
  const parts = raw.split(/[\s,;，、]+/).filter(Boolean), bad = parts.filter(x => !EMRE.test(x));
  parts.filter(x => EMRE.test(x)).forEach(x => { if (!S.calGuests.some(y => y.toLowerCase() === x.toLowerCase())) S.calGuests.push(x); });
  S.drafts["cal:guest"] = bad.join(", "); S.calErr = bad.length ? "Email 格式不對：" + bad.join(", ") : "";
  if (!quiet) { drawCal(); const gi = $("#calGuest"); gi && gi.focus(); }
  return !bad.length;
}
function drawCal() {
  let sc = document.getElementById("calScrim"), el = document.getElementById("calpop");
  if (!S.calFor) { sc && sc.remove(); el && el.remove(); return; }
  if (!sc) { sc = document.createElement("div"); sc.id = "calScrim"; sc.className = "cal-scrim"; document.body.appendChild(sc); }
  if (!el) { el = document.createElement("div"); el.id = "calpop"; el.className = "calpop cpx"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Google 日曆行程"); document.body.appendChild(el); }
  const ae = document.activeElement, fk = ae && el.contains(ae) ? (ae.id || (ae.dataset && ae.dataset.k ? "k:" + ae.dataset.k : "")) : "", bs = el.querySelector(".cp-body"), sTop = bs ? bs.scrollTop : 0;
  const D = S.drafts, g = k => D["cal:" + k] ?? "", EDIT = S.calFor === "__edit" && S.calEdit, CE = S.calEdit;
  if (!EDIT && CM.list && CM.list.length && !CM.list.some(c => c.id === g("cal"))) D["cal:cal"] = (CM.list.find(c => c.id === CM.primary) || CM.list[0]).id;
  if (!EDIT && CM.list && !CM.list.length) D["cal:cal"] = "";
  const sel = (k, list, extra = "") => { const v = String(g(k)), L = list.some(([x]) => String(x) === v) || v === "" ? list : list.concat([[v, k === "dur" ? durLab(+v) : v]]); return `<select class="f" data-k="cal:${k}"${extra}>${L.map(([x, l]) => `<option value="${esc(String(x))}"${String(x) === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`; };
  const sg = calSug(), d = pDate(g("date")) || today, all = !!g("allday"), WD = "日一二三四五六", wk = WD[d.getDay()], nth = Math.ceil(d.getDate() / 7);
  const cals = CM.list && CM.list.length ? CM.list.map(c => [c.id, c.id === CM.primary ? "主要日曆・" + (c.summary || c.id) : (c.summary || c.id)]) : [["", CM.loading ? "讀取你的日曆中…" : "主要日曆"]];
  const st = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +g("h") || 0, +g("m") || 0), en = new Date(st.getTime() + (+g("dur") || 60) * 60000), nd = +g("days") || 1;
  const hint = all ? (nd > 1 ? `${md(d)}（${wk}）– ${md(addD(d, nd - 1))}・共 ${nd} 天` : `${md(d)}（${wk}）整天`) : `${md(d)}（${wk}）${hm(st)} – ${hm(en)}${en.getDate() !== st.getDate() ? "（隔天）" : ""}・${durLab(+g("dur") || 60)}`;
  const REP = [["", "不重複"], ["DAILY", "每天"], ["WEEKDAY", "每個工作日（一至五）"], ["WEEKLY", "每週" + wk], ["MONTHLY", "每月 " + d.getDate() + " 日"], ["MONTHNTH", nth >= 5 ? "每月最後一個週" + wk : "每月第 " + nth + " 個週" + wk], ["YEARLY", "每年 " + (d.getMonth() + 1) + "/" + d.getDate()]];
  const col = g("color"), colHex = (GCOL.find(c => c[0] === col) || [])[1] || "";
  const colors = `<div class="cp-cols" role="radiogroup" aria-label="行程顏色"><button type="button" role="radio" aria-checked="${!col}" class="sw def${!col ? " on" : ""}" data-calcolor="" title="跟日曆相同" aria-label="跟日曆相同"></button>${GCOL.map(([id, hx, nm]) => `<button type="button" role="radio" aria-checked="${col === id}" class="sw${col === id ? " on" : ""}" style="--c:${hx}" data-calcolor="${id}" title="${nm}" aria-label="${nm}"></button>`).join("")}<span class="cp-coln">${col ? esc((GCOL.find(c => c[0] === col) || [])[2] || "") : "跟日曆相同"}</span></div>`;
  const defR = CM.defRem && (!g("cal") || g("cal") === CM.primary) ? CM.defRem : null;
  const remOpts = r => { const L = REMMIN.includes(+r.minutes) ? REMMIN : REMMIN.concat([+r.minutes]).sort((x, y) => x - y); return L.map(m => `<option value="${m}"${m === +r.minutes ? " selected" : ""}>${remLab(m)}</option>`).join(""); };
  const rem = S.calRemDef
    ? `<div class="cp-rem"><span class="cp-pill">日曆預設${defR ? "：" + defR.map(r => remLab(r.minutes) + (r.method === "email" ? "（Email）" : "")).join("、") : ""}</span><button type="button" class="btn link sm" data-remcustom>自訂提醒</button></div>`
    : `${S.calRems.map((r, i) => `<div class="cp-remr"><select class="f" data-remi="${i}" data-remf="method" aria-label="提醒方式"><option value="popup"${r.method !== "email" ? " selected" : ""}>通知</option><option value="email"${r.method === "email" ? " selected" : ""}>Email</option></select><select class="f" data-remi="${i}" data-remf="minutes" aria-label="提醒時間">${remOpts(r)}</select><button type="button" class="ib" data-remdel="${i}" aria-label="移除這個提醒">×</button></div>`).join("") || `<p class="cp-hint">不提醒</p>`}
      <div class="cp-rem">${S.calRems.length < 5 ? `<button type="button" class="btn link sm" data-remadd>＋ 新增提醒</button>` : ""}<button type="button" class="btn link sm" data-remdef>改回日曆預設</button></div>`;
  const gl = S.calGuests || [];
  const guests = `<div class="cp-gst">${gl.map((m, i) => `<span class="chipx">${esc(m)}<button type="button" data-gdel="${i}" aria-label="移除 ${esc(m)}">×</button></span>`).join("")}<input class="f" id="calGuest" data-k="cal:guest" list="calGL" value="${esc(g("guest"))}" placeholder="${gl.length ? "再加一位…" : "輸入 email，按 Enter 加入"}" autocomplete="off" inputmode="email"><button type="button" class="btn sm" data-gadd>加入</button></div>
      <datalist id="calGL">${sg.gst.filter(x => !gl.includes(x.email)).map(x => `<option value="${esc(x.email)}">${esc(x.displayName || "")}</option>`).join("")}</datalist>`;
  const more = S.calMore ? `<div class="cp-mo">
      <div class="fld"><span>來賓</span>${guests}</div>
      ${gl.length ? `<label class="fld"><span>邀請通知</span>${sel("notif", [["ALL", "寄邀請 email 給來賓"], ["NONE", "不寄送（只加到行程）"]])}</label>` : ""}
      <label class="cp-ck"><span class="tg"><input type="checkbox" data-k="cal:meet"${g("meet") ? " checked" : ""}${EDIT && evMeet(CE.e) ? " disabled" : ""}><i></i></span>${EDIT && evMeet(CE.e) ? "已有 Google Meet 視訊會議" : "加入 Google Meet 視訊會議"}</label>
      <div class="cp-row"><label class="fld"><span>顯示為</span>${sel("avail", [["AVAILABILITY_BUSY", "忙碌"], ["AVAILABILITY_FREE", "有空"]])}</label><label class="fld"><span>瀏覽權限</span>${sel("vis", [["default", "日曆預設"], ["public", "公開"], ["private", "私人"]])}</label></div>
      <label class="fld"><span>說明</span><textarea class="f" data-k="cal:desc" rows="3">${esc(g("desc"))}</textarea></label></div>` : "";
  const moreSum = [gl.length ? gl.length + " 位來賓" : "", g("meet") ? "Meet" : "", g("avail") === "AVAILABILITY_FREE" ? "有空" : "", g("vis") && g("vis") !== "default" ? (g("vis") === "private" ? "私人" : "公開") : ""].filter(Boolean).join("・");
  el.style.setProperty("--evc", colHex || "var(--accent)");
  el.innerHTML = `<div class="cp-hd">${ICO.cal}<b>${EDIT ? "編輯行程" : S.calFor === "__evt" ? "新增日曆行程" : "加到 Google 日曆"}</b><span class="sp"></span>${!EDIT && sg.tpl.length ? `<select class="f cp-tpl" data-k="cal:tpl" aria-label="從近期行程帶入"><option value="">↺ 從近期行程帶入</option>${sg.tpl.map(e => `<option value="${esc(e.id)}">${esc(e.summary)}</option>`).join("")}</select>` : ""}</div>
  <div class="cp-body">
    <label class="fld"><span>標題</span><input class="f cp-title" id="calTitle" data-k="cal:title" list="calTL" value="${esc(g("title"))}" placeholder="例如：週會" autocomplete="off"></label>
    <datalist id="calTL">${sg.tit.map(x => `<option value="${esc(x)}"></option>`).join("")}</datalist>
    ${EDIT && CE.recur ? `<div class="cp-scope"><span>這是重複行程，要改：</span><span class="rp-seg"><button type="button" data-calscope="one" aria-pressed="${CE.scope !== "all"}">只有這一次</button><button type="button" data-calscope="all" aria-pressed="${CE.scope === "all"}">整個系列</button></span></div>` : ""}
    <div class="cp-row"><label class="fld"><span>日期</span><button type="button" class="f dbtn" data-dp="k" data-dpkey="cal:date" data-val="${esc(g("date"))}"></button></label>
      <div class="fld"><span>全天</span><label class="tg"><input type="checkbox" data-k="cal:allday"${all ? " checked" : ""} aria-label="全天"><i></i><em>${all ? "全天" : "指定時間"}</em></label></div></div>
    ${all ? `<div class="cp-row"><label class="fld"><span>天數</span>${sel("days", Array.from({ length: 14 }, (_, i) => [String(i + 1), (i + 1) + " 天"]))}</label><span></span></div>`
      : `<div class="cp-row"><label class="fld"><span>開始</span><span class="cp-time">${sel("h", CALH.map(h => [h, h]), ' aria-label="時"')}<b>:</b>${sel("m", CALM.map(m => [m, m]), ' aria-label="分"')}</span></label><label class="fld"><span>長度</span>${sel("dur", CALDUR)}</label></div>`}
    <p class="cp-hint cp-sum"><i></i>${esc(hint)}${g("rep") ? "・" + esc((REP.find(r => r[0] === g("rep")) || [])[1] || "") : ""}</p>
    ${EDIT ? `<p class="cp-hint">${CE.recur ? "重複規則" : "要改成重複行程"}請到 Google 日曆設定。</p>` : `<div class="cp-row"><label class="fld"><span>重複</span>${sel("rep", REP)}</label>${g("rep") ? `<label class="fld"><span>重複到</span>${sel("cnt", [["", "不結束"], ["5", "共 5 次"], ["10", "共 10 次"], ["20", "共 20 次"], ["U1", "1 個月後"], ["U3", "3 個月後"], ["U6", "半年後"], ["U12", "一年後"]])}</label>` : "<span></span>"}</div>`}
    <label class="fld"><span>日曆</span>${sel("cal", EDIT && CM.list && !CM.list.some(c => c.id === g("cal")) ? [[g("cal"), calNameOf(CE.cid)]] : cals, EDIT ? ' disabled title="已建立的行程不能換日曆"' : "")}</label>
    <div class="fld"><span>顏色</span>${colors}</div>
    <label class="fld"><span>地點</span><input class="f" data-k="cal:loc" list="calLL" value="${esc(g("loc"))}" placeholder="新增地點" autocomplete="off"></label>
    <datalist id="calLL">${sg.loc.map(x => `<option value="${esc(x)}"></option>`).join("")}</datalist>
    <div class="fld"><span>提醒</span>${rem}</div>
    <button type="button" class="cp-more" data-calmore aria-expanded="${!!S.calMore}"><span>${S.calMore ? "收起更多選項" : "更多選項"}</span><em>${S.calMore ? "" : esc(moreSum || "來賓、Meet、忙碌狀態、說明")}</em><b>${S.calMore ? "▴" : "▾"}</b></button>
    ${more}
  </div>
  ${S.calErr ? `<p class="cp-err">${esc(S.calErr)}</p>` : ""}
  <div class="cp-ft">${EDIT ? `<button type="button" class="btn sm cp-del${CE.del ? " on" : ""}" data-caldel${S.calBusy ? " disabled" : ""}>${CE.del ? (CE.recur && CE.scope === "all" ? "確定刪除整個系列？" : "確定刪除？") : "刪除"}</button>${CE.e.htmlLink ? `<a class="btn link sm" href="${esc(CE.e.htmlLink)}" target="_blank" rel="noopener">Google 日曆 ↗</a>` : ""}` : ""}<span class="cp-src">${CM.loading ? "正在讀取 Google 日曆選項…" : CM.err ? "無法讀取日曆清單，會加到主要日曆" : CM.list ? "日曆、地點、來賓選項來自你的 Google 日曆" : ""}</span><span class="sp"></span><button type="button" class="btn sm" data-calclose>Cancel</button><button type="button" class="btn sm dark" data-calsave${S.calBusy ? " disabled" : ""} title="Ctrl+Enter">${S.calBusy ? (EDIT ? "Saving…" : "Adding…") : EDIT ? "儲存變更" : "Add to calendar"}</button></div>`;
  fmtDates();
  const nb = el.querySelector(".cp-body"); if (nb) nb.scrollTop = sTop;
  if (fk) { const f = fk.startsWith("k:") ? el.querySelector(`[data-k="${CSS.escape(fk.slice(2))}"]`) : document.getElementById(fk); if (f) f.focus({ preventScroll: true }); }
}
async function saveEdit() {
  const CE = S.calEdit, e = CE.e, g = k => S.drafts["cal:" + k] ?? "", title = String(g("title")).trim(), d = pDate(g("date"));
  if (!title || !d) { S.calErr = "請填標題和日期"; drawCal(); return; }
  if (!addGuest(undefined, true)) { S.calMore = true; drawCal(); return; }
  const all = !!g("allday"), f = x => iso(x) + "T" + P2(x.getHours()) + ":" + P2(x.getMinutes()) + ":00";
  let st, en;
  if (all) { st = new Date(d.getFullYear(), d.getMonth(), d.getDate()); en = addD(st, +g("days") || 1); }
  else { st = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +g("h"), +g("m")); en = new Date(st.getTime() + (+g("dur") || 60) * 60000); }
  const series = !!(CE.recur && CE.scope === "all"), cidArg = CE.cid !== "primary" ? { calendarId: CE.cid } : {}, args = { eventId: series ? CE.recur : CE.id, ...cidArg };
  if (title !== (e.summary || "")) args.summary = title;
  const loc = String(g("loc")).trim(), desc = String(g("desc")).trim();
  if (loc !== (e.location || "")) args.location = loc;
  if (desc !== String(e.description || "").trim()) args.description = desc;
  if (g("color") && g("color") !== (e.colorId || "")) args.colorId = g("color");
  if (!g("color") && e.colorId) { S.calErr = "Google 日曆不支援從這裡改回「跟日曆相同」，請選一個顏色，或到 Google 日曆改。"; drawCal(); return; }
  const oAll = !(e.start && e.start.dateTime), os = e.start && (e.start.dateTime || e.start.date), oe = e.end && (e.end.dateTime || e.end.date);
  const oS = oAll ? pDate(os) : new Date(os), oE = oAll ? pDate(oe) : new Date(oe);
  if (series && iso(st) !== iso(oS)) { S.calErr = "整個系列只能改時間；要換成別天，請到 Google 日曆改重複規則，或選「只有這一次」。"; drawCal(); return; }
  const timeChanged = all !== oAll || f(st) !== f(oS) || f(en) !== f(oE);
  const oav = evFree(e) ? "AVAILABILITY_FREE" : "AVAILABILITY_BUSY", av = g("avail") || "AVAILABILITY_BUSY"; if (av !== oav) args.availability = av;
  if ((g("vis") || "default") !== (e.visibility || "default")) args.visibility = g("vis") || "default";
  const ovr = (e.overrideReminders || (e.reminders && e.reminders.overrides) || []), oDef = !(e.useDefaultReminders === false || (e.reminders && e.reminders.useDefault === false) || ovr.length);
  const sig = a => JSON.stringify(a.map(r => [r.method, +r.minutes]).sort());
  if (S.calRemDef) { if (!oDef) args.useDefaultReminders = true; }
  else { const nr = S.calRems.map(r => ({ method: r.method === "email" ? "email" : "popup", minutes: +r.minutes })); if (oDef || sig(nr) !== sig(ovr)) { if (nr.length) args.overrideReminders = nr; else args.useDefaultReminders = false; } }
  const og = (e.attendees || []).filter(x => !x.self && !x.resource && x.email).map(x => x.email), ogl = og.map(x => x.toLowerCase()), ngl = S.calGuests.map(x => x.toLowerCase());
  const addG = S.calGuests.filter(x => !ogl.includes(x.toLowerCase())), remG = og.filter(x => !ngl.includes(x.toLowerCase()));
  if (addG.length) args.addedAttendees = addG.map(x => ({ email: x })); if (remG.length) args.removedAttendeeEmails = remG;
  if (g("meet") && !evMeet(e)) args.addGoogleMeetUrl = true;
  if (!timeChanged && !Object.keys(args).some(k => !["eventId", "calendarId"].includes(k))) { S.calFor = null; S.calEdit = null; drawCal(); toast("沒有變更"); return; }
  args.notificationLevel = og.length || addG.length ? (g("notif") || "ALL") : "NONE";
  S.calBusy = true; S.calErr = ""; drawCal();
  try {
    if (timeChanged) {
      let s2 = st, e2 = en;
      if (series) {
        const r = await MCP.callTool("Google Calendar", "get_event", { eventId: CE.recur, ...cidArg }, { cache: false }), se = (r && r.payload) || {};
        const b0 = se.start && (se.start.dateTime ? new Date(se.start.dateTime) : pDate(se.start.date));
        if (b0) { const instD = new Date(oS.getFullYear(), oS.getMonth(), oS.getDate()), delta = Math.round((new Date(st.getFullYear(), st.getMonth(), st.getDate()) - instD) / 864e5), nb = addD(new Date(b0.getFullYear(), b0.getMonth(), b0.getDate()), delta);
          s2 = all ? nb : new Date(nb.getFullYear(), nb.getMonth(), nb.getDate(), st.getHours(), st.getMinutes()); e2 = new Date(s2.getTime() + (en - st)); }
      }
      args.startTime = f(s2); args.endTime = f(e2); if (all || oAll) args.allDay = all;
    }
    await MCP.callTool("Google Calendar", "update_event", args);
    if (S.calEdit === CE) { S.calFor = null; S.calEdit = null; S.calBusy = false; drawCal(); } toast("已更新" + (series ? "整個系列" : "") + "：" + title);
    try { await MCP.invalidate("Google Calendar", "list_events"); } catch (er) {}
  } catch (er) { const c = er && er.code, msg = c === "approval_required" || c === "not_in_manifest" ? "需要允許這個頁面修改日曆行程，再按一次並在跳出視窗按允許。" : "更新失敗：" + (er && er.message ? er.message : c || "未知錯誤"); if (S.calEdit === CE) { S.calBusy = false; S.calErr = msg; drawCal(); } else toast(msg, true); }
}
async function delEvent() {
  const CE = S.calEdit; if (!CE) return;
  if (!CE.del) { CE.del = true; drawCal(); setTimeout(() => { if (S.calEdit === CE && CE.del && !S.calBusy) { CE.del = false; drawCal(); } }, 5000); return; }
  const e = CE.e, series = !!(CE.recur && CE.scope === "all"), args = { eventId: series ? CE.recur : CE.id }; if (CE.cid !== "primary") args.calendarId = CE.cid;
  args.notificationLevel = (e.attendees || []).some(x => !x.self && !x.resource) ? "ALL" : "NONE";
  S.calBusy = true; S.calErr = ""; drawCal();
  try { await MCP.callTool("Google Calendar", "delete_event", args); if (S.calEdit === CE) { S.calFor = null; S.calEdit = null; S.calBusy = false; drawCal(); } toast("已刪除" + (series ? "整個系列" : "") + "：" + (e.summary || "")); try { await MCP.invalidate("Google Calendar", "list_events"); } catch (er) {} }
  catch (er) { const c = er && er.code, msg = c === "approval_required" || c === "not_in_manifest" ? "需要允許這個頁面刪除日曆行程，再按一次並在跳出視窗按允許。" : "刪除失敗：" + (er && er.message ? er.message : c || "未知錯誤"); if (S.calEdit === CE) { S.calBusy = false; CE.del = false; S.calErr = msg; drawCal(); } else toast(msg, true); }
}
async function saveCal() {
  if (S.calFor === "__edit" && S.calEdit) return saveEdit();
  const g = k => S.drafts["cal:" + k] ?? "", title = String(g("title")).trim(), d = pDate(g("date"));
  if (!title || !d) { S.calErr = "請填標題和日期"; drawCal(); const ti = $("#calTitle"); ti && ti.focus(); return; }
  if (!addGuest(undefined, true)) { S.calMore = true; drawCal(); return; }
  const all = !!g("allday"), f = x => iso(x) + "T" + P2(x.getHours()) + ":" + P2(x.getMinutes()) + ":00";
  let st, en;
  if (all) { st = new Date(d.getFullYear(), d.getMonth(), d.getDate()); en = addD(st, +g("days") || 1); }
  else { st = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +g("h"), +g("m")); en = new Date(st.getTime() + (+g("dur") || 60) * 60000); }
  const args = { summary: title, startTime: f(st), endTime: f(en) };
  if (all) args.allDay = true;
  if (g("cal")) args.calendarId = g("cal");
  if (g("color")) args.colorId = g("color");
  const loc = String(g("loc")).trim(); if (loc) args.location = loc;
  const desc = String(g("desc")).trim(); if (desc) args.description = desc;
  const rr = calRR(d); if (rr) args.recurrenceData = [rr];
  if (S.calRemDef) args.useDefaultReminders = true; else if (S.calRems.length) args.overrideReminders = S.calRems.map(r => ({ method: r.method === "email" ? "email" : "popup", minutes: +r.minutes })); else args.useDefaultReminders = false;
  if (S.calGuests.length) { args.attendees = S.calGuests.map(e => ({ email: e })); args.notificationLevel = g("notif") || "ALL"; }
  if (g("meet")) args.addGoogleMeetUrl = true;
  if (g("avail") === "AVAILABILITY_FREE") args.availability = "AVAILABILITY_FREE";
  if (g("vis") && g("vis") !== "default") args.visibility = g("vis");
  S.calBusy = true; S.calErr = ""; drawCal();
  try {
    await MCP.callTool("Google Calendar", "create_event", args);
    try { if (g("cal")) localStorage.setItem("kb.calId", g("cal")); } catch (e) {}
    S.calFor = null; drawCal(); toast("已加到 Google 日曆：" + md(st) + (all ? "（全天）" : " " + hm(st)) + (rr ? "・重複" : "") + (S.calGuests.length ? "・已邀 " + S.calGuests.length + " 人" : ""));
    try { await MCP.invalidate("Google Calendar", "list_events"); } catch (e) {}
  } catch (e) { S.calBusy = false; const c = e && e.code; S.calErr = c === "approval_required" || c === "not_in_manifest" ? "需要允許這個頁面建立日曆行程，再按一次並在跳出視窗按允許。" : c === "server_not_connected" || c === "needs_reauth" ? "Google 日曆未連線，請到 claude.ai 設定 → 連接器連接。" : "建立失敗：" + (e && e.message ? e.message : c || "未知錯誤"); drawCal(); }
}
/* ---------- v56 手機提醒：Quick to-do ⇄ Google 日曆 ---------- */
const REM_TAG = "看板待辦";
const isRemEv = e => /^☐ /.test(e.summary || "") && String(e.description || "").includes(REM_TAG);
const remOf = t => { const [tm, id] = String((t && t.rem) || "").split("|"); return /^\d\d:\d\d$/.test(tm || "") ? { tm, id: id || "" } : null; };
function remArgs(t, date, tm) {
  const [h, mi] = tm.split(":").map(Number), st = new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, mi), en = new Date(st.getTime() + 15 * 60000);
  const f = x => iso(x) + "T" + P2(x.getHours()) + ":" + P2(x.getMinutes()) + ":00";
  return { summary: "☐ " + t.content, startTime: f(st), endTime: f(en), overrideReminders: [{ method: "popup", minutes: 0 }], availability: "AVAILABILITY_FREE", colorId: "5", description: REM_TAG + " " + t.id + "（由看板建立；在看板完成或刪除時會自動移除）" };
}
async function remMake(t, date, tm) { const r = await MCP.callTool("Google Calendar", "create_event", remArgs(t, date, tm)); const id = r && r.payload && r.payload.id; if (!id) throw { code: "no_id", message: "Google 日曆沒有回傳行程編號，提醒未連結。" }; return id; }
async function remDel(eid) {
  if (!eid || eid === "pending") return;
  try { await MCP.callTool("Google Calendar", "delete_event", { eventId: eid, notificationLevel: "NONE" }); }
  catch (e) { const c = String((e && (e.code || "")) + " " + (e && e.message || "")); if (!/404|410|not.?found|not be found|deleted|gone/i.test(c)) throw e; }
}
async function remLive(row) { const v = await get(`'任務細項'!Q${row}`); return remOf({ rem: (v[0] || [])[0] || "" }); }
async function remRefresh() { try { await MCP.invalidate("Google Calendar", "list_events"); } catch (e) {} }
function setRem(id, tm, date) {
  const t = S.m && S.m.tById[id]; if (!t || !MCP) return;
  const old = remOf(t), row = t.row, newDue = date && (!t.due || iso(t.due) !== iso(date)) ? date : null, d = newDue || t.due;
  if (tm && !d) return;
  localSet("t", row, 16, tm ? tm + "|pending" : ""); if (newDue) localSet("t", row, 9, iso(newDue));
  render(true);
  const snap = { id: t.id, content: t.content };
  bg(KT, async () => {
    await verifyId("t", row, id);
    if (newDue) await put(`'任務細項'!J${row}`, [[iso(newDue)]]);
    const live = await remLive(row); if (live && live.id) { await remDel(live.id); await put(`'任務細項'!Q${row}`, [[""]]); }
    let v = ""; if (tm) v = tm + "|" + await remMake(snap, d, tm);
    await put(`'任務細項'!Q${row}`, [[v]]); await remRefresh();
  }, tm ? "🔔 " + relLab(d) + " " + tm + " 手機會提醒" : "已取消手機提醒");
}
function remDrop(t) {
  const r = remOf(t); if (!r) return; const row = t.row, id = t.id;
  localSet("t", row, 16, "");
  bg(KT, async () => { await verifyId("t", row, id); const live = await remLive(row); if (live && live.id) await remDel(live.id); await put(`'任務細項'!Q${row}`, [[""]]); await remRefresh(); });
}
/* popover */
function openRemPop(id, anchor) {
  const rc = anchor.getBoundingClientRect(), t = id === "__new" ? null : S.m && S.m.tById[id];
  const cur = id === "__new" ? (S.drafts["qt:rem"] || "") : ((remOf(t) || {}).tm || "");
  const hasDue = id === "__new" ? !!S.drafts["qt:due"] && days(pDate(S.drafts["qt:due"])) >= 0 : !!(t && t.due && days(t.due) >= 0);
  let tm = cur;
  if (!tm) { const n = new Date(); tm = n.getHours() < 8 ? "09:00" : n.getHours() >= 21 ? "09:00" : P2(n.getHours() + 1) + ":00"; }
  const day = hasDue ? "" : (new Date().getHours() >= 21 ? "tmr" : "today");
  S.remPop = { id, x: rc.left, y: rc.bottom, top: rc.top, tm, day, cur };
  drawRemPop();
}
function remPopDate() { const P = S.remPop; if (!P) return null; const td = new Date(); td.setHours(0, 0, 0, 0); if (P.day === "today") return td; if (P.day === "tmr") return addD(td, 1);
  if (P.id === "__new") return pDate(S.drafts["qt:due"]); const t = S.m && S.m.tById[P.id]; return t && t.due; }
function drawRemPop() {
  let sc = document.getElementById("remScrim"), el = document.getElementById("rempop"), P = S.remPop;
  if (!P) { sc && sc.remove(); el && el.remove(); return; }
  if (!sc) { sc = document.createElement("div"); sc.id = "remScrim"; sc.className = "rem-scrim"; document.body.appendChild(sc); }
  if (!el) { el = document.createElement("div"); el.id = "rempop"; el.className = "rempop"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "手機提醒"); document.body.appendChild(el); }
  const [hh, mm] = P.tm.split(":"), d = remPopDate(), t = P.id === "__new" ? null : S.m && S.m.tById[P.id];
  const past = d && days(d) <= 0 && (+hh * 60 + +mm) <= (new Date().getHours() * 60 + new Date().getMinutes());
  const hasDue = !P.day, overdue = t && t.due && days(t.due) < 0;
  const QUICK = ["09:00", "12:00", "15:00", "18:00", "21:00"];
  el.innerHTML = `<div class="rp-hd">${ICO.bell}<b>手機提醒</b>${t ? `<span class="rp-sub">${esc(t.content)}</span>` : ""}</div>
    <div class="rp-row"><span class="rp-lb">日期</span>${hasDue ? `<span class="rp-day">${esc(relLab(d))}・${esc(md(d))}<em>（跟著期限）</em></span>` : `<span class="rp-seg">${overdue ? `<em class="rp-od">已逾期，期限會一併改成這天：</em>` : ""}<button type="button" data-rpday="today" aria-pressed="${P.day === "today"}">今天</button><button type="button" data-rpday="tmr" aria-pressed="${P.day === "tmr"}">明天</button></span>`}</div>
    <div class="rp-row"><span class="rp-lb">時間</span><span class="rp-quick">${QUICK.map(q => `<button type="button" data-rptm="${q}" aria-pressed="${q === P.tm}">${q}</button>`).join("")}</span></div>
    <div class="rp-row"><span class="rp-lb"></span><span class="rp-time"><select class="f" id="rpH" aria-label="時">${CALH.map(h => `<option${h === hh ? " selected" : ""}>${h}</option>`).join("")}</select><b>:</b><select class="f" id="rpM" aria-label="分">${(CALM.includes(mm) ? CALM : CALM.concat([mm]).sort()).map(m => `<option${m === mm ? " selected" : ""}>${m}</option>`).join("")}</select></span></div>
    ${past ? `<p class="rp-warn">這個時間已經過了，手機不會跳通知。</p>` : ""}
    <p class="rp-note">會在 Google 日曆建立「☐ 待辦」行程（不佔忙碌時段），手機的 Google 日曆 app 準時通知；完成或刪除待辦時自動移除。</p>
    <div class="rp-ft">${P.cur ? `<button type="button" class="btn link sm" data-rpclear>取消提醒</button>` : ""}${t ? `<button type="button" class="btn link sm" data-rpfull>完整日曆表單…</button>` : ""}<span class="sp"></span><button type="button" class="btn sm" data-rpclose>Cancel</button><button type="button" class="btn sm dark" data-rpok>${P.cur ? "更新" : "設定提醒"}</button></div>`;
  const W = Math.min(330, innerWidth - 24), mob = innerWidth < 560;
  el.style.width = W + "px";
  if (mob) { el.style.left = "50%"; el.style.top = ""; el.style.bottom = "0"; el.classList.add("sheet"); }
  else { el.classList.remove("sheet"); el.style.bottom = ""; const hgt = el.offsetHeight || 300; let x = Math.min(Math.max(12, P.x - W / 2 + 14), innerWidth - W - 12), y = P.y + 8; if (y + hgt > innerHeight - 12) y = Math.max(12, P.top - hgt - 8); el.style.left = x + "px"; el.style.top = y + "px"; }
}
addEventListener("resize", () => { if (S.remPop) drawRemPop(); });
function remPopOk() {
  const P = S.remPop; if (!P) return; const tm = P.tm, d = remPopDate();
  if (P.id === "__new") { S.drafts["qt:rem"] = tm; if (P.day && d) S.drafts["qt:due"] = iso(d); S.remPop = null; drawRemPop(); render(true); const qi = $("#qtIn"); qi && qi.focus(); return; }
  S.remPop = null; drawRemPop(); setRem(P.id, tm, P.day ? d : null);
}
function qtAdd() {
  const m = S.m, ib = m && m.P.find(p => p.inbox), text = (S.drafts["qt:text"] || "").trim();
  if (!ib || !MCP) return; if (!text) { $("#qtIn") && $("#qtIn").focus(); return; }
  const due = S.drafts["qt:due"] || "", rep = S.drafts["qt:rep"] || "", rem = due ? (S.drafts["qt:rem"] || "") : "";
  const vals = [ib.label, null, text, null, null, "待開始", "0%", TODAY, due || null];
  localAppend("t", [1, 3], row => ["T" + String(row - 1).padStart(3, "0"), ib.label, ib.name, text, "", "", "待開始", "0%", TODAY, due, "", "", "", 0, rep, "", rem ? rem + "|pending" : ""]);
  ["qt:text", "qt:due", "qt:rep", "qt:rem"].forEach(k => delete S.drafts[k]);
  render(true); const qi = $("#qtIn"); if (qi) qi.focus();
  const seen = [...document.querySelectorAll("#qtodo .qt-tx")].some(x => x.textContent === text);
  if (!seen) toast("已加入「" + text + "」· 收在 Show all 裡");
  bg(KT, async () => { const row = await appendRow("t", "B", "J", vals, [1, 3]);
    let v = ""; if (rem) { try { v = rem + "|" + await remMake({ id: "T" + String(row - 1).padStart(3, "0"), content: text }, pDate(due), rem); } catch (e) { await put(`'任務細項'!O${row}:Q${row}`, [[rep, "", ""]]); throw e; } }
    await put(`'任務細項'!O${row}:Q${row}`, [[rep, "", v]]); if (v) await remRefresh(); }, rem ? "已加入・🔔 " + relLab(pDate(due)) + " " + rem + " 手機提醒" : "已加入");
}
async function appendRow(sheetKey, startCol, endCol, values, checkCols) {
  const fresh = await get(`'${SH[sheetKey]}'!A2:${endCol}${sheetKey === "t" ? 600 : sheetKey === "l" ? 2000 : 1000}`);
  let last = 1; fresh.forEach((r, i) => { if (checkCols.some(j => r[j] !== undefined && r[j] !== "")) last = i + 2; });
  const row = last + 1;
  await put(`'${SH[sheetKey]}'!${startCol}${row}:${endCol}${row}`, [values]);
  return row;
}

/* ---------- 事件 ---------- */
document.addEventListener("click", async e => {
  const t = e.target;
  if (t.id === "dpScrim" || t.closest("[data-dpclose]")) { DP.open = false; drawDP(); return; }
  const dpn = t.closest("[data-dpnav]"); if (dpn) { DP.m = new Date(DP.m.getFullYear(), DP.m.getMonth() + +dpn.dataset.dpnav, 1); drawDP(); return; }
  const dpd = t.closest("[data-dpday]"); if (dpd) { pickDP(dpd.dataset.dpday); return; }
  if (t.closest("[data-dptoday]")) { pickDP(TODAY); return; }
  if (t.closest("[data-dpclear]")) { pickDP(""); return; }
  const db = t.closest(".dbtn, .qtd"); if (db) { openDP(db); return; }
  if (t.closest("[data-qtadd]")) { qtAdd(); return; }
  const rpo = t.closest("[data-rempop]"); if (rpo) { openRemPop(rpo.dataset.rempop, rpo); return; }
  if (S.remPop) {
    if (t.id === "remScrim" || t.closest("[data-rpclose]")) { S.remPop = null; drawRemPop(); return; }
    const rpd = t.closest("[data-rpday]"); if (rpd) { S.remPop.day = rpd.dataset.rpday; drawRemPop(); return; }
    const rpt = t.closest("[data-rptm]"); if (rpt) { S.remPop.tm = rpt.dataset.rptm; drawRemPop(); return; }
    if (t.closest("[data-rpok]")) { remPopOk(); return; }
    if (t.closest("[data-rpfull]")) { const id = S.remPop.id; S.remPop = null; drawRemPop(); openCal(id); return; }
    if (t.closest("[data-rpclear]")) { const id = S.remPop.id; S.remPop = null; drawRemPop(); if (id === "__new") { delete S.drafts["qt:rem"]; render(true); } else setRem(id, null, null); return; }
  }
  const cf = t.closest("[data-calfor]"); if (cf) { openCal(cf.dataset.calfor); return; }
  const ne = t.closest("[data-newevent]"); if (ne) { openEvent(ne.dataset.newevent); return; }
  if (t.id === "calScrim" || t.closest("[data-calclose]")) { S.calFor = null; S.calEdit = null; S.calBusy = false; drawCal(); return; }
  if (t.closest("[data-calsave]")) { if (!S.calBusy) saveCal(); return; }
  const eve = t.closest("[data-evedit]"); if (eve && eve.dataset.evedit) { openEditEvent(eve.dataset.evedit); return; }
  if (t.closest("[data-calpick]")) { S.calPick = !S.calPick; render(true); return; }
  if (S.calFor && t.closest("#calpop")) {
    const csc = t.closest("[data-calscope]"); if (csc && S.calEdit) { S.calEdit.scope = csc.dataset.calscope; S.calEdit.del = false; drawCal(); return; }
    if (t.closest("[data-caldel]")) { if (!S.calBusy) delEvent(); return; }
    const cc = t.closest("[data-calcolor]"); if (cc) { S.drafts["cal:color"] = cc.dataset.calcolor; drawCal(); return; }
    if (t.closest("[data-calmore]")) { S.calMore = !S.calMore; drawCal(); if (S.calMore) { const b = $("#calpop .cp-mo"); b && b.scrollIntoView({ block: "nearest", behavior: "smooth" }); } return; }
    if (t.closest("[data-remcustom]")) { S.calRemDef = false; if (!S.calRems.length) S.calRems = (CM.defRem && CM.defRem.length ? CM.defRem : [{ method: "popup", minutes: 10 }]).map(r => ({ method: r.method, minutes: +r.minutes })); drawCal(); return; }
    if (t.closest("[data-remdef]")) { S.calRemDef = true; drawCal(); return; }
    if (t.closest("[data-remadd]")) { const used = S.calRems.map(r => r.minutes); S.calRems.push({ method: "popup", minutes: [10, 30, 60, 1440, 0].find(m => !used.includes(m)) ?? 30 }); drawCal(); return; }
    const rd = t.closest("[data-remdel]"); if (rd) { S.calRems.splice(+rd.dataset.remdel, 1); drawCal(); return; }
    const gd = t.closest("[data-gdel]"); if (gd) { S.calGuests.splice(+gd.dataset.gdel, 1); drawCal(); const gi = $("#calGuest"); gi && gi.focus(); return; }
    if (t.closest("[data-gadd]")) { addGuest(); return; }
  }
  const thd = t.closest("[data-thead]"); if (thd && !t.closest("button,a,select,input,textarea,label,[data-edit],[data-dp]") && !String(getSelection() || "")) { const id = thd.dataset.thead; S.tOpen.delete(id); Object.keys(S.forms).forEach(k => { if (k.includes(id)) delete S.forms[k]; }); persist(); render(true); const el = document.querySelector(`.ti [data-topen="${CSS.escape(id)}"]`); if (el && el.getBoundingClientRect().top < 70) toTop(el.closest(".ti")); return; }
  const to = t.closest("[data-topen]"); if (to) { const id = to.dataset.topen, opening = !S.tOpen.has(id); if (opening) S.tOpen.add(id); else { S.tOpen.delete(id); Object.keys(S.forms).forEach(k => { if (k.includes(id)) delete S.forms[k]; }); } persist(); render(true); const el = document.querySelector(`.ti [data-topen="${CSS.escape(id)}"]`); if (opening) reveal(el && el.closest(".ti")); else if (el) { const r = el.getBoundingClientRect(); if (r.top < 70) toTop(el.closest(".ti")); } return; }
  if (t.closest("[data-collapseall]")) { S.open.clear(); persist(); render(true); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
  const xw = t.closest("#expWeekly"); if (xw) { exportWeekly(xw); return; }
  if (t.closest("[data-qtall]")) { S.qtAll = !S.qtAll; render(true); return; }
  if (t.closest("[data-qtdone]")) { S.qtDone = !S.qtDone; render(true); return; }
  const qnr = t.closest("[data-qtnrep]"); if (qnr) { const c = S.drafts["qt:rep"] || ""; S.drafts["qt:rep"] = REPS[(REPS.indexOf(c) + 1) % REPS.length]; render(true); return; }
  const qrp = t.closest("[data-qtrep]"); if (qrp && S.m) { const tk = S.m.tById[qrp.dataset.qtrep]; if (!tk) return; saveField("t:" + tk.id + ":rep", REPS[(REPS.indexOf(tk.rep) + 1) % REPS.length]); return; }
  const qck = t.closest("[data-qtck]"); if (qck && S.m) { const tk = S.m.tById[qck.dataset.qtck]; if (!tk) return; const li = qck.closest(".qt-i"); if (tk.status === "完成") { saveField("t:" + tk.id + ":status", "待開始"); return; } if (li) li.classList.add("closing"); setTimeout(() => saveField("t:" + tk.id + ":status", "完成"), 380); return; }
  const qed = t.closest("[data-qtedt]"); if (qed) { S.forms["qte:" + qed.dataset.qtedt] = 1; render(true); const inp = document.querySelector(`[data-qtedit="${CSS.escape(qed.dataset.qtedt)}"]`); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } return; }
  if (t.closest("[data-qtsetup]") && MCP) { const label = ["Quick to-do", "零碎小事（看板 Quick to-do 使用，請勿刪除）", "雜事", "Inbox", null, null, null, "中", "進行中", TODAY, null]; bg(KP, async () => { const fresh = await get("'專案總表'!A2:B300"); let maxN = 0, last = 1; fresh.forEach((r, i) => { const mm = /^P(\d+)$/.exec(r[0] || ""); if (mm) maxN = Math.max(maxN, +mm[1]); if ((r[0] || "") !== "" || (r[1] || "") !== "") last = i + 2; }); await put(`'專案總表'!A${last + 1}:L${last + 1}`, [["P" + String(maxN + 1).padStart(3, "0"), ...label]]); }, "Quick to-do 已建立"); return; }
  const td = t.closest("[data-tdel]");
  if (td && MCP && S.m) {
    const id = td.dataset.tdel, tk = S.m.tById[id]; if (!tk) return;
    if (S.confirmTDel !== id) { S.confirmTDel = id; render(true); clearTimeout(S.tdelT); S.tdelT = setTimeout(() => { if (S.confirmTDel === id) { S.confirmTDel = null; render(); } }, 6000); return; }
    S.confirmTDel = null; const row = tk.row, ro = remOf(tk); localSet("t", row, 0, ""); localSet("t", row, 1, ""); render(true);
    bg(KT, async () => { await verifyId("t", row, id); const live = await remLive(row); if (live && live.id) await remDel(live.id); await put(`'任務細項'!B${row}:Q${row}`, [["", null, "", "", "", "", "", "", "", "", "", "", null, "", null, ""]]); if (ro || live) await remRefresh(); }, "已刪除任務 " + id);
    return;
  }
  const sp = t.closest("button[data-space]"); if (sp) { const want = sp.dataset.space; if (want === SPACE) return; if (Q.n) { toast("還在儲存中，請稍等再切換", true); return; } try { localStorage.setItem("kb.space", want); } catch (er) {} setSpace(want); return; }
  const wg = t.closest("[data-wkgo]"); if (wg) { if (!S.wkOpen) S.wkOpen = new Set(); S.wkOpen.add(wg.dataset.wkgo); S.wkMiss = false; S.view = "weekly"; S.alert = null; persist(); render(true); const el = document.getElementById("wk-" + wg.dataset.wkgo); if (el) el.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
  const wt = t.closest("[data-wktog]"); if (wt) { const id = wt.dataset.wktog; S.wkOpen.has(id) ? S.wkOpen.delete(id) : S.wkOpen.add(id); render(true); if (S.wkOpen.has(id)) { const el = document.getElementById("wk-" + id); el && reveal(el); } return; }
  const wm = t.closest("[data-wkmiss]"); if (wm) { S.wkMiss = wm.dataset.wkmiss === "1"; render(true); return; }
  const wmo = t.closest("[data-wkmore]"); if (wmo) { const id = wmo.dataset.wkmore; S.wkMore.has(id) ? S.wkMore.delete(id) : S.wkMore.add(id); render(true); return; }
  if (t.closest("[data-wkcollapse]")) { S.wkOpen.clear(); render(true); return; }
  const wsk = t.closest("[data-wkskip]"); if (wsk) { wkSkip(wsk.dataset.wkskip, true); return; }
  const wus = t.closest("[data-wkunskip]"); if (wus) { wkSkip(wus.dataset.wkunskip, false); return; }
  const wa = t.closest("[data-wkadd]"); if (wa) { wkAdd(wa.dataset.wkadd); return; }
  const we = t.closest("[data-wkexp]"); if (we) { const b = $("#expWeekly"); b && exportWeekly(b); return; }
  const v = t.closest("[data-v]"); if (v) { S.view = v.dataset.v; S.alert = null; persist(); render(true); window.scrollTo(0, 0); return; }
  const o = t.closest("[data-open]"); if (o) { const id = o.dataset.open, opening = !S.open.has(id); opening ? S.open.add(id) : S.open.delete(id); persist(); render(true); const h = document.querySelector(`.card [data-open="${CSS.escape(id)}"]`); if (opening) reveal(h && h.closest(".card")); else if (h && h.getBoundingClientRect().top < 60) toTop(h.closest(".card")); return; }
  const a = t.closest("[data-a]"); if (a) { const k = a.dataset.a; if (k === "check") { const ck = $("#checks"); if (!ck.hidden) { ck.open = true; ck.scrollIntoView({ behavior: "smooth", block: "center" }); } return; } S.alert = S.alert === k ? null : k; S.view = "proj"; if (S.alert && S.m) S.m.P.filter(p => OPEN(p.status) && p.flags[k]).forEach(p => S.open.add(p.id)); render(true); return; }
  const f = t.closest(".seg [data-f]"); if (f) { S.filter = f.dataset.f; S.alert = null; persist(); render(true); return; }
  const ed = t.closest("[data-edit]"); if (ed) { S.forms[ed.dataset.edit] = 1; render(true); const el = document.querySelector(`[data-k^="${CSS.escape(ed.dataset.edit)}"]`); if (el) { el.focus({ preventScroll: true }); reveal(el.closest(".newp, .addf, .tlf, .tedit, .blk") || el); } return; }
  const ca = t.closest("[data-cancel]"); if (ca) { const k = ca.dataset.cancel; delete S.forms[k]; Object.keys(S.drafts).forEach(d => { if (d === k || d.startsWith(k + ":")) delete S.drafts[d]; }); render(true); return; }
  const nc = t.closest("[data-noteclick]"); if (nc) { const id = nc.dataset.noteclick; S.noteOpen.has(id) ? S.noteOpen.delete(id) : S.noteOpen.add(id); render(true); return; }
  const tf = t.closest("[data-taskfeed]"); if (tf) { const id = tf.dataset.taskfeed; S.taskFeed.has(id) ? S.taskFeed.delete(id) : S.taskFeed.add(id); render(true); return; }
  const lf = t.closest("[data-logfor]");
  if (lf && S.m) { const tk = S.m.tById[lf.dataset.logfor]; if (!tk) return; const k = "new:tl:" + tk.id; S.forms[k] = 1; render(true); const ta = document.querySelector(`textarea[data-k="${CSS.escape(k + ":text")}"]`); if (ta) ta.focus({ preventScroll: true }); reveal(ta && ta.closest(".tlf")); return; }
  const tk2 = t.closest("[data-tlkind]"); if (tk2) { const [id, kd] = tk2.dataset.tlkind.split(":"); S.drafts["new:tl:" + id + ":kind"] = kd; render(true); return; }
  const atl = t.closest("[data-addtl]");
  if (atl && MCP && S.m) {
    const tk = S.m.tById[atl.dataset.addtl]; if (!tk) return;
    const k = "new:tl:" + tk.id, g = f => S.drafts[k + ":" + f], kind = g("kind") || "l", text = (g("text") || "").trim();
    if (!text) { toast("請先輸入內容", true); return; }
    const ts = nowTs();
    if (kind === "l") { const vals = [g("date") || TODAY, tLabel(tk), text]; localAppend("l", [0, 1, 2], [...vals, "", tk.content, tk.pid, ts]); bg(KL, () => appendRow("l", "A", "G", [...vals, null, null, null, ts], [0, 1, 2]), "Log added"); }
    else { const vals = [g("date") || TODAY, tLabel(tk), null, g("type") || CTYPES[0], g("contact") || null, null, text, g("wait") ? "是" : null, g("follow") || null]; const loc = vals.map(x => x ?? ""); loc[2] = tk.content; loc.push("", "", tk.pid, ts); localAppend("c", [0, 1, 3, 4, 6, 7, 8], loc); bg(KC, () => appendRow("c", "A", "M", [...vals, null, null, null, ts], [0, 1, 3, 4, 6, 7, 8]), "Communication added"); }
    S.taskFeed.add(tk.id); clearForm(k);
    return;
  }
  const fa = t.closest("[data-feedall]"); if (fa) { const id = fa.dataset.feedall; S.feedAll.has(id) ? S.feedAll.delete(id) : S.feedAll.add(id); render(true); return; }
  const gz = t.closest("[data-gz]"); if (gz) { S.gZoom = gz.dataset.gz; S.gScroll = null; render(true); return; }
  const th = t.closest("th[data-sort]"); if (th) { const k = th.dataset.sort; S.tSort = [k, S.tSort[0] === k ? -S.tSort[1] : 1]; render(true); return; }
  const sv = t.closest("[data-save]");
  if (sv) { const k = sv.dataset.save, ta = document.querySelector(`textarea[data-k="${CSS.escape(k)}"]`), val = ta ? ta.value : (S.drafts[k] ?? ""); delete S.forms[k]; delete S.drafts[k]; await saveField(k, val); return; }
  const rs = t.closest("[data-rowsave]");
  if (rs) { const id = rs.dataset.rowsave; for (const f of ["content", "collab", "note"]) { const k = "t:" + id + ":" + f; if (k in S.drafts) { const val = S.drafts[k]; delete S.drafts[k]; await saveField(k, val); } } return; }
  const go = t.closest("[data-goto]");
  if (go) { const id = go.dataset.goto, tid = go.dataset.gotask, fr = go.dataset.gofeed; S.view = "proj"; S.alert = null; S.open.add(id); if (tid) { S.tOpen.add(tid); if (fr) S.taskFeed.add(tid); } else if (fr) S.feedAll.add(id);
    if (go.dataset.goupd && S.m) {
      // 從 Needs attention（舊名 Suggestions）點進來＝要更新：直接打開新增紀錄的表單（追蹤溝通的項目預設成「溝通」並帶入聯絡人）
      const cr = fr && fr.startsWith("c:") ? S.m.C.find(c => "c:" + c.row === fr) : null;
      const k = tid ? "new:tl:" + tid : (cr ? "new:c:" + id : "new:l:" + id);
      S.forms[k] = 1;
      if (tid) S.drafts[k + ":kind"] = cr ? "c" : "l";
      if (cr) { if (cr.contact && !S.drafts[k + ":contact"]) S.drafts[k + ":contact"] = cr.contact; if (cr.type && !S.drafts[k + ":type"]) S.drafts[k + ":type"] = cr.type; }
      if (!tid) { const tgt = cr && cr.target && S.m.tById[cr.target] ? tLabel(S.m.tById[cr.target]) : (S.m.P.find(x => x.id === id) || {}).label; if (tgt && !S.drafts[k + ":target"]) S.drafts[k + ":target"] = tgt; }
      persist(); render(true);
      const ta = document.querySelector(`textarea[data-k="${CSS.escape(k + ":text")}"]`);
      if (ta) { ta.focus({ preventScroll: true }); const box = ta.closest(".tlf,.addf"); box.classList.add("flash"); setTimeout(() => box.classList.remove("flash"), 1600); toTop(box); }
      return; }
    persist(); render(true);
    const fe = fr && document.querySelector(`.card [data-fedit="${CSS.escape(fr)}"]`), fli = fe && fe.closest("li"); if (fli) { fli.classList.add("flash"); setTimeout(() => fli.classList.remove("flash"), 1800); toTop(fli); return; }
    const te = tid && document.querySelector(`.ti [data-topen="${CSS.escape(tid)}"]`); if (te) { const ti = te.closest(".ti"); ti.classList.add("flash"); setTimeout(() => ti.classList.remove("flash"), 1600); toTop(ti); return; }
    const c = document.querySelector(`.card [data-open="${CSS.escape(id)}"]`); if (c) { c.focus({ preventScroll: true }); toTop(c.closest(".card")); } return; }
  const cd = t.closest("[data-cal]"); if (cd) { const n = +cd.dataset.cal, cm = S.calM || new Date(today.getFullYear(), today.getMonth(), 1); S.calM = n === 0 ? new Date(today.getFullYear(), today.getMonth(), 1) : new Date(cm.getFullYear(), cm.getMonth() + n, 1); if (n === 0) S.calDay = null; render(true); return; }
  const dy = t.closest("[data-day]"); if (dy) { const k = dy.dataset.day; S.calDay = !k || S.calDay === k ? null : k; render(true); return; }
  if (t.closest("[data-todayall]")) { S.todayAll = !S.todayAll; render(true); return; }
  const ap = t.closest("[data-addproj]");
  if (ap && MCP) {
    const k = "new:p", g = f => (S.drafts[k + ":" + f] ?? "").toString().trim(), name = g("name");
    if (!name) { toast("請先輸入專案名稱", true); return; }
    const rest = [name, g("goal") || null, (g("topicSel") === "__new" ? g("topic") : g("topicSel")) || null, (g("typeSel") === "__new" ? g("type") : g("typeSel")) || null, PERSONAL ? null : g("machine") || null, PERSONAL ? null : g("client") || null, null, g("prio") || "中", g("status") || "進行中", g("start") || TODAY, g("due") || null];
    const guess = "P" + String(Math.max(0, ...(S.m ? S.m.P : []).map(x => +(/^P(\d+)$/.exec(x.id) || [0, 0])[1])) + 1).padStart(3, "0");
    localAppend("p", [0, 1], [guess, ...rest, "", "", 0, "", "", "", ""]); S.open.add(guess); persist(); clearForm(k);
    bg(KP, async () => {
      const fresh = await get("'專案總表'!A2:B300");
      let maxN = 0, last = 1; fresh.forEach((r, i) => { const mm = /^P(\d+)$/.exec(r[0] || ""); if (mm) maxN = Math.max(maxN, +mm[1]); if ((r[0] || "") !== "" || (r[1] || "") !== "") last = i + 2; });
      const id = "P" + String(maxN + 1).padStart(3, "0"), row = last + 1;
      if (row > 298) throw { code: "verify", message: "專案總表已滿 297 列，請先封存舊專案。" };
      await put(`'專案總表'!A${row}:L${row}`, [[id, ...rest]]);
      if (id !== guess) { S.open.add(id); persist(); }
      return id;
    }, id => "已建立專案 " + id);
    return;
  }
  const wkb = t.closest("[data-wk]");
  if (wkb && MCP) {
    const row = +wkb.dataset.wk, want = wkb.dataset.text, on = wkb.getAttribute("aria-pressed") === "true";
    localSet("c", row, 10, on ? "" : "是"); render(true);
    bg(KC, async () => { const v = await get(`'溝通紀錄'!G${row}`); if (!String((v[0] || [])[0] || "").startsWith(want)) throw { code: "verify", message: "溝通紀錄的列已變動，已重新讀取，請再操作一次。" }; await put(`'溝通紀錄'!K${row}`, [[on ? "" : "是"]]); }, on ? "Removed from weekly report" : "Added to weekly report");
    return;
  }
  const fe = t.closest("[data-fedit]"); if (fe) { S.forms["fe:" + fe.dataset.fedit] = 1; render(true); const sv = document.querySelector(`[data-fsave="${CSS.escape(fe.dataset.fedit)}"]`); reveal(sv && (sv.closest(".tlf, li") || sv)); return; }
  const fs2 = t.closest("[data-fsave]");
  if (fs2 && MCP) {
    const key = fs2.dataset.fsave, [kind, rs] = key.split(":"), row = +rs, want = fs2.dataset.text, k = "fe:" + key;
    const x = (kind === "l" ? rows("l") : rows("c"))[row - 2] || [];
    const g = (f, d) => (k + ":" + f) in S.drafts ? S.drafts[k + ":" + f] : d;
    if (kind === "l") {
      const vals = [g("date", x[0] || ""), null, g("text", x[2] || "")]; localSet("l", row, 0, vals[0]); localSet("l", row, 2, vals[2]); clearForm(k);
      bg(KL, async () => { const v = await get(`'工作紀錄'!C${row}`); if (!String((v[0] || [])[0] || "").startsWith(want)) throw { code: "verify", message: "工作紀錄的列已變動，已重新讀取，請再操作一次。" }; await put(`'工作紀錄'!A${row}:C${row}`, [vals]); }, "Saved");
    } else {
      const vals = [g("date", x[0] || ""), null, null, null, g("contact", x[4] || ""), null, g("text", x[6] || ""), g("wait", x[7] || ""), g("follow", x[8] || "")];
      [[0, 0], [4, 4], [6, 6], [7, 7], [8, 8]].forEach(([c, i]) => localSet("c", row, c, vals[i])); clearForm(k);
      bg(KC, async () => { const v = await get(`'溝通紀錄'!G${row}`); if (!String((v[0] || [])[0] || "").startsWith(want)) throw { code: "verify", message: "溝通紀錄的列已變動，已重新讀取，請再操作一次。" }; await put(`'溝通紀錄'!A${row}:I${row}`, [vals]); }, "Saved");
    }
    return;
  }
  const dl = t.closest("[data-del]");
  if (dl && MCP) {
    const key = dl.dataset.del;
    if (S.confirmDel !== key) { S.confirmDel = key; render(true); clearTimeout(S.delT); S.delT = setTimeout(() => { if (S.confirmDel === key) { S.confirmDel = null; render(); } }, 5000); return; }
    S.confirmDel = null;
    const [kind, rs] = key.split(":"), row = +rs, want = dl.dataset.text;
    if (kind === "l") {
      [0, 1, 2].forEach(c => localSet("l", row, c, "")); render(true);
      bg(KL, async () => { const v = await get(`'工作紀錄'!C${row}`); if (!String((v[0] || [])[0] || "").startsWith(want)) throw { code: "verify", message: "工作紀錄的列已變動，已重新讀取，請再操作一次。" }; await put(`'工作紀錄'!A${row}:G${row}`, [["", "", "", null, null, null, ""]]); }, "已刪除紀錄");
    } else {
      [0, 1, 3, 4, 5, 6, 7, 8, 10].forEach(c => localSet("c", row, c, "")); render(true);
      bg(KC, async () => { const v = await get(`'溝通紀錄'!G${row}`); if (!String((v[0] || [])[0] || "").startsWith(want)) throw { code: "verify", message: "溝通紀錄的列已變動，已重新讀取，請再操作一次。" }; await put(`'溝通紀錄'!A${row}:M${row}`, [["", "", null, "", "", "", "", "", "", null, "", null, ""]]); }, "已刪除紀錄");
    }
    return;
  }
  const fdb = t.closest("[data-fdone],[data-fsnooze]"); if (fdb) { const done = "fdone" in fdb.dataset, row = +(fdb.dataset.fdone || fdb.dataset.fsnooze), want = fdb.dataset.text, nd = done ? "" : iso(addD(today, 7)); localSet("c", row, 8, nd); render(true);
    bg(KC, async () => { const v = await get(`'溝通紀錄'!G${row}`); if (!String((v[0] || [])[0] || "").startsWith(want)) throw { code: "verify", message: "溝通紀錄的列已變動，已重新讀取，請再操作一次。" }; await put(`'溝通紀錄'!I${row}`, [[nd]]); }, done ? "已清除追蹤日" : "追蹤日延到 " + md(addD(today, 7))); return; }
  const rp = t.closest("[data-replied]");
  if (rp && MCP) {
    const row = +rp.dataset.replied, want = rp.dataset.text; localSet("c", row, 7, "否"); render(true);
    bg(KC, async () => { const v = await get(`'溝通紀錄'!G${row}`); if (!String((v[0] || [])[0] || "").startsWith(want)) throw { code: "verify", message: "溝通紀錄的列已變動，已重新讀取，請再操作一次。" }; await put(`'溝通紀錄'!H${row}`, [["否"]]); }, "已標為已回覆");
    return;
  }
  const at = t.closest("[data-addtask]");
  if (at && MCP) {
    const pid = at.dataset.addtask, k = "new:t:" + pid, p = S.m.P.find(x => x.id === pid), content = (S.drafts[k + ":content"] || "").trim();
    if (!content) { toast("請先輸入任務內容", true); return; }
    const vals = [p.label, null, content, S.drafts[k + ":cat"] || null, null, "待開始", "0%", TODAY, S.drafts[k + ":due"] || null];
    localAppend("t", [1, 3], row => ["T" + String(row - 1).padStart(3, "0"), p.label, p.name, content, vals[3], "", "待開始", "0%", TODAY, vals[8], "", "", "", 0]); clearForm(k);
    bg(KT, () => appendRow("t", "B", "J", vals, [1, 3]), "已新增任務");
    return;
  }
  const al = t.closest("[data-addlog]");
  if (al && MCP) {
    const pid = al.dataset.addlog, k = "new:l:" + pid, p = S.m.P.find(x => x.id === pid), text = (S.drafts[k + ":text"] || "").trim();
    if (!text) { toast("請先輸入內容", true); return; }
    const vals = [S.drafts[k + ":date"] || TODAY, S.drafts[k + ":target"] || p.label, text];
    const ts = nowTs(); localAppend("l", [0, 1, 2], [...vals, "", nameOf(vals[1]), pidOf(vals[1]) || p.id, ts]); clearForm(k);
    bg(KL, () => appendRow("l", "A", "G", [...vals, null, null, null, ts], [0, 1, 2]), "已新增工作紀錄");
    return;
  }
  const ac = t.closest("[data-addcomm]");
  if (ac && MCP) {
    const pid = ac.dataset.addcomm, k = "new:c:" + pid, p = S.m.P.find(x => x.id === pid), text = (S.drafts[k + ":text"] || "").trim();
    if (!text) { toast("請先輸入內容摘要", true); return; }
    const vals = [S.drafts[k + ":date"] || TODAY, S.drafts[k + ":target"] || p.label, null, S.drafts[k + ":type"] || CTYPES[0], S.drafts[k + ":contact"] || null, null, text, S.drafts[k + ":wait"] ? "是" : null, S.drafts[k + ":follow"] || null];
    const loc = vals.map(x => x ?? ""); loc[2] = nameOf(vals[1]); const ts = nowTs(); loc.push("", "", pidOf(vals[1]) || p.id, ts); localAppend("c", [0, 1, 3, 4, 6, 7, 8], loc); clearForm(k);
    bg(KC, () => appendRow("c", "A", "M", [...vals, null, null, null, ts], [0, 1, 3, 4, 6, 7, 8]), "已新增溝通紀錄");
  }
});
function stickyH(el) { const card = el.closest && el.closest(".card.open"); if (!card || card === el) return 0; const ch = card.querySelector(":scope > .ch"); return ch && getComputedStyle(ch).position === "sticky" ? ch.offsetHeight : 0; }
function toTop(el) {
  if (!el) return;
  requestAnimationFrame(() => { const bar = document.querySelector(".bar"), top = Math.max(0, bar ? bar.getBoundingClientRect().bottom : 0) + 12 + stickyH(el); window.scrollTo({ top: Math.max(0, window.scrollY + el.getBoundingClientRect().top - top), behavior: "smooth" }); });
}
let XL = null;
function loadExcel() { if (window.ExcelJS) return Promise.resolve(window.ExcelJS); if (XL) return XL; XL = new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js"; sc.onload = () => ok(window.ExcelJS); sc.onerror = () => { XL = null; no(new Error("Excel 元件載入失敗，請檢查網路後再試")); }; document.head.appendChild(sc); }); return XL; }
let JZ = null;
function loadZip() { if (window.JSZip) return Promise.resolve(window.JSZip); if (JZ) return JZ; JZ = new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js"; sc.onload = () => ok(window.JSZip); sc.onerror = () => { JZ = null; no(new Error("JSZip 載入失敗")); }; document.head.appendChild(sc); }); return JZ; }
/* v61: match the template workbook's Normal style (新細明體 12) so column widths render the same as the original file */
async function xlsxNormalFont(buf) {
  try { const Z = await loadZip(), zip = await Z.loadAsync(buf), st = await zip.file("xl/styles.xml").async("string");
    const out = st.replace(/<fonts([^>]*)><font>[\s\S]*?<\/font>/, '<fonts$1><font><sz val="12"/><color theme="1"/><name val="新細明體"/><family val="2"/><charset val="136"/><scheme val="minor"/></font>');
    zip.file("xl/styles.xml", out);
    const sh = await zip.file("xl/worksheets/sheet1.xml").async("string");
    zip.file("xl/worksheets/sheet1.xml", sh.replace(/<sheetFormatPr([^>]*?)defaultRowHeight="[^"]*"/, '<sheetFormatPr$1defaultRowHeight="15.75"'));
    return await zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
  } catch (e) { return buf; }
}
async function exportWeekly(btn) {
  if (!MCP || PERSONAL) return;
  const dl = await window.claude?.use?.("downloads").catch(() => null);
  if (!dl) { toast("這個檢視不支援下載檔案", true); return; }
  btn.disabled = true; const label = btn.innerHTML; btn.textContent = "Exporting…";
  try {
    const [vals, Ex, kinds] = await Promise.all([get("'週報'!A1:J200"), loadExcel(), get("'週報資料'!Y2:AB200").catch(() => [])]);
    let last = 2; vals.forEach((r, i) => { if ([1, 2, 3, 4, 5, 6, 7, 8, 9].some(c => String(r[c] || "").trim())) last = i + 1; });
    /* v60: one level per project — running: tasks only; 完成: parent only (other level kept as hidden, grouped rows) */
    const hide = new Set(), grpd = new Set(), kd = i => { const k = kinds[i - 2] || []; return { pr: +k[0] || 0, task: String(k[1]) === "1", desc: String(k[3] || "").trim() }; };
    const aligned = kinds.length && (() => { for (let i = 2; i < last; i++) if (kd(i).desc !== String((vals[i] || [])[2] || "").trim()) return false; return true; })();
    if (aligned && S.m) { const byPr = {}; for (let i = 2; i < last; i++) { const k = kd(i); if (k.pr) (byPr[k.pr] = byPr[k.pr] || []).push({ i, task: k.task }); }
      Object.entries(byPr).forEach(([pr, list]) => { if (!list.some(x => x.task) || !list.some(x => !x.task)) return; const pj = S.m.P.find(p => p.row === +pr), done = pj && pj.status === "完成";
        list.forEach(x => { if (done ? x.task : !x.task) { hide.add(x.i); if (done) grpd.add(x.i); } }); }); }
    else toast("讀不到週報資料的層級，這次母項與子項都會輸出", true);
    let lastVis = last - 1; while (lastVis > 2 && hide.has(lastVis)) lastVis--;
    const FN = "微軟正黑體", PUR = "FF4C2953", GRY = "FFBFBFBF", WHT = "FFFFFFFF";
    const wb = new Ex.Workbook(), ws = wb.addWorksheet("工作表1", { views: [{ showGridLines: false, zoomScale: 85, zoomScaleNormal: 85 }] });
    const WID = { A: 9, B: 31.5, C: 37, D: 17.8, E: 12.8, F: 11, G: 11.5, H: 59.5, I: 1.1, J: 73.1 };
    Object.entries(WID).forEach(([k, w]) => { ws.getColumn(k).width = w; }); ws.getColumn("I").hidden = true;
    const L = "BCDEFGHIJ".split(""), th = { style: "thin" }, md2 = { style: "medium" };
    ws.getRow(1).height = 16.5;
    const hd = ws.getRow(2); hd.height = 20.25;
    L.forEach((c, k) => { const cell = hd.getCell(c); cell.value = String((vals[1] || [])[k + 1] || ""); cell.font = { name: FN, size: "EFGI".includes(c) ? 12 : 16, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PUR } }; cell.alignment = { horizontal: "center", vertical: "middle", wrapText: c === "B" };
      cell.border = { top: md2, bottom: th, left: c === "B" ? md2 : th, right: c === "J" ? md2 : th }; });
    const est = (txt, w, pt) => String(txt || "").split("\n").reduce((n, ln) => { let u = 0; for (const ch of ln) u += /[\u2e80-\uffff]/.test(ch) ? 2 : 1; return n + Math.max(1, Math.ceil(u * pt / 11 / (w * 0.95))); }, 0);
    let grpStart = 3;
    for (let i = 2; i < last; i++) {
      const src = vals[i] || [], r = i + 1, row = ws.getRow(r), isLast = i === lastVis;
      const done = /Done/i.test(String(src[6] || ""));
      let lines = 1;
      L.forEach((c, k) => {
        const col = k + 1, cell = row.getCell(c); let v = src[col] ?? "";
        if (c === "B") { if (String(v).trim()) { if (r > grpStart && r - 1 > grpStart) ws.mergeCells(`B${grpStart}:B${r - 1}`); grpStart = r; } }
        if (c === "G") { const m = /^(\d+(?:\.\d+)?)%$/.exec(String(v).trim()); if (m) { v = +m[1] / 100; } cell.numFmt = "0%"; }
        if (c === "E") { const m = /^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/.exec(String(v).trim()); if (m) v = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); cell.numFmt = "mm-dd-yy"; }
        if (c === "F") cell.numFmt = "@";
        const pt = c === "B" ? 16 : "EF".includes(c) ? 10 : c === "G" ? 11 : 12;
        if ("HJ".includes(c) && /W\d{3}\s*:/.test(String(v))) { cell.value = { richText: String(v).split(/(W\d{3}\s*:)/).filter(x => x !== "").map(x => /^W\d{3}\s*:$/.test(x) ? { text: x, font: { name: FN, size: pt, bold: true, underline: true } } : { text: x, font: { name: FN, size: pt } }) }; }
        else cell.value = v === "" ? null : v;
        cell.font = { name: FN, size: pt, bold: "BCG".includes(c) };
        cell.alignment = { vertical: "middle", horizontal: "BFG".includes(c) ? "center" : undefined, wrapText: "BCGHJ".includes(c) };
        cell.border = { top: th, bottom: isLast ? md2 : th, left: c === "B" ? md2 : th, right: c === "J" ? md2 : th };
        if (done && "GHIJ".includes(c)) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GRY } };
        else if ("CDEF".includes(c)) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: WHT } };
        if (!"BEGI".includes(c)) lines = Math.max(lines, est(v, WID[c], pt));
      });
      row.height = Math.max(39.95, lines * 16.5 + 8);
      if (hide.has(i)) { row.hidden = true; if (grpd.has(i)) row.outlineLevel = 1; }
    }
    if (last > grpStart) ws.mergeCells(`B${grpStart}:B${last}`);
    for (let r = 3; r <= last; r++) { const c = ws.getCell("B" + r); c.border = { top: th, bottom: r >= lastVis + 1 ? md2 : th, left: md2, right: th }; }
    if (grpd.size) { ws.properties.outlineProperties = { summaryBelow: false }; ws.properties.outlineLevelRow = 1; }
    ws.pageSetup = { orientation: "portrait", paperSize: 9, margins: { left: 0.7, right: 0.7, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 } };
    ws.getColumn("K").width = 9;
    const buf = await xlsxNormalFont(await wb.xlsx.writeBuffer());
    await dl.save({ filename: "Weekly Report_" + (MYNAME || "Name") + "_" + isoWeek(today) + ".xlsx", data: new Blob([buf]) });
    toast("已匯出週報 " + isoWeek(today));
  } catch (e) { const c = e && e.code; if (c !== "declined") toast(c === "rate_limited" ? "已有一個下載視窗開著，請先處理" : "匯出失敗：" + (e && e.message ? e.message : c || "未知錯誤"), true); }
  finally { btn.disabled = false; btn.innerHTML = label; }
}
(function () { const set = () => { const b = document.querySelector(".bar"); if (b) document.documentElement.style.setProperty("--barh", b.offsetHeight + "px"); }; set(); try { new ResizeObserver(set).observe(document.querySelector(".bar")); } catch (e) { window.addEventListener("resize", set); } })();
function reveal(el) {
  if (!el) return;
  requestAnimationFrame(() => {
    const r = el.getBoundingClientRect(), bar = document.querySelector(".bar"), top = Math.max(0, bar ? bar.getBoundingClientRect().bottom : 0) + 12 + stickyH(el), vh = window.innerHeight;
    let dy = 0;
    if (r.bottom > vh - 12) dy = Math.min(r.top - top, r.bottom - vh + 24); else if (r.top < top) dy = r.top - top;
    if (Math.abs(dy) > 4) window.scrollBy({ top: dy, behavior: "smooth" });
  });
}
function clearForm(k) { delete S.forms[k]; Object.keys(S.drafts).forEach(d => { if (d.startsWith(k + ":")) delete S.drafts[d]; }); render(true); }
document.addEventListener("input", e => { const k = e.target.dataset && e.target.dataset.k; if (!k) return; S.drafts[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value; if (S.view === "table" && k.startsWith("t:")) { e.target.classList.add("dirty"); const tr = e.target.closest("tr"); const id = k.split(":")[1]; if (tr && !tr.querySelector("[data-rowsave]")) tr.lastElementChild.innerHTML = `<button type="button" class="btn sm dark" data-rowsave="${esc(id)}">Save</button>`; } });
document.addEventListener("change", e => {
  const el = e.target;
  if ((el.id === "rpH" || el.id === "rpM") && S.remPop) { S.remPop.tm = $("#rpH").value + ":" + $("#rpM").value; drawRemPop(); return; }
  if (el.dataset && el.dataset.wkinc) { wkToggle(el.dataset.wkinc, el.checked); return; }
  if (el.dataset && el.dataset.calshow) { let v = calShowList(); const id = el.dataset.calshow; v = el.checked ? [...new Set([...v, id])] : v.filter(x => x !== id); if (!v.length) { el.checked = true; toast("至少要顯示一個日曆", true); return; } S.calShow = v; try { localStorage.setItem("kb.calShow", JSON.stringify(v)); } catch (er) {} CALW.key = ""; watchCal(); calMerge(); render(true); return; }
  if (el.id === "kbProj") { S.kbProj = el.value; render(true); return; }
  if (el.id === "tProj") { S.tProj = el.value; render(true); return; }
  if (el.id === "tDone") { S.tShowDone = el.checked; render(true); return; }
  if (el.id === "gProj") { S.gProj = el.value; S.gScroll = null; render(true); return; }
  if (el.id === "gDone") { S.gDone = el.checked; render(true); return; }
  if (el.dataset && el.dataset.remi !== undefined && S.calRems) { const r = S.calRems[+el.dataset.remi]; if (r) r[el.dataset.remf] = el.dataset.remf === "minutes" ? +el.value : el.value; return; }
  if (el.dataset && el.dataset.k && el.dataset.k.startsWith("cal:") && (el.tagName === "SELECT" || el.type === "checkbox")) { const k = el.dataset.k; S.drafts[k] = el.type === "checkbox" ? el.checked : el.value; if (k === "cal:tpl") { calTpl(el.value); S.drafts[k] = ""; } drawCal(); return; }
  if (el.dataset && el.dataset.k && el.type === "checkbox") { S.drafts[el.dataset.k] = el.checked; return; }
  if (el.dataset && el.dataset.k && /Sel$/.test(el.dataset.k)) { S.drafts[el.dataset.k] = el.value; render(true); if (el.value === "__new") { const n = document.querySelector(`[data-k="${CSS.escape(el.dataset.k.replace(/Sel$/, ""))}"]`); if (n) n.focus(); } return; }
  const s = el.dataset && el.dataset.set; if (s) { if (el.type === "date" && el.value && !/^(19|20)\d\d-\d\d-\d\d$/.test(el.value)) return; el.blur(); saveField(s, el.value); }
});
document.addEventListener("input", e => { if (e.target.id === "q") { S.q = e.target.value; render(true); } });
document.addEventListener("keydown", e => { if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "")) { e.preventDefault(); $("#q").focus(); } if (e.key === "Escape" && document.activeElement && document.activeElement.id === "q" && S.q) { S.q = ""; $("#q").value = ""; render(true); } });
document.addEventListener("focusout", () => setTimeout(() => { if (S.pending) render(); }, 0));
document.addEventListener("keydown", e => {
  if (!S.calFor || !e.target.closest || !e.target.closest("#calpop")) return;
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!S.calBusy) saveCal(); return; }
  if (e.target.id === "calGuest" && (e.key === "Enter" || e.key === ",") && !e.isComposing) { e.preventDefault(); addGuest(); return; }
  if (e.target.id === "calGuest" && e.key === "Backspace" && !e.target.value && S.calGuests.length) { S.calGuests.pop(); drawCal(); const gi = $("#calGuest"); gi && gi.focus(); }
});
document.addEventListener("keydown", e => { const k = e.target.dataset && e.target.dataset.k; if (!k || e.target.tagName !== "TEXTAREA" || !/^(p:[^:]+:name|t:[^:]+:content)$/.test(k)) return; if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); const b = document.querySelector(`[data-save="${CSS.escape(k)}"]`); if (b) b.click(); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); const b = document.querySelector(`[data-cancel="${CSS.escape(k)}"]`); if (b) b.click(); } }, true);
document.addEventListener("keydown", e => { const k = e.target.dataset && e.target.dataset.k; if (e.key === "Enter" && !e.isComposing && k && k.startsWith("wk:add:")) { e.preventDefault(); wkAdd(k.slice(7)); } });
document.addEventListener("keydown", e => { const k = e.target.dataset && e.target.dataset.k; const m = k && /^new:t:(.+):content$/.exec(k); if (e.key === "Enter" && !e.isComposing && m) { e.preventDefault(); const b = document.querySelector(`[data-addtask="${CSS.escape(m[1])}"]`); b && b.click(); } });
document.addEventListener("keydown", e => { if (e.key === "Escape" && S.remPop) { S.remPop = null; drawRemPop(); return; } if (e.key === "Enter" && S.remPop && e.target.closest && e.target.closest("#rempop") && e.target.tagName !== "BUTTON") { e.preventDefault(); remPopOk(); return; } });
document.addEventListener("keydown", e => { if (e.key === "Escape" && DP.open) { DP.open = false; drawDP(); return; } if (e.key === "Escape" && S.calFor) { S.calFor = null; S.calEdit = null; S.calBusy = false; drawCal(); } });
document.addEventListener("keydown", e => {
  if (e.target.id === "qtIn" && e.key === "Enter" && !e.isComposing) { e.preventDefault(); qtAdd(); return; }
  const ed = e.target.dataset && e.target.dataset.qtedit; if (!ed) return;
  if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); e.target.blur(); }
  if (e.key === "Escape") { delete S.forms["qte:" + ed]; e.target.dataset.qtedit = ""; render(true); }
});
document.addEventListener("focusout", e => { const ed = e.target.dataset && e.target.dataset.qtedit; if (!ed) return; const v = e.target.value.trim(), tk = S.m && S.m.tById[ed]; delete S.forms["qte:" + ed]; if (tk && v && v !== tk.content) saveField("t:" + ed + ":content", v); else setTimeout(() => render(true), 0); });
document.addEventListener("dragstart", e => { const c = e.target.closest && e.target.closest("[data-drag]"); if (!c) return; e.dataTransfer.setData("text/plain", c.dataset.drag); e.dataTransfer.effectAllowed = "move"; c.classList.add("drag"); });
document.addEventListener("dragend", e => { const c = e.target.closest && e.target.closest("[data-drag]"); if (c) c.classList.remove("drag"); document.querySelectorAll(".col.over").forEach(x => x.classList.remove("over")); });
document.addEventListener("dragover", e => { const col = e.target.closest && e.target.closest("[data-col]"); if (!col) return; e.preventDefault(); document.querySelectorAll(".col.over").forEach(x => x !== col && x.classList.remove("over")); col.classList.add("over"); });
document.addEventListener("drop", e => { const col = e.target.closest && e.target.closest("[data-col]"); if (!col) return; e.preventDefault(); col.classList.remove("over"); const id = e.dataTransfer.getData("text/plain"); const t = S.m && S.m.T.find(x => x.id === id); if (t && (t.status || "待開始") !== col.dataset.col) saveField("t:" + id + ":status", col.dataset.col); });

function renderBanner() {
  const errs = Object.values(S.err).filter(Boolean), any = ["p", "t", "l", "c"].some(k => S.raw[k]);
  let h = "";
  if (S.noMcp) h = `<div class="banner err"><b>這個檢視無法連線到 Google Sheets</b>請在 claude.ai 裡開啟這個頁面，並允許它使用你的 Google Sheets 連接器。</div>`;
  else if (errs.length) {
    const c = errs[0].code;
    const msg = { needs_reauth: ["Google Sheets 需要重新連線", "到 claude.ai 設定 → 連接器重新連接後按「重新整理」。"], server_not_connected: ["還沒有連接 Google Sheets", "到 claude.ai 設定 → 連接器新增後按「重新整理」。"], selection_required: ["請選擇要用哪一個 Google Sheets 連接", "選好後按「重新整理」。"], not_in_manifest: ["這個頁面尚未獲准讀取 Google Sheets", "按「重新整理」並允許存取。"], approval_required: ["需要你同意讀取試算表", "按「重新整理」，在跳出的視窗按允許。"], blocked_by_policy: ["組織政策封鎖了這個連接器", "請洽管理員。"], server_unavailable: ["Google Sheets 暫時沒有回應", "稍後再按「重新整理」。"], tool_error: ["讀取試算表時發生錯誤", esc(errs[0].message || "")] }[c] || ["讀取試算表失敗", "稍後再按「重新整理」。（" + esc(c) + "）"];
    h = `<div class="banner${any ? "" : " err"}"><b>${msg[0]}</b>${msg[1]}</div>`;
    if (!any) $("#view").innerHTML = "";
  }
  $("#banner").innerHTML = h;
}
function setupView(err) {
  $("#tools").innerHTML = ""; $("#stats").innerHTML = ""; $("#today").hidden = true; $("#rail").hidden = true; $("#content").classList.add("norail"); $("#updated").textContent = "";
  $("#view").innerHTML = `<section class="panel setup"><h2>開始使用工作看板</h2>
    <ol class="steps"><li>先建立你自己的試算表副本：<a href="${TPL_COPY}" target="_blank" rel="noopener">開啟模板並「建立副本」</a></li>
    <li>打開你的副本，複製網址列的整段網址，貼到下面。</li>
    ${window.claude && window.claude.standalone ? `<li>按 Start 後會請你用 Google 帳號登入，允許讀寫試算表與日曆（資料只在你的 Google 帳號和這個瀏覽器之間傳送）。</li>` : `<li>到 claude.ai「設定 → 連接器」確認已連接 Google Sheets（要用日曆功能也連接 Google Calendar）。</li>`}</ol>
    <label class="fld"><span>你的試算表網址</span><input class="f" id="setupUrl" placeholder="https://docs.google.com/spreadsheets/d/…/edit" value="${esc(S.setupUrl || "")}"></label>
    <label class="fld"><span>你的名字（顯示在週報標題與檔名）</span><input class="f" id="setupName" value="${esc(MYNAME)}" placeholder="例如 王小明"></label>
    ${err ? `<p class="cp-err">${esc(err)}</p>` : ""}
    <div class="acts" style="justify-content:flex-end"><button type="button" class="btn dark" id="setupGo">Start</button></div></section>`;
}
async function setupStart() {
  const url = $("#setupUrl").value, nm = $("#setupName").value.trim(), id = sidFrom(url); S.setupUrl = url;
  if (!id) { setupView("看不懂這個網址，請貼上試算表網址列的整段網址。"); return; }
  MYNAME = nm; lsSet("kbt.name", nm); lsSet("kbt.sid", id); SIDS.work = id; applySpace(); spaceUI();
  $("#view").innerHTML = `<p class="empty">連線中…</p>`;
  if (!MCP) { const mcp = await window.claude?.use?.("mcp").catch(() => null); if (!mcp) { setupView("這個頁面無法連接 Google Sheets，請在 claude.ai 中開啟。"); return; } MCP = mcp; }
  // 先確認讀得到這份試算表；「週報姓名」欄（輔助!U）是選用的，舊版試算表沒有這一欄（超出範圍）也照常開始
  try { await get("'專案總表'!A1"); const v = await get("'輔助'!U1").catch(er => { if (/exceeds grid limits|Unable to parse range/i.test((er && er.message) || "")) return []; throw er; }); if (nm && (v[0] || [])[0] === "週報姓名") await put("'輔助'!U2", [[nm]]); }
  catch (e) { const c = e && e.code; lsSet("kbt.sid", ""); SIDS.work = ""; setupView(c === "approval_required" || c === "not_in_manifest" ? "需要允許這個頁面使用 Google Sheets，再按一次 Start 並在跳出視窗按允許。" : c === "server_not_connected" || c === "needs_reauth" ? "還沒有連接 Google Sheets，請到 claude.ai 設定 → 連接器連接後再試。" : "讀不到這份試算表，請確認網址正確，而且是用這份模板建立的副本。" + (e && e.message ? "（Google 回覆：" + e.message + (e.status ? "，" + e.status : "") + "）" : "")); return; }
  render(true); watchSheets();
}
document.addEventListener("click", e => {
  if (e.target.closest("#setupGo")) { setupStart(); return; }
  if (e.target.closest("#cfgSheet")) { if (Q.n) { toast("還在儲存中，請稍等", true); return; } lsSet("kbt.sid", ""); SIDS.work = ""; WATCH.splice(0).forEach(u => { try { u(); } catch (er) {} }); S.raw = {}; S.err = {}; S.stamp = {}; $("#setPop").hidden = true; setupView(); return; }
});
document.addEventListener("change", e => { if (e.target.id === "cfgName") { MYNAME = e.target.value.trim(); lsSet("kbt.name", MYNAME); spaceUI(); if (MCP && SIDS.work) get("'輔助'!U1").then(v => { if ((v[0] || [])[0] === "週報姓名") return put("'輔助'!U2", [[MYNAME]]); }).catch(() => {}); } });
async function boot() {
  $("#cfgName").value = MYNAME;
  const mcp = await window.claude?.use?.("mcp").catch(() => null);
  if (!SIDS.work) { MCP = mcp; setupView(); return; }
  if (!mcp) { S.noMcp = true; $("#view").innerHTML = ""; $("#updated").textContent = ""; renderBanner(); return; }
  MCP = mcp; watchSheets();
  if (false) setTimeout(() => { const other = SIDS[SPACE === "work" ? "personal" : "work"]; Object.values(RANGES).forEach(range => mcp.callTool(SERVER, "get_values", { spreadsheetId: other, range }, { cache: { staleTime: 30000, gcTime: 3600000 } }).catch(() => {})); }, 6000);

}
const WATCH = [];
function watchSheets() {
  WATCH.splice(0).forEach(u => { try { u(); } catch (e) {} });
  for (const [k, range] of Object.entries(RANGES)) {
    WATCH.push(MCP.watchTool(SERVER, "get_values", { spreadsheetId: SID, range }, ev => {
      if (ev.type === "data" && Q.n && Q.keys.has(k)) return;
      if (ev.type === "data") { const pl = ev.result.payload; S.raw[k] = pl && typeof pl === "object" ? pl : { values: [] }; S.stamp[k] = ev.result.cache?.storedAt || Date.now(); S.err[k] = null; }
      else { S.err[k] = ev.error; if (["needs_reauth", "server_not_connected", "blocked_by_policy", "approval_required", "not_in_manifest", "selection_required"].includes(ev.error?.code)) delete S.raw[k]; }
      render();
    }, { cache: { staleTime: 30000, gcTime: 3600000 }, refetchInterval: 180000 }));
  }
}
function countDue(pv, tv) {
  const live = s => !["完成", "取消", "暫停"].includes(s || ""), due = v => { const d = pDate(v); return d && days(d) <= 0; };
  return (tv || []).slice(1).filter(r => r[0] && r[1] && live(r[6]) && due(r[9])).length + (pv || []).slice(1).filter(r => r[0] && live(r[9]) && due(r[11])).length;
}
async function fetchOther() {
  if (!MCP) return; const sp = SPACE === "work" ? "personal" : "work", sid = SIDS[sp];
  try { const [p, t] = await Promise.all(["p", "t"].map(k => MCP.callTool(SERVER, "get_values", { spreadsheetId: sid, range: RANGES[k] }, { cache: { staleTime: 60000, gcTime: 3600000 } })));
    if (sp === SPACE) return; S.other = { sp, n: countDue(p.payload && p.payload.values, t.payload && t.payload.values) }; badgeUI(); } catch (e) {}
}
function badgeUI() {
  document.querySelectorAll("button[data-space]").forEach(b => { const sp = b.dataset.space, n = S.other && S.other.sp === sp ? S.other.n : 0;
    b.innerHTML = `<span class="sl">${sp === "work" ? "Work" : "Personal"}</span>` + (n ? `<span class="sbadge" title="${n} 件今天到期或逾期" aria-label="${n} 件今天到期或逾期">${n > 99 ? "99+" : n}</span>` : ""); });
}
function setSpace(sp) {
  SPACE = sp; applySpace(); spaceUI();
  try { localStorage.setItem("kb.space", sp); } catch (e) {}
  try { history.replaceState(null, "", "#" + sp); } catch (e) {}
  S.raw = {}; S.err = {}; S.stamp = {}; S.forms = {}; S.drafts = {}; S.alert = null; S.taskFeed.clear(); S.noteOpen.clear(); S.feedAll.clear(); S.kbProj = ""; S.tProj = "";
  loadPrefs(); render(true); window.scrollTo(0, 0); S.other = null; badgeUI();
  if (MCP) { watchSheets(); setTimeout(fetchOther, 1500); }
}
$("#refresh").addEventListener("click", async () => {
  if (!MCP) { boot(); return; }
  $("#updated").textContent = "Updating…";
  for (const [k, v] of Object.entries(S.err)) if (v) { try { const r = await MCP.callTool(SERVER, "get_values", { spreadsheetId: SID, range: RANGES[k] }, { cache: { refresh: true } }); S.raw[k] = r.payload; S.stamp[k] = Date.now(); S.err[k] = null; } catch (er) { S.err[k] = er; } }
  render(true);
  try { await MCP.invalidate(SERVER, "get_values"); } catch (er) {}
});
render(true);
boot();
