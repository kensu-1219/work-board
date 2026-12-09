# 更新紀錄

## 0.3.1 — 2026-12-09
- 任務區塊改用專案的顏色（標題列淡色底、收合的任務列淡色底），和狀態標籤分得開；深色模式也看得出來。
- 任務收合和專案一樣：點任務標題列的空白處、右邊的箭頭，或任務底部的「Collapse ▲」就收起來；點任務名稱仍是改名稱。
- 測試：新增任務收合檢查（點標題列、點收合列展開、底部 Collapse）。

## 0.3.0 — 2026-12-09
- 拿掉側欄的 Wish（許願）和自動修改流程（claude-bot）：需求改在擁有者的私人來源處理。刪除 `js/wish.js`、`.github/workflows/claude-bot.yml`、`.github/claude-bot.json`、`.github/ISSUE_TEMPLATE/claude-request.yml`、`scripts/bot/`。
- Content-Security-Policy 拿掉 api.github.com：看板不再連 GitHub。
- 測試：拿掉許願情境；所有 GitHub API 請求一律擋下。

## 0.2.4 — 2026-12-09
- 聯絡類型的選項換成通用名稱（外包）。
- 程式碼改由私人來源統一產生：`index.html`、`css/app.css`、`js/app.js` 之後不要直接改，改了會在下次產生時被擋下。
- 測試：假日曆行程改放在「明天」，不再寫死日期（原本 12/09 起「日曆行程顯示在看板上」會失敗）。

## 0.2.3 — 2026-12-07
- 週報匯出的 History（較早的週）改成越靠上越新，最近的一週在最上面。

## 0.2.2 — 2026-12-07
- 修正：試算表的「輔助」分頁沒有 U 欄（週報姓名，舊版試算表）時，設定畫面按 Start 會顯示「讀不到這份試算表」。現在先確認讀得到「專案總表」，沒有週報姓名欄就略過。

## 0.2.1 — 2026-12-07
- 設定畫面讀不到試算表時，訊息後面附上 Google 的回覆（例如沒有權限、找不到檔案、連不到網路），方便判斷原因。

## 0.2.0 — 2026-12-07
- 許願（Wish）：側欄新增「Wish」，在看板裡寫需求就會開 GitHub issue，Claude 自動修改、測試、審查後上線；可以看最近需求的狀態、補充說明再試一次。
  - 第一次要連結 GitHub 鑰匙（建議 fine-grained token：只選這個 repo、只給 Issues 讀寫），只存在這個瀏覽器；和同網域的旅遊地圖共用。沒連結也能送，會開 GitHub 預填好的頁面（內容太長時改成複製到剪貼簿）。
  - 提醒需求會公開，不要寫客戶、廠商、機台等工作內容。
- 示範模式：設定畫面的「Try demo」或網址加 `?demo`，用假資料試用，不用登入；你的試算表設定和看板偏好都不受影響，Export weekly 也能試。自動修改流程的截圖也用它。
- 審查後修正：示範提示改成畫面底部的小膠囊（原本會蓋住上方工具列）；Wish 的按鈕改英文、權限說明照實寫、沒鑰匙時不自動輪詢、補充再試先重新打開 issue、不在允許名單時不能送出；Issue 表單提醒不要寫工作內容；自動修改流程保護 CLAUDE.md、資料相關檔改成 js/app.js。
- 裝上自動修改流程（claude-bot-kit 1.0.0）：`.github/claude-bot.json`、Issue 表單、Actions。
- 版本號改放 `js/version.js`。
- 測試：e2e 加示範模式與許願兩組情境（假 GitHub API）；在 Actions 用系統 Chrome 執行。

## 0.1.1 — 2026-12-07
- 填入官方網站的 Google OAuth 用戶端 ID（`js/config.js`），kensu-1219.github.io 上不用再自己貼 ID。

## 0.1.0 — 2026-12-07
- 從工作看板模板版（claude.ai artifact，模板 v24）拆出，成為可以放在 GitHub Pages 的獨立網站。
- 拆檔：`index.html`、`css/app.css`、`js/app.js`。
- 新增 `js/google.js` 轉接器：在 claude.ai 以外用 Google 登入（Google Identity Services）＋Sheets／Calendar REST API，提供和 claude.ai 連接器相同的介面，畫面程式不用改。
  - 登入畫面、每小時權杖到期時的「重新連線」、設定面板的 Sign out。
  - 沒設定用戶端 ID 時，可以在畫面上貼自己的 ID（給自己架設的人）。
  - 日曆參數轉換：全天、重複規則、提醒、有空／忙碌、Meet、寄邀請、增刪來賓；刪除已不存在的行程視為成功。
  - 匯出檔案改用瀏覽器下載。
- PWA：manifest、主畫面圖示。
- 設定畫面的說明改成 Google 登入；拿掉範例中的真實人名與產品名。
- 審查後修正：寫入後舊的讀取結果蓋掉新資料、invalidate 後快取被舊結果回填、編輯時切換全天／有時間（PATCH 殘留舊格式）、全天沒有結束日、登入視窗在點擊之外開啟（iPhone 會擋）、Sign out 沒撤銷權杖、等待登入時畫面重繪清掉錯誤訊息、晚到的 401 清掉新權杖。
- 加上 Content-Security-Policy。
- 測試：`tests/e2e.py`（10 組情境，含中文、錯的網址、權杖過期、600 任務／2000 紀錄、手機 393px）。
