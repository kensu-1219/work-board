# 建立 Google OAuth 用戶端（一次性，約 10 分鐘）

需要一個 Google Cloud 專案。可以沿用已有的專案，不用另開。

## 1. 啟用 API
Google Cloud Console → 上方選好專案 → 「API 和服務」→「程式庫」，各搜尋一次並按「啟用」：
- **Google Sheets API**
- **Google Calendar API**

## 2. OAuth 同意畫面（Google Auth Platform）
「API 和服務」→「OAuth 同意畫面」（新版叫 Google Auth Platform）：
1. **品牌**：應用程式名稱填「工作看板」，使用者支援電子郵件選你自己。
2. **目標對象**：使用者類型選「外部」；發布狀態維持「測試」。
3. **測試使用者**：按「新增使用者」，加入你自己的 Gmail（之後要給同事用，再把他們的 Gmail 加進來，上限 100 人）。
4. **資料存取**（範圍）：可以不填，網頁登入時會自己要求；要填的話加
   - `.../auth/spreadsheets`
   - `.../auth/calendar.events`
   - `.../auth/calendar.calendarlist.readonly`

## 3. 建立用戶端
「用戶端」→「建立用戶端」：
- 應用程式類型：**網頁應用程式**
- 名稱：work-board
- **已授權的 JavaScript 來源**：`https://kensu-1219.github.io`（只要網域，不加路徑、結尾不加斜線）
- 已授權的重新導向 URI：留空
- 按「建立」，複製「用戶端 ID」（`…apps.googleusercontent.com` 結尾那串）。

## 4. 填回網站
把用戶端 ID 貼進 `js/config.js` 的 `clientId`（或貼給 Claude 代填）。用戶端 ID 不是秘密，放在公開 repo 沒關係；**用戶端密鑰（client secret）用不到，不要貼到任何地方。**

## 之後要給更多人用（上架前）
- 「測試」狀態下，測試使用者的授權約 7 天後會失效，要重新登入同意一次。
- 日曆屬於 Google 的「敏感」權限：正式發布前要送 Google 驗證。驗證需要網站首頁、隱私權政策，以及驗證過的授權網域（github.io 子網域不行，要用自己的網域）。
- 未驗證的 App 總共最多 100 位新使用者，這個上限是累計的、不能重設，登入時也會先看到警告畫面。
- 試算表可以改成非敏感的 `drive.file`＋檔案選擇器，只存取使用者用 App 打開的那份檔案。
