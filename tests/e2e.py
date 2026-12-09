"""work-board 端對端測試：用 Playwright 攔下所有 Google 請求，換成記憶體裡的假試算表與假日曆。
不碰任何真實帳號。執行：python3 tests/e2e.py   （截圖存到 tests/out/）
"""
import asyncio, json, os, re, sys, threading, functools, http.server, socketserver, urllib.parse
from playwright.async_api import async_playwright
import datetime
# 假日曆行程放在「明天」（台北時間），不寫死日期，否則日期一過看板就不顯示
EV_DAY = (datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))) + datetime.timedelta(days=1)).strftime("%Y-%m-%d")

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "tests", "out"); os.makedirs(OUT, exist_ok=True)
FAILS = []
def check(cond, msg):
    print(("  ✓ " if cond else "  ❌ ") + msg)
    if not cond: FAILS.append(msg)

# ---------- 假試算表 ----------
def col2n(c):
    n = 0
    for ch in c: n = n * 26 + ord(ch) - 64
    return n - 1
def parse(rng):
    m = re.match(r"^'?(.*?)'?!([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$", rng)
    sh, c1, r1, c2, r2 = m.groups()
    return sh, int(r1) - 1, col2n(c1), (int(r2) - 1 if r2 else int(r1) - 1), (col2n(c2) if c2 else col2n(c1))

def base_data(n_tasks=2, n_logs=1):
    P = [["專案編號", "名稱", "目標"] + [""] * 17,
         ["P002", "Move-in & Installation", "SAT、CAT 通過", "TEM", "安裝", "機台A", "原廠", "", "高", "進行中", "2026-09-01", "2026-12-31", "", "", "66%", "", "下一步", "", ""],
         ["P003", "標準作業程序 SOP", "ISO", "SOP", "文件", "機台A", "N/A", "", "中", "進行中", "2026-10-16", "2026-12-31", "", "", "55%"]]
    T = [["任務編號"] + [""] * 17]
    for i in range(n_tasks):
        pid = "P002" if i % 2 == 0 else "P003"
        T.append([f"T{i+1:03d}", f"{pid}｜x", "", f"任務 {i+1} 中文名稱", "問題排除", "原廠", "進行中", "50%", "2026-11-01", "2026-12-20", "", "", "備註", "50%", ""])
    L = [["日期", "對象", "內容"]] + [["2026-11-19", "T001｜任務 1（P002）", f"紀錄 {i}", "W647", "", "P002", "2026-11-19 11:31:15"] for i in range(n_logs)]
    AUX = [[""] * 21 for _ in range(2)]
    AUX[0][20] = "週報姓名"
    return {"專案總表": P, "任務細項": T, "工作紀錄": L, "溝通紀錄": [["日期"]], "輔助": AUX}

class Fake:
    def __init__(self, data, sid="1TestSheetIdAbCdEfGhIjKlMnOpQrStUvWxYz012345"):
        self.data, self.sid, self.log, self.fail401, self.slow = data, sid, [], 0, 0
        self.events = [{"id": "ev1", "status": "confirmed", "summary": "測試會議", "start": {"dateTime": EV_DAY + "T10:00:00+08:00"}, "end": {"dateTime": EV_DAY + "T11:00:00+08:00"}, "organizer": {"email": "me@example.com", "self": True}, "htmlLink": "https://calendar.google.com/x"}]
    def get(self, rng):
        sh, r1, c1, r2, c2 = parse(rng); g = self.data.get(sh)
        if g is None: return None
        out = []
        for r in range(r1, min(r2 + 1, len(g))):
            row = (g[r] + [""] * (c2 + 1))[c1:c2 + 1]
            while row and row[-1] == "": row.pop()
            out.append(row)
        while out and not out[-1]: out.pop()
        return out
    def put(self, rng, values):
        sh, r1, c1, _, _ = parse(rng); g = self.data.setdefault(sh, [])
        for i, row in enumerate(values):
            while len(g) <= r1 + i: g.append([])
            for j, v in enumerate(row):
                if v is None: continue
                rr = g[r1 + i]
                while len(rr) <= c1 + j: rr.append("")
                rr[c1 + j] = v

    async def handle(self, route, request):
        url, method = request.url, request.method
        body = request.post_data
        self.log.append({"m": method, "u": url, "b": json.loads(body) if body else None, "auth": request.headers.get("authorization", "")})
        if self.fail401 > 0:
            self.fail401 -= 1
            return await route.fulfill(status=401, json={"error": {"message": "expired"}})
        u = urllib.parse.urlparse(url)
        if u.netloc == "oauth2.googleapis.com": return await route.fulfill(status=200, body="")
        if u.netloc == "sheets.googleapis.com":
            m = re.match(r"/v4/spreadsheets/([^/]+)/values/(.+)$", u.path)
            sid, rng = urllib.parse.unquote(m.group(1)), urllib.parse.unquote(m.group(2))
            if sid != self.sid: return await route.fulfill(status=404, json={"error": {"message": "Requested entity was not found."}})
            if method == "GET":
                v = self.get(rng)
                if self.slow: await asyncio.sleep(self.slow)
                if v is None: return await route.fulfill(status=400, json={"error": {"message": "Unable to parse range"}})
                return await route.fulfill(json={"range": rng, "majorDimension": "ROWS", "values": v})
            self.put(rng, json.loads(body)["values"]); return await route.fulfill(json={"updatedRange": rng})
        p = u.path.replace("/calendar/v3/", "")
        if p.startswith("users/me/calendarList"):
            return await route.fulfill(json={"items": [{"id": "me@example.com", "summary": "me@example.com", "primary": True, "accessRole": "owner"}, {"id": "zh#holiday@group.v.calendar.google.com", "summary": "假日", "accessRole": "reader"}]})
        m = re.match(r"calendars/([^/]+)/events(?:/([^/?]+))?", p)
        eid = m.group(2) and urllib.parse.unquote(m.group(2))
        if method == "GET" and not eid:
            return await route.fulfill(json={"summary": "me@example.com", "timeZone": "Asia/Taipei", "accessRole": "owner", "defaultReminders": [{"method": "popup", "minutes": 10}], "items": self.events})
        if method == "GET":
            e = next((x for x in self.events if x["id"] == eid), None)
            return await route.fulfill(json=e) if e else await route.fulfill(status=404, json={"error": {"message": "Not Found"}})
        if method == "POST":
            e = json.loads(body); e["id"] = f"new{len(self.events)}"; e["status"] = "confirmed"; self.events.append(e); return await route.fulfill(json=e)
        if method == "PATCH":
            e = next((x for x in self.events if x["id"] == eid), None)
            if not e: return await route.fulfill(status=404, json={"error": {"message": "Not Found"}})
            e.update(json.loads(body)); return await route.fulfill(json=e)
        if method == "DELETE":
            if not any(x["id"] == eid for x in self.events): return await route.fulfill(status=410, json={"error": {"message": "Resource has been deleted"}})
            self.events = [x for x in self.events if x["id"] != eid]; return await route.fulfill(status=204, body="")

FAKE_GIS = """window.__gis={n:0,denyCal:false};window.google={accounts:{oauth2:{
initTokenClient(c){return{requestAccessToken(o){__gis.n++;__gis.prompt=o&&o.prompt;setTimeout(()=>c.callback({access_token:'tok'+__gis.n,expires_in:3600}),20)}}},
hasGrantedAllScopes(r,s){return !(__gis.denyCal&&/calendar/.test(s))},revoke(t,cb){cb&&cb()}}}};"""

def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
    s = socketserver.ThreadingTCPServer(("127.0.0.1", 0), h); s.daemon_threads = True
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s.server_address[1]

async def new_page(b, port, fake, vp=None, client_id="test.apps.googleusercontent.com", fresh=True):
    ctx = await b.new_context(viewport=vp or {"width": 1366, "height": 900})
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.route("https://accounts.google.com/gsi/client", lambda r: r.fulfill(body=FAKE_GIS, content_type="text/javascript"))
    await pg.route(re.compile(r"https://(sheets\.googleapis\.com|www\.googleapis\.com/calendar|oauth2\.googleapis\.com)/.*"), fake.handle)
    await pg.route("**/js/config.js", lambda r: r.fulfill(body=f'window.WB_CONFIG={{clientId:"{client_id}"}};', content_type="text/javascript"))
    await pg.route(re.compile(r"https://cdn(js)?\..*"), lambda r: r.abort())
    await pg.route(re.compile(r"https://api\.github\.com/.*"), GH.handle)
    await pg.goto(f"http://127.0.0.1:{port}/index.html")
    return ctx, pg, errs

class FakeGH:
    """假 GitHub API：許願（wish.js）用。不碰真的 GitHub。"""
    def __init__(self): self.reset()
    def reset(self):
        self.log, self.issues, self.allow = [], [], ["kensu-1219"]
    async def handle(self, route, request):
        u = urllib.parse.urlparse(request.url); path, m = u.path, request.method
        body = json.loads(request.post_data) if request.post_data else None
        self.log.append({"m": m, "p": path, "b": body, "auth": request.headers.get("authorization", "")})
        auth = request.headers.get("authorization", "")
        if path == "/user":
            if auth != "Bearer ghp_" + "a" * 36: return await route.fulfill(status=401, json={"message": "Bad credentials"})
            return await route.fulfill(json={"login": "kensu-1219"})
        if path.endswith("/contents/.github/claude-bot.json"):
            import base64
            c = base64.b64encode(json.dumps({"allow": self.allow, "app": "中文"}, ensure_ascii=False).encode()).decode()
            return await route.fulfill(json={"content": c})
        if path.endswith("/issues") and m == "POST":
            n = len(self.issues) + 1
            it = {"number": n, "title": body["title"], "body": body["body"], "labels": [{"name": l} for l in body.get("labels", [])], "state": "open", "comments": 1, "html_url": f"https://github.com/x/issues/{n}", "created_at": "2026-12-07T00:00:00Z", "updated_at": "2026-12-07T00:00:00Z", "user": {"login": "kensu-1219"}}
            self.issues.insert(0, it); return await route.fulfill(status=201, json=it)
        if path.endswith("/issues") and m == "GET": return await route.fulfill(json=self.issues)
        if re.search(r"/issues/\d+/comments$", path) and m == "GET":
            return await route.fulfill(json=[{"user": {"type": "Bot"}, "body": "❌ 測試沒過\n細節"}])
        if re.search(r"/issues/\d+/comments$", path) and m == "POST": return await route.fulfill(status=201, json={"id": 1})
        if re.search(r"/issues/\d+/labels", path): return await route.fulfill(status=200 if m != "DELETE" else 200, json=[])
        if re.search(r"/issues/\d+$", path) and m == "PATCH": return await route.fulfill(json={})
        return await route.fulfill(status=404, json={"message": "Not Found"})
GH = FakeGH()

async def main():
    port = serve()
    async with async_playwright() as p:
        ch = os.environ.get("CHROME")  # 自動修改流程（GitHub Actions）用系統的 Chrome
        b = await p.chromium.launch(**({"executable_path": ch, "args": ["--no-sandbox"]} if ch and os.path.exists(ch) else {}))

        print("1. 第一次使用：設定 → 登入 → 讀到看板")
        fake = Fake(base_data())
        ctx, pg, errs = await new_page(b, port, fake)
        await pg.wait_for_selector("#setupGo")
        check("Google 帳號登入" in await pg.inner_text("#view"), "設定畫面顯示獨立版說明（不是 claude.ai 連接器）")
        await pg.fill("#setupUrl", "https://docs.google.com/spreadsheets/d/1TestSheetIdAbCdEfGhIjKlMnOpQrStUvWxYz012345/edit#gid=0")
        await pg.fill("#setupName", "王小明")
        await pg.click("#setupGo")
        await pg.wait_for_selector("#wbAuth [data-wb-signin]")
        await pg.screenshot(path=os.path.join(OUT, "01_signin.png"))
        await pg.click("#wbAuth [data-wb-signin]")
        await pg.wait_for_selector('[data-open="P002"]', timeout=8000)
        check(await pg.evaluate("__gis.prompt") == "consent", "第一次登入要求完整授權畫面")
        check(all(l["auth"] == "Bearer tok1" for l in fake.log), "所有 Google 請求都帶權杖")
        check(fake.data["輔助"][1][20] == "王小明", "週報姓名寫入 輔助!U2（中文）")
        check(await pg.is_hidden("#wbAuth"), "登入後畫面關閉")
        await pg.screenshot(path=os.path.join(OUT, "02_board.png"))

        print("2. 寫入：改任務名稱")
        await pg.click('[data-open="P002"]'); await pg.wait_for_timeout(300)
        if not await pg.query_selector('.tn-e[data-edit="t:T001:content"]'):
            await pg.click('[data-topen="T001"]'); await pg.wait_for_timeout(300)
        await pg.click('.tn-e[data-edit="t:T001:content"]')
        await pg.fill('textarea[data-k="t:T001:content"]', "新名稱：對位校正")
        await pg.keyboard.press("Enter"); await pg.wait_for_timeout(1200)
        puts = [l for l in fake.log if l["m"] == "PUT"]
        check(any("valueInputOption=USER_ENTERED" in l["u"] and l["b"]["values"] == [["新名稱：對位校正"]] for l in puts), "PUT 寫入任務名稱（USER_ENTERED）")
        check(fake.data["任務細項"][1][3] == "新名稱：對位校正", "假試算表 任務細項!D2 已更新")

        print("3. 狀態下拉（含 null 略過儲存格）")
        sel = pg.locator('select[data-set="t:T001:status"]')
        await sel.select_option("完成"); await pg.wait_for_timeout(1200)
        row = fake.data["任務細項"][1]
        check(row[6] == "完成" and row[10] != "", "狀態改完成並寫入完成日")
        check(row[7] == "50%", "中間欄位（進度）沒被 null 覆蓋")

        print("4. 日曆：讀取、各種建立參數、改來賓、刪除已不存在的行程")
        await pg.wait_for_timeout(800)
        check("測試會議" in await pg.inner_text("body"), "日曆行程顯示在看板上")
        r = await pg.evaluate("""async()=>{const m=await window.claude.use('mcp');
          const a=await m.callTool('Google Calendar','create_event',{summary:'全天三天',startTime:'2026-12-10T00:00:00',endTime:'2026-12-13T00:00:00',allDay:true,recurrenceData:['FREQ=MONTHLY;BYDAY=-1WE'],useDefaultReminders:false,addGoogleMeetUrl:true,availability:'AVAILABILITY_FREE',attendees:[{email:'a@example.com'}],notificationLevel:'ALL'});
          const b=await m.callTool('Google Calendar','create_event',{summary:'☐ 提醒',startTime:'2026-12-09T09:00:00',endTime:'2026-12-09T09:15:00',overrideReminders:[{method:'popup',minutes:0}],colorId:'5',availability:'AVAILABILITY_FREE'});
          await m.callTool('Google Calendar','update_event',{eventId:a.payload.id,addedAttendees:[{email:'b@example.com'}],removedAttendeeEmails:['A@example.com'],notificationLevel:'NONE'});
          await m.callTool('Google Calendar','delete_event',{eventId:'gone-already',notificationLevel:'NONE'});
          return [a.payload.id,b.payload.id]}""")
        posts = [l for l in fake.log if l["m"] == "POST"]
        a, bb = posts[0], posts[1]
        check(a["b"]["start"]["date"] == "2026-12-10" and a["b"]["end"]["date"] == "2026-12-13" and a["b"]["start"]["dateTime"] is None, "全天行程用 date（結束日不含）")
        check(a["b"]["recurrence"] == ["RRULE:FREQ=MONTHLY;BYDAY=-1WE"], "重複規則補上 RRULE:")
        check(a["b"]["reminders"] == {"useDefault": False, "overrides": []} and a["b"]["transparency"] == "transparent", "提醒關閉、顯示為有空")
        check("conferenceDataVersion=1" in a["u"] and "sendUpdates=all" in a["u"] and a["b"]["conferenceData"]["createRequest"]["conferenceSolutionKey"]["type"] == "hangoutsMeet", "Meet＋寄邀請")
        check(bb["b"]["start"]["dateTime"] == "2026-12-09T09:00:00" and bb["b"]["start"]["date"] is None and bb["b"]["reminders"]["overrides"] == [{"method": "popup", "minutes": 0}] and "sendUpdates=none" in bb["u"], "手機提醒格式（準時、不寄信）")
        patch = [l for l in fake.log if l["m"] == "PATCH"][-1]
        check([x["email"] for x in patch["b"]["attendees"]] == ["b@example.com"], "改來賓：大小寫不同也能移除、新增不重複")
        check(any(l["m"] == "DELETE" and "gone-already" in l["u"] for l in fake.log), "刪除已不存在的行程視為成功")

        print("5. 權杖過期：401 → 跳出重新連線 → 接著完成")
        fake.fail401 = 1
        t = asyncio.ensure_future(pg.evaluate("async()=>{const m=await window.claude.use('mcp');const r=await m.callTool('Google Sheets','get_values',{spreadsheetId:'1TestSheetIdAbCdEfGhIjKlMnOpQrStUvWxYz012345',range:\"'專案總表'!A1:C3\"},{cache:false});return r.payload.values.length}"))
        await pg.wait_for_selector("#wbAuth:not([hidden]) [data-wb-signin]", timeout=5000)
        check("過期" in await pg.inner_text("#wbAuth"), "顯示「連線已過期」")
        await pg.click("#wbAuth [data-wb-signin]")
        n = await t
        check(n == 3 and await pg.evaluate("__gis.prompt") == "", "重新連線不再要求完整授權，原本的讀取完成")
        check(fake.log[-1]["auth"] == "Bearer tok2", "改用新權杖")

        print("6. 下載（匯出週報用的儲存）")
        async with pg.expect_download() as dl:
            await pg.evaluate("async()=>{const d=await window.claude.use('downloads');await d.save({filename:'週報_W649.xlsx',data:new Blob(['x'])})}")
        check((await dl.value).suggested_filename == "週報_W649.xlsx", "中文檔名下載")
        check(not errs, "沒有 JavaScript 錯誤：" + "; ".join(errs[:3]))
        await ctx.close()

        print("7b. 舊版試算表：輔助分頁沒有 U 欄（超出範圍）也能開始")
        fk7 = Fake(base_data()); fk7.data["輔助"] = [[""] * 20 for _ in range(2)]
        orig_get = fk7.get
        def g7(rng, _o=orig_get):
            if "'輔助'!U" in rng or "輔助!U" in rng: return None
            return _o(rng)
        fk7.get = g7
        async def h7(route, request, _h=fk7.handle):
            if "%E8%BC%94%E5%8A%A9'!U" in request.url or "輔助'!U" in urllib.parse.unquote(request.url):
                return await route.fulfill(status=400, json={"error": {"message": "Range ('輔助'!U1) exceeds grid limits. Max rows: 3000, max columns: 20"}})
            return await _h(route, request)
        fk7.handle = h7
        ctx, pg, errs = await new_page(b, port, fk7)
        await pg.wait_for_selector("#setupGo")
        await pg.fill("#setupUrl", f"https://docs.google.com/spreadsheets/d/{fk7.sid}/edit"); await pg.fill("#setupName", "測試")
        await pg.click("#setupGo"); await pg.click("#wbAuth [data-wb-signin]")
        try: await pg.wait_for_selector('[data-open="P002"]', timeout=8000); ok7 = True
        except Exception: ok7 = False
        check(ok7, "輔助!U 超出範圍時仍能完成設定、讀到看板")
        check(not errs, "沒有 JavaScript 錯誤：" + "; ".join(errs[:3]))
        await ctx.close()

        print("7. 錯的試算表網址")
        fake2 = Fake(base_data(), sid="OTHER")
        ctx, pg, errs = await new_page(b, port, fake2)
        await pg.wait_for_selector("#setupGo")
        await pg.fill("#setupUrl", "https://docs.google.com/spreadsheets/d/1TestSheetIdAbCdEfGhIjKlMnOpQrStUvWxYz012345/edit")
        await pg.click("#setupGo")
        await pg.click("#wbAuth [data-wb-signin]")
        await pg.wait_for_selector("#setupGo", timeout=8000); await pg.wait_for_timeout(300)
        check("讀不到這份試算表" in await pg.inner_text("#view"), "404 → 顯示讀不到試算表")
        await pg.fill("#setupUrl", "亂打的字")
        await pg.click("#setupGo"); await pg.wait_for_timeout(300)
        check("看不懂這個網址" in await pg.inner_text("#view"), "壞網址 → 提示")
        check(not errs, "沒有 JavaScript 錯誤")
        await ctx.close()

        print("8. 沒設定用戶端 ID")
        ctx, pg, errs = await new_page(b, port, Fake(base_data()), client_id="")
        await pg.fill("#setupUrl", "https://docs.google.com/spreadsheets/d/1TestSheetIdAbCdEfGhIjKlMnOpQrStUvWxYz012345/edit"); await pg.click("#setupGo")
        await pg.wait_for_selector("#wbAuth [data-wb-signin]"); await pg.click("#wbAuth [data-wb-signin]")
        await pg.wait_for_selector("#wbCid")
        await pg.fill("#wbCid", "not-an-id"); await pg.click("[data-wb-saveid]")
        check("看起來不是" in await pg.inner_text("#wbAuth"), "錯的 ID 會擋下")
        await pg.fill("#wbCid", "123-abc.apps.googleusercontent.com"); await pg.click("[data-wb-saveid]")
        for _ in range(50):
            if await pg.evaluate("!!(window.google && window.google.accounts)"): break
            await pg.wait_for_timeout(100)
        await pg.click("#wbAuth [data-wb-signin]")
        await pg.wait_for_selector('[data-open="P002"]', timeout=8000)
        check(True, "貼上 ID 後可以登入並載入")
        await ctx.close()

        print("9. 大量資料：600 任務、2000 筆紀錄")
        big = Fake(base_data(n_tasks=598, n_logs=1998))
        ctx, pg, errs = await new_page(b, port, big)
        await pg.evaluate("localStorage.setItem('kbt.sid','1TestSheetIdAbCdEfGhIjKlMnOpQrStUvWxYz012345');localStorage.setItem('kbt.name','王小明')")
        await pg.reload()
        await pg.click("#wbAuth [data-wb-signin]")
        t0 = asyncio.get_event_loop().time()
        await pg.wait_for_selector('[data-open="P002"]', timeout=15000)
        dt = asyncio.get_event_loop().time() - t0
        check(dt < 8, f"載入時間 {dt:.1f}s")
        await pg.click('[data-open="P002"]'); await pg.wait_for_timeout(500)
        check(not errs, "沒有 JavaScript 錯誤：" + "; ".join(errs[:3]))
        await ctx.close()

        print("11. 寫入後的競態：抓取中被 invalidate、快取回填、全天切換、Sign out")
        fk = Fake(base_data())
        ctx, pg, errs = await new_page(b, port, fk)
        await pg.evaluate("localStorage.setItem('kbt.sid','SID0')".replace('SID0', fk.sid)); await pg.reload()
        await pg.click("#wbAuth [data-wb-signin]"); await pg.wait_for_selector('[data-open="P002"]', timeout=8000)
        fk.data["工作紀錄"] = [["日期"], ["OLD"]]; fk.slow = 0.6
        await pg.evaluate("""async(sid)=>{const m=await window.claude.use('mcp');window.__seen=[];
          window.__un=m.watchTool('Google Sheets','get_values',{spreadsheetId:sid,range:"'工作紀錄'!A1:A5"},ev=>{if(ev.type==='data')__seen.push(ev.result.payload.values[1][0])},{refetchInterval:999999});
          window.__c=m.callTool('Google Sheets','get_values',{spreadsheetId:sid,range:"'工作紀錄'!A1:A9"},{cache:{staleTime:600000}});}""", fk.sid)
        await pg.wait_for_timeout(200)
        fk.data["工作紀錄"] = [["日期"], ["NEW"]]
        await pg.evaluate("async()=>{const m=await window.claude.use('mcp');await m.invalidate('Google Sheets','get_values');await __c}")
        fk.slow = 0
        seen = await pg.evaluate("__seen")
        check(seen and seen[-1] == "NEW" and "OLD" not in seen, f"抓取中被 invalidate：舊結果被丟掉，最後是新資料（{seen}）")
        v = await pg.evaluate("async(sid)=>{const m=await window.claude.use('mcp');const r=await m.callTool('Google Sheets','get_values',{spreadsheetId:sid,range:\"'工作紀錄'!A1:A9\"},{cache:{staleTime:600000}});return r.payload.values[1][0]}", fk.sid)
        check(v == "NEW", "invalidate 前發出的讀取沒有把舊資料寫回快取")
        await pg.evaluate("async()=>{const m=await window.claude.use('mcp');await m.callTool('Google Calendar','update_event',{eventId:'ev1',startTime:'2026-12-08T00:00:00',endTime:'2026-12-09T00:00:00',allDay:true});await m.callTool('Google Calendar','create_event',{summary:'x',startTime:'2026-12-20T00:00:00',allDay:true})}")
        pa = [l for l in fk.log if l["m"] == "PATCH"][-1]["b"]; po = [l for l in fk.log if l["m"] == "POST"][-1]["b"]
        check(pa["start"] == {"date": "2026-12-08", "dateTime": None, "timeZone": None}, "改成全天時清掉舊的 dateTime")
        check(po["end"]["date"] == "2026-12-21", "全天沒給結束日 → 隔天")
        await pg.click("#setBtn"); await pg.click("#wbSignOut"); await pg.wait_for_timeout(800)
        check(any("oauth2.googleapis.com/revoke" in l["u"] and l["m"] == "POST" for l in fk.log), "Sign out 向 Google 撤銷權杖")
        check(await pg.evaluate("sessionStorage.getItem('wb.tok')") is None, "Sign out 後權杖清除")
        check(not errs, "沒有 JavaScript 錯誤：" + "; ".join(errs[:3]))
        await ctx.close()

        print("12. 示範模式：不用登入、假資料、可寫入、不動真實設定")
        GH.reset()
        ctx, pg, errs = await new_page(b, port, Fake(base_data()))
        await pg.wait_for_selector("#wbDemo")
        await pg.click("#wbDemo"); await pg.wait_for_selector("#wbDemoBar", timeout=8000); await pg.wait_for_timeout(1500)
        txt = await pg.inner_text("body")
        check("Instrument Installation" in txt or "Calibration Procedure" in txt, "示範資料讀出來（專案卡片）")
        check(await pg.locator("#wbAuth:not([hidden])").count() == 0, "示範模式不跳 Google 登入")
        await pg.screenshot(path=os.path.join(OUT, "12_demo.png"))
        before = await pg.evaluate("WBDemo._sheets['工作紀錄'].length")
        await pg.evaluate("async()=>{const m=await window.claude.use('mcp');await m.callTool('Google Sheets','update_values',{spreadsheetId:'demo-sheet',range:\"'工作紀錄'!A20:C20\",values:[['2026-12-07','x','測試']]})}")
        wk = await pg.evaluate("WBDemo._sheets['工作紀錄'][19][3]")
        check(wk.startswith("W"), f"示範模式寫入後自動帶出週別（{wk}）")
        check(await pg.evaluate("localStorage.getItem('kbt.sid')") == "demo-sheet", "示範時看板讀到假的試算表 ID")
        check(await pg.evaluate("localStorage.getItem('toString')") is None, "localStorage 包裝不會吃到物件原型的名字")
        bar = await pg.evaluate("(()=>{const r=document.getElementById('wbDemoBar').getBoundingClientRect();return [r.top, innerHeight]})()")
        check(bar[0] > bar[1] / 2, f"示範提示浮在畫面下方，不蓋住上方工具列（top={bar[0]:.0f}）")
        check(await pg.locator("#openSheet").is_hidden(), "示範時隱藏連到假試算表的 Open sheet")
        await pg.route("**/exceljs*", lambda r: r.continue_())
        await pg.evaluate("window.claude.use('downloads').then(d=>{const s=d.save;d.save=a=>{window.__dl=a.filename;}})")
        await pg.evaluate("window.loadExcel=undefined")
        await pg.click("#expWeekly"); await pg.wait_for_timeout(1500)
        tt = await pg.inner_text("#toast")
        check("Unable to parse range" not in tt, f"示範模式 Export weekly 不會因為缺「週報」表失敗（{tt[:40]!r}）")
        rows = await pg.evaluate("WBDemo._sheets['週報'].length")
        check(rows > 3, f"示範資料有「週報」表（{rows} 列）")
        await pg.click("#wbDemoExit"); await pg.wait_for_selector("#setupGo", timeout=8000)
        raw = await pg.evaluate("Object.getOwnPropertyDescriptor(Storage.prototype,'getItem').value.call(localStorage,'kbt.sid')")
        check(raw is None, "離開示範後回到設定畫面，真實設定沒被寫入")
        check(await pg.evaluate("localStorage.getItem('kbt3')") is None, "示範時的展開／篩選不會寫進真實的看板偏好")
        check(not errs, "沒有 JavaScript 錯誤：" + "; ".join(errs[:3]))
        await ctx.close()
        # 已有真實設定時進示範，離開後設定還在
        fk = Fake(base_data())
        ctx, pg, errs = await new_page(b, port, fk)
        await pg.evaluate(f"localStorage.setItem('kbt.sid','{fk.sid}');sessionStorage.setItem('wb.demo','1')"); await pg.reload()
        await pg.wait_for_selector("#wbDemoBar", timeout=8000); await pg.wait_for_timeout(800)
        await pg.click("#wbDemoExit"); await pg.wait_for_selector("#wbAuth [data-wb-signin]", timeout=8000)
        check(await pg.evaluate("localStorage.getItem('kbt.sid')") == fk.sid, "示範前後，真實試算表設定不變")
        check(len(fk.log) == 0, "示範期間沒有任何 Google API 請求")
        await ctx.close()

        print("13. 許願（Wish）：連結鑰匙、送出、看狀態、補充再試、沒鑰匙改開 GitHub")
        GH.reset()
        ctx, pg, errs = await new_page(b, port, Fake(base_data()))
        await pg.evaluate("sessionStorage.setItem('wb.demo','1')"); await pg.reload(); await pg.wait_for_selector("#wishBtn", timeout=8000)
        await pg.click("#wishBtn"); await pg.wait_for_selector("#wbWish:not([hidden]) #wsTitle")
        check("公開" in await pg.inner_text("#wbWish"), "提醒需求會公開")
        await pg.screenshot(path=os.path.join(OUT, "13_wish.png"))
        await pg.click("#wbWish [data-w=token]"); await pg.fill("#wsTok", "ghp_bad"); await pg.click("#wbWish [data-w=tokOk]")
        check("格式不對" in await pg.inner_text("#wsTokMsg"), "鑰匙格式錯誤會提示")
        await pg.fill("#wsTok", "ghp_" + "b" * 36); await pg.click("#wbWish [data-w=tokOk]"); await pg.wait_for_timeout(400)
        check("不認得" in await pg.inner_text("#wsTokMsg"), "錯的鑰匙（401）會提示")
        await pg.fill("#wsTok", "ghp_" + "a" * 36); await pg.click("#wbWish [data-w=tokOk]"); await pg.wait_for_selector("#wbWish .who", timeout=5000)
        check("kensu-1219" in await pg.inner_text("#wbWish .who"), "連結成功，顯示帳號")
        await pg.click("#wbWish [data-w=kind][data-k=bug]")
        await pg.fill("#wsTitle", "按鈕沒反應"); await pg.fill("#wsWhat", "在首頁按 Done 沒反應 <b>中文</b>")
        await pg.click("#wbWish [data-w=send]"); await pg.wait_for_timeout(800)
        post = [l for l in GH.log if l["m"] == "POST" and l["p"].endswith("/issues")]
        check(len(post) == 1 and post[0]["b"]["title"] == "[需求] 按鈕沒反應" and post[0]["b"]["labels"] == ["claude"], "送出 issue：標題、claude 標籤")
        check("【有東西壞了】" in post[0]["b"]["body"] and ("v" + re.search(r'WB_VERSION = "([^"]+)"', open(os.path.join(ROOT, "js", "version.js"), encoding="utf-8").read()).group(1)) in post[0]["b"]["body"], "內容帶類型與版本")
        check(post[0]["auth"] == "Bearer ghp_" + "a" * 36 and "/repos/kensu-1219/work-board/" in post[0]["p"], "送到 work-board、帶鑰匙")
        lst = await pg.inner_text("#wsList")
        check("#1 按鈕沒反應" in lst and "沒完成" in lst, f"最近的許願列出狀態（{lst[:40]!r}）")
        check(await pg.locator("#wbWish .it b").count() == 0, "標題裡的 HTML 有跳脫")
        await pg.click("#wbWish [data-w=retry]"); await pg.fill("#wsMore", "還是不行"); await pg.click("#wbWish [data-w=retryOk]"); await pg.wait_for_timeout(500)
        ms = [l["m"] + " " + l["p"].split("/issues/")[-1] for l in GH.log if "/issues/1" in l["p"]]
        check(any(x.startswith("POST 1/comments") for x in ms) and any(x.startswith("DELETE 1/labels") for x in ms) and any(x == "POST 1/labels" for x in ms), f"補充再試：留言、拿掉再加標籤（{ms}）")
        await pg.keyboard.press("Escape"); check(await pg.locator("#wbWish[hidden]").count() == 1, "Esc 關閉")
        check(not errs, "沒有 JavaScript 錯誤：" + "; ".join(errs[:3]))
        await ctx.close()
        # 沒鑰匙 → 開 GitHub 預填頁
        ctx, pg, errs = await new_page(b, port, Fake(base_data()), vp={"width": 393, "height": 852})
        await pg.evaluate("sessionStorage.setItem('wb.demo','1')"); await pg.reload(); await pg.wait_for_timeout(800)
        await pg.evaluate("window.open=(u)=>{window.__opened=u}; WBWish.open()")
        await pg.fill("#wsTitle", "想要顏色標籤"); await pg.click("#wbWish [data-w=send]")
        u = await pg.evaluate("window.__opened") or ""
        check("github.com/kensu-1219/work-board/issues/new" in u and "template=claude-request.yml" in u, "沒鑰匙時開 GitHub 預填頁")
        await pg.evaluate("WBWish.open()"); await pg.screenshot(path=os.path.join(OUT, "13_wish_phone.png"))
        sw = await pg.evaluate("document.documentElement.scrollWidth")
        check(sw <= 393, f"手機許願視窗沒有橫向捲動（{sw}px）")
        check(not errs, "沒有 JavaScript 錯誤：" + "; ".join(errs[:3]))
        await ctx.close()

        print("10. 手機 393px")
        ctx, pg, errs = await new_page(b, port, Fake(base_data()), vp={"width": 393, "height": 852})
        await pg.evaluate("localStorage.setItem('kbt.sid','1TestSheetIdAbCdEfGhIjKlMnOpQrStUvWxYz012345')"); await pg.reload()
        await pg.screenshot(path=os.path.join(OUT, "10_phone_signin.png"))
        await pg.click("#wbAuth [data-wb-signin]")
        await pg.wait_for_selector('[data-open="P002"]', timeout=8000)
        await pg.click('[data-open="P002"]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=os.path.join(OUT, "11_phone_board.png"))
        sw = await pg.evaluate("document.documentElement.scrollWidth")
        check(sw <= 393, f"沒有橫向捲動（{sw}px）")
        check(not errs, "沒有 JavaScript 錯誤")
        await ctx.close()
        await b.close()
    print("\n" + ("全部通過" if not FAILS else f"❌ {len(FAILS)} 項失敗"))
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
