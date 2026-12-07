# 給 Claude 的作業說明（work-board）

## 這是什麼
工作看板的公開版。資料在使用者自己的 Google 試算表「工作項目追蹤」（模板見設定畫面的「建立副本」連結）；這個 repo 只有程式碼。

## 必守
- **不放任何真實資料**：試算表 ID、人名、廠商名、機台型號、artifact 網址、email 都不進 repo。唯一例外是 `js/app.js` 的 `TPL_COPY`：公開的空白模板試算表「建立副本」連結（只有表頭，沒有資料）。測試一律用 `tests/e2e.py` 的假資料。
- `js/app.js` 的畫面邏輯和 claude.ai 版共用：讀寫一律走 `MCP.callTool / watchTool / invalidate`，不要在 app.js 直接呼叫 Google API 或 `fetch`；需要新的 Google 功能時，在 `js/google.js` 的 `TOOLS` 加一個同名工具（參數格式跟 claude.ai 的 Google Sheets／Google Calendar 連接器一樣）。
- 試算表欄位用固定欄位字母讀寫：不要插入或刪除欄位；新欄位一律加在最右邊，並更新模板。
- 寫入前先讀回 A 欄確認編號還在同一列（app.js 的 `verifyId`）。
- UI 按鈕與標籤用英文，資料分類用中文。
- 每次改完：`node --check js/*.js`、跑 `python3 tests/e2e.py` 全過、看 `tests/out/` 截圖（桌機與手機），再更新 `CHANGELOG.md`。

## 檔案
- `js/app.js`、`css/app.css`：畫面（和 claude.ai 版共用邏輯）。
- `js/google.js`：Google 登入＋Sheets／Calendar REST，模擬 claude.ai 的連接器介面。
- `js/demo.js`：示範模式（設定畫面的 Try demo、或網址加 `?demo`）。記憶體假資料，不登入、不碰 Google；自動修改流程的截圖也從這裡開始。
- `js/wish.js`：側欄「Wish」，在看板裡開 GitHub issue 給自動修改流程（claude-bot，見 `scripts/bot/`）。
- `js/version.js`：版本號。

## 自動修改流程（claude-bot）
- GitHub Issue 帶 `claude` 標籤 → Actions 讓 Claude 改 → 測試 → 另一個 Claude 審查 → 自動合併上線。設定在 `.github/claude-bot.json`。
- 受保護、改了會被還原的檔案：`.github/`、`scripts/bot/`、`CLAUDE.md`、`index.html`、`js/google.js`、`js/demo.js`、`js/wish.js`、`js/config.js`。

## 版本
`js/version.js` 的 `WB_VERSION` 是目前版本，`CHANGELOG.md` 最上面寫這次改了什麼，兩個一起更新。
