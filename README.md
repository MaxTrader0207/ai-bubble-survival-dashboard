# AI 泡沫破裂生存力 Dashboard

美股市值前 20 大 AI 公司（另含軟體對照組與台灣供應鏈）在 AI 泡沫破裂情境下的壓力測試。本頁為資訊整理與模型試算，不是投資建議。

- 桌面版：`https://<帳號>.github.io/<repo>/`
- 手機版：`https://<帳號>.github.io/<repo>/m/`

## 架構

```
data/      資料（JSON）。要改數字只改這裡
src/       版型與計算邏輯（HTML、CSS、JavaScript）。不含資料
build.py   把 data/ 注入 src/，產生 docs/index.html 與 docs/m/index.html
scripts/   update_market.py 每週更新市值；check_financials.py 每週比對財務數字；snapshot.py 記錄每週變動並擋下異常跳動
tests/     smoke_test.py 建置後檢查
docs/      GitHub Pages 顯示的成品（自動產生，不要手改）
.github/workflows/update.yml   排程與自動重建
```

## 資料檔

| 檔案 | 內容 | 更新方式 |
|---|---|---|
| `companies.json` | `CO` 公司清單、市值（兆美元）、六構面評分；`ST` 最近四季營收、營業利益、淨現金、AI 曝險 | 市值每週自動；其餘人工 |
| `cash.json` | `CASH` 現金、負債、現金流量；`COMM` 表外承諾；`RCF` 授信額度；`CIRC` 循環營收 | 人工 |
| `network.json` | 對手方付款、持股、擔保 | 人工 |
| `history.json` | 2000 年回測、2022 年樣本、歷史相關性 | 人工 |
| `scenarios.json` | 預設情境與權重組合 | 人工 |
| `signals.json` | 未上市估值、預警指標、公式評分輸入 | 人工 |
| `sources.json` | 來源清單。程式用 `cite(n)` 以順序引用，**只能加在最後，不能插入或刪除** | 人工 |
| `changelog.json` | 版本紀錄 | 人工 |
| `meta.json` | 版本、製作日、市值基準日 | 市值基準日自動 |
| `weekly.json` | 每次更新後的市值、估值風險、韌性總分、穩定度標籤（預設情境），最多留 60 筆 | 自動 |
| `pending.json` | 每週比對出來、待人工確認的財務數字差異 | 自動 |
| `dismissed.json` | 查證後確認不需要改的項目（例如定義不同），格式 `[{"key":"CASH.IBM.cx","why":"…"}]`，之後不再列入待確認 | 人工 |

金額單位：`CO.mc` 是兆美元，其餘都是十億美元。

## 自動流程

- **每週六 06:37（台北時間）**：更新市值 → 比對財務數字 → 建置 → 記錄變動並檢查異常跳動 → 檢查 → 提交。
- **改了 `data/`、`src/` 或 `build.py` 並推到 main**：自動建置、檢查、提交（不更新市值）。
- 也可以在 Actions 頁面按 Run workflow 手動執行。

## 每週變動紀錄與異常跳動防呆

每次建置後，`scripts/snapshot.py` 會用 Playwright 打開頁面，讀出每家公司在預設情境下的分數，和 `data/weekly.json` 的上一筆比較，頁面的「每週變動紀錄」區塊就是顯示這份資料。

超過 `data/meta.json` 裡 `guard` 的門檻時，排程會停下來、不提交，線上頁面維持原狀：

| 門檻 | 預設 | 意思 |
|---|---|---|
| `mcPct` | 35 | 單一公司市值一週變動超過 ±35% |
| `vr` | 2.0 | 單一公司估值風險一週變動超過 ±2.0 分 |
| `avg` | 0.8 | 前 20 大平均估值風險一週變動超過 ±0.8 分 |

間隔超過一週時，門檻依時間的平方根放寬。被擋下時看 Actions 紀錄列出的項目，查證數字正確後，手動執行並勾選 `force`。自己改 `data/` 推上去時只記錄與提示，不會被擋。

## 待人工確認（pending.json）

`check_financials.py` 只比對、不改數字。頁首出現「N 項財務數字待人工確認」時：

1. 打開 `data/pending.json`，看哪家公司哪個項目差距超過 5%。
2. 查原始財報確認（yfinance 的數字沒有經過查證，會計年度不在 12 月的公司尤其要小心）。
3. 改 `data/companies.json` 或 `data/cash.json` 的對應數字，並在 `changelog.json` 最前面加一筆。
4. 查證後發現是定義不同、不需要改的，把該項的 `key` 加進 `data/dismissed.json`。
5. 下次每週執行時，已改正或已排除的項目會自動從清單消失。

比對規則：來源的期末日比模型舊超過 20 天就不比對；歐元與新台幣用 `meta.json` 的固定匯率 `fxFin` 換算。

## 不會自動更新的

- 財務數字、表外承諾、授信額度、對手方合約、六構面人工評分。
- Anthropic 與 SpaceX 的市值：`scripts/update_market.py` 的 `YF` 對照表留空，確認 Yahoo 代碼後填入。

## 本機執行

```
python build.py                                    # 重建
pip install yfinance && python scripts/update_market.py
pip install playwright && playwright install chromium && python tests/smoke_test.py
```

## 發新版

改 `data/meta.json` 的 `version` 與 `buildDate`，在 `data/changelog.json` 的 `LOG` 最前面加一筆，推到 main。
