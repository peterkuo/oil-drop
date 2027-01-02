# oil-drop 接手紀錄

## 施工前查核與適用條件

- **查核日期與規範基準**：`2026-12-30`｜依據 `webapp-kit/NEW-APP-PLAYBOOK.md`、`docs/TASTE.md`、`docs/KNOWLEDGE-TIMER-RHYTHM.md`、`docs/AUDIT.md`、`docs/RULE-DELTA.md`（R227）與 `docs/KNOWLEDGE-LINKS.md`（R223）。
- **核心任務與設備適用矩陣**：[核心任務與設備適用矩陣](../tools/test-profile.json)（`status: confirmed`，`checkedVersion: v002`，`device: general`；主力涵蓋 `390×844` 直向觸控、`844×390` 橫向觸控與 `1280×800` 桌面滑鼠／鍵盤，0 待實機、0 待判定）。
- **核准設計定案（見 [知識庫](KNOWLEDGE.md)）**：
  - `immersive-object`（`v001` 創作者拍板核准）：全螢幕 `100dvh` 單一攝影棚級透明壓克力液滴舞台，主畫面 100% 零按鈕、零倒數文字、零參數滑桿；開屏短暫顯示頂列後自動柔和淡出（輕點空白背景、滑鼠移近頂緣或按 `Tab`／`?`／`Esc` 皆可喚回），低頻控制與 `R053` 分享收納於「？」彈窗。
  - `reversible-continuous-flip`（`v001` 創作者拍板核准）：正反 180° 翻轉採連續重力旋轉與 100% 體積守恆雙相流體模擬，滴落半途隨時翻轉皆自然逆流不重置。
  - `real-backdrop-framing`（`v002` 創作者拍板核准）：於「？」選單支援匯入／拖放／貼上實景背景照片（本機 IndexedDB 儲存、零上傳）、厚壁 PMMA 壓克力磚與 Z 字斜坡及彩色油珠球面真光學折射、直出 sRGB 零接縫透明承影桌面（含動態油滴彩色透射焦散光斑），以及「調整構圖」拖曳縮放對齊桌面與景深柔焦鎖定。
- **不適用項目與依據**：
  - `Siri 捷徑（R035/R038）`：不適用（純視覺物理互動解壓器物，未提供 `.shortcut` 檔案）。
  - `硬法規地區限定（R130/R254）`：不適用（全球通用物理互動作品，首版直接內建完整 18 語系 UI）。

## 預覽編號與硬防線實測紀錄

- **目前預覽版號**：`v002`（由 `node tools/prepare-preview.mjs` 產生，`offline.html` 與 `version.js` 同步一致）。
- **自動化硬防線實測（全綠）**：
  - `node --test tools/verify.mjs`：**20 / 20 通過**（18 語系、首繪語言防閃 `R233`、離線單檔 MIT 授權與 `#moreApps` 精確白名單 `R110`/`R174`、SW 快取隔離含 `./real-backdrop.js`、GoatCounter 隱私隔離、無孤兒控件）。
  - `node tools/state-test.mjs`：**通過**（驗證全過程 3D 液滴體積 100% 守恆、嚴格約束於壓克力內腔不穿牆、連續 20 次正反 180° 翻轉與跨背景大時間跳躍零 `NaN`/`Infinity`、正放與倒放皆完整流盡匯聚底池進入省電靜止態）。
  - `node ../webapp-kit/tools/test-profile.mjs . --require-confirmed`：**通過**（`R219 planned v002 general`）。
  - `node ../webapp-kit/tools/stability-lint.mjs . --strict`：**0 error(s), 0 warn(s)**。
  - `node ../webapp-kit/tools/stability-smoke.mjs .`：**8 / 8 gates 全數通過**。
  - `verify-backdrop-shots.mjs oil-drop`：**通過**（桌機／手機實景背景匯入、厚壁壓克力與油珠折射、透明桌面彩色焦散承影、構圖調整鎖定與熱區全綠）。
- **獨立唯讀評審團 2.1 審查與增量精修紀錄**：
  - **初審分數**：現況體質總分 **`94 / 100`**｜實物擬真度獨立分 **`95 / 100`**｜**零 P0 / 零 P1**｜合規底線 `R105`、`R110`、`R099`、`R053`、`R100`、`R188`、`R192`/`R194` 全數 **PASS**。
  - **增量精修（`OIL-01`～`OIL-03`）**：
    - `OIL-01`：點擊「？」彈窗內 `#flipBtn` 時自動關閉彈窗、隱藏頂列並立即觸發 180° 3D 翻轉，零遮擋直觀欣賞液滴逆流。
    - `OIL-02`：追蹤指標點擊開啟 `#help` 狀態（`helpOpenedByPointer`），關閉彈窗時自動 `blur()` 釋放鼠鍵混用焦點（保留純鍵盤開啟之無障礙焦點還原），確保 `2.6s` 正常恢復沉浸淡出且後續按 `Space` 直接翻轉不誤開說明窗。
    - `OIL-03`：`dialog` 補上 `clip-path: inset(0 round 18px)` 裁切原生捲軸直角白邊；桌面焦散依液滴高度 `proj` 進行柔光棚面積光源擴散與距離衰減並收束於核心投影區，消除直立時底座邊角外露孤立小色斑。
  - **R227 r2 獨立增量複驗定案分數（`v001`）**：`OIL-01`～`OIL-03` 全數核簽 **VERIFIED FIXED** → 最終評審團 2.1 體質總分 **`97 / 100`**｜實物擬真度獨立分 **`97 / 100`**｜**零 P0 / 零 P1 / 零未解 P2/P3**（准予出廠）。
  - **`v002` 實景背景光學折射融合評審團 2.1 審查（R230）**：現況體質總分 **`95 / 100`**（實景光學融合 **`94 / 100`**，**零 P0 / 零 P1**，准予放行），並已順手採納 `P2-1`（校準 `uHasBg == 1` 壓克力內腔折射線性曝光至 `0.82`、`waterLift = 0` 使平坦內腔水晶透光度與背景完全一致）與 `P3-1`（版號署名 `&nbsp;` 防護）。

## 歷史版本

- 首發 `v001`，`history/index.json` 與 `tools/blocked-versions.json` 均為空陣列 `[]`；未來升版時由 `tools/publish.mjs` 自動透過 `tools/history.mjs` 封存已確認之前一正式版並隔離 `localStorage` 前綴。

## 正式站瀏覽統計

- 使用 `taione` 的 GoatCounter，嚴格限定正式站 `/oil-drop/` 及其 `index.html` 頂層可見頁面單次計數，零第三方腳本，不傳網址參數或操作內容；本機預覽與 `offline.html` 完全不觸發連線。

## 共用測試清單與 GitHub 公開目錄（待 GH 發布員單線發布）

- **18 語系公開名稱**：已完整填妥並通過 `tools/directory-names.json` 驗證（繁中：`油水滴`、簡中：`油水滴`、英文：`Liquid Drop Timer` 等 18 語）。
- **公開清單 1 行介紹草稿**：
  - 繁中：`全螢幕擬真壓克力正反轉油水滴——隨時上下翻轉 180°，靜看雙色透光寶石油滴拉絲脫離、沿透明斜坡滾滑融合與溫潤水滴共鳴。`
  - 英文：`Full-screen reversible acrylic liquid drop timer — flip 180° anytime and watch translucent jewel oil droplets stretch, glide down clear ramps, and coalesce.`

## 雙端模擬、離線與待實機驗收摘要

- **模擬與本機無頭 Chrome（R221 合規）已驗項目**：
  - `1280×800` 桌機（首屏、沉浸拉絲滴落態、180° 翻轉半途立體透視態、`?` 彈窗）、`390×844` 手機直向（頁首單行 `48px ≤ 56px`、沉浸滴落態、阿拉伯文 `?lang=ar` 首繪 RTL 彈窗）、`844×390` 手機橫向、以及 `file://` 斷網單檔 `offline.html`（`R224`）翻轉／換色／靜音切換全數零錯誤通過。
- **擬真器物對照（R022）**：對照桌上型雙色透明壓克力油水滴計時擺飾（PMMA 厚壁倒角磚、上下對稱漏斗束口與三階交錯透明斜坡）；主畫面零多餘按鈕，僅於「？」內提供「正反翻轉 180°」「3 款油滴色澤」「水滴共鳴音開關」與「全螢幕切換」。
- **待正式站部署後補驗**：GitHub Pages 線上實機（iOS Safari 主畫面／解除實體靜音鍵音訊體驗、Android Chrome 安裝與 WakeLock 常亮實測）。

## 2027-01-02 本機修繕預覽｜`R344` 沉浸頂列淡出期間 `#help` 首擊修復與 `R343`/`R345` 四象限回歸測試（待發布放行）
- **修繕內容**：移除 `style.css` 中提前關閉點擊之 `#chrome.is-immersive * { pointer-events: none !important; }`（`prayer-wheel`／`gilt-steed` 同步補齊 `visibility: visible/hidden` `0.36s` 延遲切換），於 `prefers-reduced-motion: reduce` 補上 `transition-delay: 0ms !important;`；於 `app.js` 補齊 `#help` `pointerdown` 取消淡出與畫布點按喚醒 `140ms` 幽靈觸控 `click` 保護窗，執行 `prepare-preview.mjs` 推進預覽版號並重建 `offline.html`。
- **驗證與發布邊界**：通過 `verify`、`state-test`、`test-profile`、`stability-lint --strict`、`stability-smoke` 與 `tools/smoke.mjs` 四象限淡出與真實遮擋反例測試；依 `START-HERE.md` 維護案停發規範僅保留本機 `git commit`，未執行 `git push` 或發布。
