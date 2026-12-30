# Handoff — `mono-drop`（極簡落塊）

- **目前版本**：`v001`（首發本機已提交，**待 GH 發布員建倉、啟用 Pages 與上架 `webApps`**）
- **產品定位**：極簡懷舊小遊戲系列 **#05（混合型：原創 8×16 多格落塊消行）** —— 原創 1 至 5 格多格塊組合（含單格補洞塊、U 型與十字塊，完全非侵權）、暫存交換（Hold）、下一個預覽、幽靈落點框、全清 +1200 獎勵、街機／休閒／每日三模式、GEO／LCD 雙主題、18 語系與離線單檔可用。
- **測試矩陣**：[tools/test-profile.json](../tools/test-profile.json)（`status: confirmed`）。

## 驗收與評審紀錄

| 檢查項目 | 結果 | 備註 |
|---|---|---|
| `node --test tools/state-test.mjs` | **PASS (3/3)** | 每日袋序列確定性、Hold 單次交換與重置、消行＋全清獎勵 |
| `node --test tools/verify.mjs` | **PASS (20/20)** | 18 語系、離線單檔、SW 同步、目錄譯名、控件綁定全綠 |
| `test-profile.mjs --require-confirmed` | **PASS** | 9/9 主力環境確認 |
| `stability-lint.mjs . --strict` | **PASS** | `0 error(s), 0 warn(s)` |
| `stability-smoke.mjs .` | **PASS (8/8)** | 全關卡通過 |
| **獨立唯讀評審團 2.1（Round 2）** | **94 / 100 PASS** | 0 P0 / 0 P1；首輪 89 分補齊手機直向暫存預覽 `#mHoldCanvas` 後複驗達 94 |

## 公開目錄 1 行介紹草稿

- **zh-TW**：原創 8×16 盤面搭配 1–5 格多格塊消行遊戲，支援暫存交換、清屏加分、街機／休閒／每日與 GEO／LCD 雙主題。
- **en**：Original 8×16 polyomino line-clearing game (1–5 cell blocks) with Hold, All Clear bonus, Arcade/Zen/Daily modes, and GEO/LCD themes.
