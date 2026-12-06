# 更新紀錄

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
