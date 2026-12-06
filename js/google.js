/* google.js — 讓看板在 claude.ai 以外（例如 GitHub Pages）也能跑。
 *
 * 看板原本透過 claude.ai 的連接器讀寫 Google 試算表與日曆：
 *   window.claude.use("mcp")       → { callTool, watchTool, invalidate }
 *   window.claude.use("downloads") → { save }
 * 在 claude.ai 裡這個檔案什麼都不做。在其他地方，它用 Google 登入（Google Identity Services）
 * 拿到存取權杖，直接呼叫 Google Sheets／Calendar REST API，模擬同一組介面，所以 app.js 不用改。
 *
 * 權杖只存在這個分頁的 sessionStorage（關掉分頁就沒了），不會送到 Google 以外的地方。
 */
(() => {
  "use strict";
  if (window.claude && typeof window.claude.use === "function") return; // 在 claude.ai 裡：用原本的連接器

  const CFG = window.WB_CONFIG || {};
  const SCOPES = [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/calendar.events",
    "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  ];
  const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets/";
  const CAL = "https://www.googleapis.com/calendar/v3/";
  const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Taipei"; } catch (e) { return "Asia/Taipei"; } })();
  const ls = { get(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }, set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} } };
  const ss = { get(k) { try { return sessionStorage.getItem(k) || ""; } catch (e) { return ""; } }, set(k, v) { try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch (e) {} } };

  /* ---------- 登入與權杖 ---------- */
  let token = "", exp = 0, granted = { sheets: true, calendar: true };
  let hadToken = false;
  try { const t = JSON.parse(ss.get("wb.tok") || "null"); if (t && t.token) { hadToken = true; if (t.exp > Date.now() + 60000) { token = t.token; exp = t.exp; granted = t.granted || granted; } } } catch (e) {}
  const waiters = [];
  let tokenClient = null, gis = null;
  const clientId = () => CFG.clientId || ls.get("wb.clientId");

  function loadGIS() {
    if (gis) return gis;
    gis = new Promise((res, rej) => {
      if (window.google && google.accounts && google.accounts.oauth2) return res();
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = () => res(); s.onerror = () => { gis = null; rej(new Error("載入 Google 登入元件失敗，請檢查網路後再試。")); };
      document.head.appendChild(s);
    });
    return gis;
  }
  function getToken() {
    if (token && Date.now() < exp - 60000) return Promise.resolve(token);
    return new Promise((res, rej) => { waiters.push({ res, rej }); gate(hadToken ? "expired" : "signin"); });
  }
  function ensureClient() {
    const id = clientId();
    if (!id || !(window.google && google.accounts && google.accounts.oauth2)) return null;
    if (!tokenClient || tokenClient._id !== id) {
        tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: id, scope: SCOPES.join(" "),
          callback: r => {
            if (!r || r.error || !r.access_token) { gateMsg(r && r.error === "access_denied" ? "你沒有允許存取，看板需要試算表權限才能運作。" : "登入沒有完成，請再試一次。"); return; }
            const has = s => { try { return google.accounts.oauth2.hasGrantedAllScopes(r, s); } catch (e) { return true; } };
            granted = { sheets: has(SCOPES[0]), calendar: has(SCOPES[1]) };
            if (!granted.sheets) { gateMsg("要勾選「查看、編輯、建立及刪除你的 Google 試算表」才能使用看板，請再登入一次並勾選。"); return; }
            hadToken = true; token = r.access_token; exp = Date.now() + (+r.expires_in || 3600) * 1000;
            ss.set("wb.tok", JSON.stringify({ token, exp, granted })); ls.set("wb.signedIn", "1");
            hideGate(); waiters.splice(0).forEach(w => w.res(token));
          },
          error_callback: e => gateMsg(e && e.type === "popup_closed" ? "登入視窗被關掉了，請再按一次。" : e && e.type === "popup_failed_to_open" ? "瀏覽器擋下了登入視窗，請允許這個網站開啟彈出視窗。" : "登入沒有完成，請再試一次。"),
        });
        tokenClient._id = id;
    }
    return tokenClient;
  }
  // 要在使用者點擊的同一個事件裡開登入視窗，否則 iPhone Safari 會擋掉彈出視窗
  function signIn() {
    if (!clientId()) { gate("noclient"); return; }
    const tc = ensureClient();
    if (!tc) { gateMsg("Google 登入元件還在載入，請再按一次。"); loadGIS().then(ensureClient).catch(err => gateMsg(err.message)); return; }
    gateMsg("", true);
    tc.requestAccessToken({ prompt: ls.get("wb.signedIn") ? "" : "consent" });
  }
  setTimeout(() => { if (clientId()) loadGIS().then(ensureClient).catch(() => {}); }, 0);
  function signOut() {
    const t = token || (() => { try { return (JSON.parse(ss.get("wb.tok") || "null") || {}).token || ""; } catch (e) { return ""; } })();
    token = ""; exp = 0; hadToken = false; ss.set("wb.tok", ""); ls.set("wb.signedIn", ""); cache.clear();
    const done = () => location.reload();
    if (!t) return done();
    fetch("https://oauth2.googleapis.com/revoke?token=" + encodeURIComponent(t), { method: "POST", keepalive: true, headers: { "Content-Type": "application/x-www-form-urlencoded" } }).catch(() => {}).finally(done);
  }

  /* ---------- 登入畫面 ---------- */
  const CSS = `#wbAuth{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:color-mix(in srgb,#0b1414 45%,transparent);padding:16px}
#wbAuth .box{background:var(--surface,#fff);color:var(--fg,#111);border-radius:14px;max-width:420px;width:100%;padding:22px 22px 18px;box-shadow:0 20px 60px rgba(0,0,0,.3);font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans TC",sans-serif}
#wbAuth h2{margin:0 0 6px;font-size:19px}#wbAuth p{margin:0 0 12px;color:var(--muted,#555)}#wbAuth .err{color:#b3261e;min-height:1em}
#wbAuth button{font:inherit;font-weight:700;min-height:44px;padding:0 18px;border-radius:10px;border:0;background:#1f5c5a;color:#fff;cursor:pointer;width:100%}
#wbAuth button:disabled{opacity:.6;cursor:wait}#wbAuth input{font:inherit;font-size:16px;width:100%;box-sizing:border-box;min-height:44px;padding:0 10px;border:1px solid #bbb;border-radius:8px;margin:0 0 10px}
#wbAuth small{display:block;margin-top:10px;color:var(--muted,#666);font-size:12.5px}`;
  let gateEl = null;
  let gateKind = "";
  function gate(kind) {
    if (gateEl && !gateEl.hidden && gateKind === kind) return;
    gateKind = kind;
    if (!document.body) { document.addEventListener("DOMContentLoaded", () => gate(kind), { once: true }); return; }
    if (!gateEl) {
      const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
      gateEl = document.createElement("div"); gateEl.id = "wbAuth"; gateEl.setAttribute("role", "dialog"); gateEl.setAttribute("aria-modal", "true");
      gateEl.addEventListener("click", e => {
        if (e.target.closest("[data-wb-signin]")) signIn();
        if (e.target.closest("[data-wb-saveid]")) { const v = (gateEl.querySelector("#wbCid").value || "").trim(); if (!/\.apps\.googleusercontent\.com$/.test(v)) { gateMsg("看起來不是 Google OAuth 用戶端 ID（應以 .apps.googleusercontent.com 結尾）。"); return; } ls.set("wb.clientId", v); gate("signin"); loadGIS().then(ensureClient).catch(e2 => gateMsg(e2.message)); }
      });
      document.body.appendChild(gateEl);
    }
    const H = {
      signin: `<h2>用 Google 帳號登入</h2><p>看板會讀寫你自己的 Google 試算表；日曆功能會讀寫你的 Google 日曆。資料不會經過其他伺服器。</p><p class="err" id="wbErr"></p><button type="button" data-wb-signin>Sign in with Google</button><small>權杖只存在這個分頁，關掉就清除。</small>`,
      expired: `<h2>Google 連線已過期</h2><p>Google 的登入每小時要更新一次。按一下就會接著剛才的動作。</p><p class="err" id="wbErr"></p><button type="button" data-wb-signin>重新連線</button>`,
      noclient: `<h2>還沒設定 Google 用戶端</h2><p>這個網站還沒填 Google OAuth 用戶端 ID。如果你是自己架設，請貼上你在 Google Cloud 建立的「網頁應用程式」用戶端 ID。</p><input id="wbCid" placeholder="xxxx.apps.googleusercontent.com" autocomplete="off"><p class="err" id="wbErr"></p><button type="button" data-wb-saveid>儲存</button>`,
    };
    gateEl.innerHTML = `<div class="box">${H[kind] || H.signin}</div>`;
    gateEl.hidden = false;
    const b = gateEl.querySelector("button"); if (b) b.focus();
  }
  function gateMsg(m, busy) { if (!gateEl) return; const e = gateEl.querySelector("#wbErr"); if (e) e.textContent = m || ""; const b = gateEl.querySelector("button"); if (b) b.disabled = !!busy; }
  function hideGate() { if (gateEl) gateEl.hidden = true; gateKind = ""; }

  /* ---------- HTTP ---------- */
  async function gfetch(url, opt, retried) {
    const t = await getToken();
    const o = opt || {}, headers = Object.assign({ Authorization: "Bearer " + t }, o.body ? { "Content-Type": "application/json" } : {});
    let r;
    try { r = await fetch(url, { method: o.method || "GET", headers, body: o.body ? JSON.stringify(o.body) : undefined }); }
    catch (e) { throw { code: "network", message: "連不到 Google，請檢查網路。" }; }
    if (r.status === 401 && !retried) { if (t === token) { token = ""; exp = 0; ss.set("wb.tok", ""); } return gfetch(url, opt, true); }
    if (o.okStatus && o.okStatus.includes(r.status)) return {};
    if (!r.ok) {
      let j = {}; try { j = await r.json(); } catch (e) {}
      const m = (j.error && j.error.message) || r.statusText || ("HTTP " + r.status);
      throw { code: r.status === 403 ? "forbidden" : r.status === 404 ? "not_found" : r.status === 429 ? "rate_limited" : "http_" + r.status, status: r.status, message: m };
    }
    if (r.status === 204) return {};
    const tx = await r.text(); return tx ? JSON.parse(tx) : {};
  }
  const q = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v)).join("&");
  const rfc = s => { if (!s) return undefined; if (/[zZ]|[+-]\d\d:?\d\d$/.test(s)) return s; const d = new Date(s); return isNaN(d) ? s : d.toISOString(); };
  const calId = a => encodeURIComponent((a && a.calendarId) || "primary");

  /* ---------- 日曆參數：連接器格式 → REST 格式 ---------- */
  const nextDay = d => { const x = new Date(d + "T00:00:00"); x.setDate(x.getDate() + 1); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
  function evBody(a) {
    const b = {};
    ["summary", "location", "description", "colorId", "visibility"].forEach(k => { if (a[k] !== undefined) b[k] = a[k]; });
    if (a.startTime) {
      // PATCH 會合併 start／end，所以另一種格式要明確清成 null，切換全天／有時間時才不會殘留
      if (a.allDay) { const sd = a.startTime.slice(0, 10); b.start = { date: sd, dateTime: null, timeZone: null }; b.end = { date: a.endTime ? a.endTime.slice(0, 10) : nextDay(sd), dateTime: null, timeZone: null }; }
      else { b.start = { dateTime: a.startTime, timeZone: TZ, date: null }; b.end = { dateTime: a.endTime || a.startTime, timeZone: TZ, date: null }; }
    }
    if (a.recurrenceData) b.recurrence = a.recurrenceData.map(r => /^(RRULE|EXRULE|RDATE|EXDATE):/.test(r) ? r : "RRULE:" + r);
    if (a.attendees) b.attendees = a.attendees.map(x => ({ email: x.email }));
    if (a.overrideReminders) b.reminders = { useDefault: false, overrides: a.overrideReminders.map(r => ({ method: r.method === "email" ? "email" : "popup", minutes: +r.minutes || 0 })) };
    else if (a.useDefaultReminders === true) b.reminders = { useDefault: true };
    else if (a.useDefaultReminders === false) b.reminders = { useDefault: false, overrides: [] };
    if (a.availability) b.transparency = a.availability === "AVAILABILITY_FREE" ? "transparent" : "opaque";
    if (a.addGoogleMeetUrl) b.conferenceData = { createRequest: { requestId: "wb" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), conferenceSolutionKey: { type: "hangoutsMeet" } } };
    return b;
  }
  const evQuery = a => q({ sendUpdates: a.notificationLevel === "ALL" || a.notificationLevel === "EXTERNAL_ONLY" ? (a.notificationLevel === "ALL" ? "all" : "externalOnly") : "none", conferenceDataVersion: a.addGoogleMeetUrl ? 1 : undefined });

  /* ---------- 各工具 ---------- */
  const TOOLS = {
    "Google Sheets": {
      async get_values(a) {
        const j = await gfetch(SHEETS + encodeURIComponent(a.spreadsheetId) + "/values/" + encodeURIComponent(a.range) + "?" + q({ valueRenderOption: "FORMATTED_VALUE", dateTimeRenderOption: "FORMATTED_STRING" }));
        return { range: j.range, values: j.values || [] };
      },
      async update_values(a) {
        const j = await gfetch(SHEETS + encodeURIComponent(a.spreadsheetId) + "/values/" + encodeURIComponent(a.range) + "?" + q({ valueInputOption: a.valueInputOption || "USER_ENTERED" }), { method: "PUT", body: { range: a.range, majorDimension: "ROWS", values: a.values } });
        return j;
      },
    },
    "Google Calendar": {
      async list_calendars(a) {
        const out = []; let pt = "";
        do { const j = await gfetch(CAL + "users/me/calendarList?" + q({ maxResults: Math.min(+a.pageSize || 100, 250), pageToken: pt })); out.push(...(j.items || [])); pt = j.nextPageToken || ""; } while (pt && out.length < 500);
        return { calendars: out };
      },
      async list_events(a) {
        const ev = []; let pt = "", head = {};
        do {
          const j = await gfetch(CAL + "calendars/" + calId(a) + "/events?" + q({ timeMin: rfc(a.startTime), timeMax: rfc(a.endTime), singleEvents: "true", orderBy: a.orderBy || "startTime", maxResults: Math.min(+a.pageSize || 250, 2500), pageToken: pt, q: a.query }));
          if (!pt) head = j; ev.push(...(j.items || [])); pt = j.nextPageToken || "";
        } while (pt && ev.length < 2500);
        return { events: ev, summary: head.summary, timeZone: head.timeZone, accessRole: head.accessRole, defaultReminders: head.defaultReminders };
      },
      async get_event(a) { return gfetch(CAL + "calendars/" + calId(a) + "/events/" + encodeURIComponent(a.eventId)); },
      async create_event(a) { return gfetch(CAL + "calendars/" + calId(a) + "/events?" + evQuery(a), { method: "POST", body: evBody(a) }); },
      async update_event(a) {
        const b = evBody(a);
        if (a.addedAttendees || a.removedAttendeeEmails) {
          const cur = await gfetch(CAL + "calendars/" + calId(a) + "/events/" + encodeURIComponent(a.eventId));
          const rm = new Set((a.removedAttendeeEmails || []).map(x => String(x).toLowerCase()));
          const list = (cur.attendees || []).filter(x => !rm.has(String(x.email || "").toLowerCase()));
          (a.addedAttendees || []).forEach(x => { if (!list.some(y => String(y.email).toLowerCase() === String(x.email).toLowerCase())) list.push({ email: x.email }); });
          b.attendees = list;
        }
        return gfetch(CAL + "calendars/" + calId(a) + "/events/" + encodeURIComponent(a.eventId) + "?" + evQuery(a), { method: "PATCH", body: b });
      },
      // 已經刪掉的行程（404／410）當作成功，和看板「刪了就好」的預期一致
      async delete_event(a) { return gfetch(CAL + "calendars/" + calId(a) + "/events/" + encodeURIComponent(a.eventId) + "?" + evQuery(a), { method: "DELETE", okStatus: [404, 410] }); },
    },
  };

  /* ---------- 快取、callTool、watchTool、invalidate ---------- */
  const cache = new Map(), watchers = new Set();
  let epoch = 0; // 每次 invalidate 加一：之前發出、之後才回來的結果不寫進快取
  const keyOf = (s, t, a) => s + "\u0001" + t + "\u0001" + JSON.stringify(a || {});
  const matches = (k, s, t, a) => k.startsWith(s + "\u0001" + (t ? t + "\u0001" : "")) && (!a || k === keyOf(s, t, a));
  async function callTool(server, tool, args, opts) {
    const fn = TOOLS[server] && TOOLS[server][tool];
    if (!fn) throw { code: "not_in_manifest", message: server + " / " + tool + " 不支援" };
    if (server === "Google Calendar" && !granted.calendar && token) throw { code: "forbidden", message: "登入時沒有允許日曆權限。到設定按「Sign out」後重新登入並勾選日曆。" };
    const c = opts && opts.cache, k = keyOf(server, tool, args), hit = cache.get(k);
    if (c && typeof c === "object" && !c.refresh && hit && Date.now() - hit.at < (+c.staleTime || 0)) return { payload: hit.payload, cache: { storedAt: hit.at } };
    const ep = epoch, payload = await fn(args || {});
    if (c !== false && ep === epoch && /^(get_|list_)/.test(tool)) cache.set(k, { at: Date.now(), payload });
    return { payload, cache: { storedAt: Date.now() } };
  }
  function watchTool(server, tool, args, handler, opts) {
    const w = { server, tool, args, handler, k: keyOf(server, tool, args), every: (opts && opts.refetchInterval) || 180000, last: 0, live: true, busy: false };
    // 抓取中又被要求重抓（例如剛寫入）：等這次回來後丟掉舊結果，再抓一次，避免舊資料蓋掉新資料
    w.run = () => {
      if (!w.live) return Promise.resolve();
      if (w.busy) { w.again = true; return w.busy; }
      w.busy = (async () => {
        do {
          w.again = false;
          let r, err;
          try { r = await callTool(server, tool, args, { cache: { refresh: true } }); } catch (e) { err = e; }
          if (w.again || !w.live) continue;
          w.last = Date.now();
          if (err) handler({ type: "error", error: err });
          else handler({ type: "data", result: { payload: r.payload, cache: { storedAt: r.cache.storedAt } } });
        } while (w.again && w.live);
        w.busy = null;
      })();
      return w.busy;
    };
    w.timer = setInterval(() => { if (!document.hidden) w.run(); }, w.every);
    watchers.add(w); setTimeout(w.run, 0);
    return () => { w.live = false; clearInterval(w.timer); watchers.delete(w); };
  }
  async function invalidate(server, tool, args) {
    epoch++;
    for (const k of [...cache.keys()]) if (matches(k, server, tool, args)) cache.delete(k);
    await Promise.all([...watchers].filter(w => matches(w.k, server, tool, args)).map(w => w.run()));
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) watchers.forEach(w => { if (Date.now() - w.last > 30000) w.run(); }); });

  const MCP = { callTool, watchTool, invalidate };
  const DL = {
    async save({ filename, data }) {
      const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
      const a = document.createElement("a"); a.href = url; a.download = filename || "download"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
  };
  // 設定面板加「Sign out」
  const addSignOut = () => { const pop = document.getElementById("setPop"), sheetBtn = document.getElementById("cfgSheet"); if (!pop || !sheetBtn || document.getElementById("wbSignOut")) return; const b = document.createElement("button"); b.type = "button"; b.className = "btn sm"; b.id = "wbSignOut"; b.textContent = "Sign out"; b.addEventListener("click", signOut); sheetBtn.insertAdjacentElement("afterend", b); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addSignOut, { once: true }); else addSignOut();
  window.claude = { standalone: true, use: async n => n === "mcp" ? MCP : n === "downloads" ? DL : null };
  window.WB = { signIn, signOut, get signedIn() { return !!token && Date.now() < exp; }, _test: { evBody, rfc } };
})();
