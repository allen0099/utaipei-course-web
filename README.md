# 北市大選課小幫手（前端）

臺北市立大學的課程查詢與排課工具：查課、排課表、檢查衝堂，還有行事曆、空教室與校園地圖。

**網站：<https://utc.allen0099.tw/>**

> 這是非官方工具，與臺北市立大學沒有隸屬關係。資料僅供參考，請以學校公告為準；正式加退選仍須到學校的選課系統完成。

![課程查詢：左側是查詢結果，右側即時顯示目前的課表](docs/screenshots/search.png)

## 功能

| 頁面 | 路由 | 可以做什麼 |
| --- | --- | --- |
| 首頁 | `/` | 本學期週次、今天的課、接下來的行事曆與校園公告 |
| 課程查詢 | `/search` | 依學年期、學院系所、關鍵字、必選修、校區、時段篩選；可只看不衝堂的課。條件會寫進網址，可以直接分享 |
| 我的課表 | `/my-schedule` | 集中管理已選與收藏的課、標示衝堂、統計學分，匯出 `.ics` 或圖片，產生分享連結 |
| 分享的課表 | `/share` | 開啟別人的課表連結，可合併到自己的課表 |
| 教師／班級／地點課表 | `/schedules/teacher`、`/schedules/class`、`/schedules/location` | 依教師、班級或場地看整學期課表 |
| 尋找空教室 | `/schedules/free-rooms` | 選時段，列出沒有排課的教室，以及能空到第幾節 |
| 校園行事曆 | `/calendar` | 月曆與 PDF 原件，可下載或訂閱 `.ics` |
| 校園地圖 | `/map` | 博愛、天母校區的大樓代碼與平面圖 |
| 校園節次表 | `/timetable` | 兩校區各節次的上下課時間 |

任何頁面都能按 <kbd>Ctrl</kbd>／<kbd>⌘</kbd> + <kbd>K</kbd> 搜尋頁面、教師、地點與課程。介面支援中文與英文、淺色與深色主題，瀏覽過的資料離線時仍可查看。

### 我的課表

衝堂的課會用紅框標示：

![我的課表：週二第 2 到 4 節有兩門課衝堂](docs/screenshots/my-schedule.png)

### 其他頁面

| 尋找空教室 | 校園行事曆 |
| --- | --- |
| ![尋找空教室](docs/screenshots/free-rooms.png) | ![校園行事曆](docs/screenshots/calendar.png) |
| **校園地圖** | **首頁** |
| ![校園地圖](docs/screenshots/map.png) | ![首頁](docs/screenshots/home.png) |

### 手機版

<p>
  <img src="docs/screenshots/mobile-search.png" alt="手機版課程查詢" width="280" />
  <img src="docs/screenshots/mobile-schedule.png" alt="手機版單日課表" width="280" />
</p>

## 資料與隱私

網站沒有後端。課程資料由 [utaipei-course-crawler](https://github.com/allen0099/utaipei-course-crawler) 定期抓取並發布成 JSON，瀏覽器在執行時直接讀取：

```
學校課程系統 → utaipei-course-crawler（GitHub Actions）→ GitHub Pages 上的 JSON → 本網站
```

- 不需要登入，也不會詢問學校帳號密碼。
- 已選課程、收藏與顯示設定只存在瀏覽器的 `localStorage`。
- 分享連結把課表內容放在網址的 `#` 之後，這一段不會送到伺服器。

## 開發

需要 Node.js 26 以上與 [pnpm](https://pnpm.io/)（版本鎖定在 `package.json` 的 `packageManager`）。

```bash
pnpm install
pnpm dev        # http://localhost:5173
```

開發時讀的是線上已發布的資料，不需要在本機跑爬蟲。

| 指令 | 用途 |
| --- | --- |
| `pnpm dev` | 啟動開發伺服器 |
| `pnpm build` | 型別檢查、建置，並產生各路由的靜態 HTML 與 sitemap |
| `pnpm preview` | 在 <http://localhost:4173> 預覽建置結果 |
| `pnpm lint` | ESLint 檢查並自動修正 |
| `pnpm test` | 單元測試（`.ics`、課程異動比對、衝堂） |
| `pnpm generate-static` | 只重新產生靜態 HTML（需先建置過） |
| `pnpm generate-brand` | 重新產生圖示與社群分享圖 |

### 目錄

```
src/
├── pages/        各路由的頁面
├── components/   共用元件，floorplans/ 是校園平面圖
├── hooks/        讀取課程資料、學年期、篩選狀態
├── contexts/     已選課程與收藏
├── utils/        衝堂判斷、.ics 與圖片匯出、分享連結編碼
├── config/       導覽、各頁 SEO 資料、大樓代碼
└── i18n/         中英文切換與名詞對照
scripts/          建置後產生靜態 HTML，以及產生品牌圖片
```

### 修改時要注意

- **資料來源網址寫在兩處**：`src/config/site.ts` 與 `vite.config.ts` 的離線快取規則，要一起改。
- **新增頁面**：除了 `src/App.tsx` 的路由，也要更新 `src/config/page-meta.js`（SEO、sitemap）與 `src/config/site.ts`（導覽）。
- **`pdfjs-dist` 必須與 `react-pdf` 使用的版本完全一致**，否則 PDF 會全部打不開。版本不同時建置會失敗並指出該用哪一版；升級 `react-pdf` 時請一起改。

### 技術

React 19、TypeScript、Vite、React Router、HeroUI v3、Tailwind CSS v4、Motion、react-pdf、vite-plugin-pwa。

## 部署

推送到 `master` 且變更到網站內容時，[`vite-build.yml`](.github/workflows/vite-build.yml) 會建置並部署到 GitHub Pages。PR 由 [`pr-check.yml`](.github/workflows/pr-check.yml) 檢查 ESLint、測試與建置。

## 授權

[MIT License](./LICENSE)
