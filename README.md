# 工作看板 work-board

專案、任務、工作紀錄、溝通紀錄、週報與日曆的看板。**資料留在你自己的 Google 試算表**，這個網站只負責顯示和寫回；不經過任何其他伺服器。

- 網址：https://kensu-1219.github.io/work-board/ 
- 手機：用 Safari／Chrome 打開後「加入主畫面」，就像一般 App。

## 先試用

設定畫面按 **Try demo**（或網址加 `?demo`），用假資料看看所有功能，不用登入。

## 怎麼開始

1. 打開網站，照畫面上的第一步「開啟模板並建立副本」，在你的 Google 雲端硬碟建立一份自己的試算表。
2. 把副本的網址貼回網站，填上你的名字（顯示在週報上），按 **Start**。
3. 跳出「用 Google 帳號登入」時按 **Sign in with Google**，允許讀寫試算表與日曆。
   - 這個 App 目前在 Google 的「測試」狀態，只有被加進測試名單的帳號能登入。登入畫面會顯示「Google 尚未驗證這個應用程式」，按「繼續」即可。
4. 之後打開時，Google 的登入每小時要更新一次，畫面會提示「重新連線」，按一下就好。
   - 測試狀態下，Google 大約每 7 天會要求重新同意一次。
   - iPhone「加入主畫面」後的登入彈出視窗還沒在真機上測過；不順的話先用 Safari 分頁開。

## 資料與隱私

- 讀寫的只有你貼上的那份試算表，和你的 Google 日曆。
- 登入權杖只存在瀏覽器分頁（sessionStorage），關掉分頁就清除；設定面板的 **Sign out** 會向 Google 撤銷權杖。
- 你的試算表網址與名字存在這台裝置的瀏覽器（localStorage）。

## 許願給 Claude

側欄 **Wish**：寫下想改的地方，會在這個 repo 開一個 Issue，GitHub Actions 讓 Claude 自動修改、測試、審查，通過後上線（流程見 `scripts/bot/`）。只有 `.github/claude-bot.json` 允許名單裡的帳號送的需求會被處理。Issue 是公開的，不要寫工作內容。

## 自己架設

1. Fork 這個 repo，開啟 GitHub Pages（Settings → Pages → Branch: main / root）。
2. 照 [docs/google-setup.md](docs/google-setup.md) 在 Google Cloud 建立 OAuth 用戶端。
3. 把用戶端 ID 填進 `js/config.js`（不是秘密，可以公開）；或留空，讓使用者第一次打開時自己貼。

## 程式結構

| 檔案 | 內容 |
|---|---|
| `index.html` | 頁面骨架 |
| `css/app.css` | 樣式（含主題） |
| `js/app.js` | 看板本體：讀寫試算表、各種檢視、週報、日曆 |
| `js/google.js` | 轉接器：在 claude.ai 以外，用 Google 登入＋Sheets／Calendar REST API 提供 `window.claude.use("mcp")` 同一組介面。在 claude.ai 裡不做事 |
| `js/config.js` | Google OAuth 用戶端 ID |
| `js/demo.js` | 示範模式：記憶體假資料，不登入 |
| `js/wish.js` | 許願：在看板裡開 GitHub Issue |
| `js/version.js` | 版本號 |
| `.github/`、`scripts/bot/` | 自動修改流程（claude-bot） |
| `tests/e2e.py` | Playwright 測試，攔下所有 Google 請求換成假資料，不碰真實帳號 |

同一份 `js/app.js` 也能貼回 claude.ai 當 artifact 使用（那時走 claude.ai 的連接器）。

## 測試

```bash
pip install playwright && playwright install chromium
python3 tests/e2e.py      # 截圖在 tests/out/
```
