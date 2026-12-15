#!/usr/bin/env python3
"""建置後記錄每週變動，並檢查有沒有異常跳動。
用 Playwright 打開 docs/index.html，讀出每家公司在預設情境下的市值、估值風險、韌性總分、結論穩定度，
和 data/weekly.json 的上一筆比較：
- 超過 data/meta.json 的 guard 門檻 → 結束碼 1、不寫入（流程因此不會提交，線上頁面維持原狀）
- 沒超過 → 加一筆到 data/weekly.json
用法：python scripts/snapshot.py --kind 每週更新            正常（會檢查門檻）
      python scripts/snapshot.py --kind 資料修改 --no-guard  只記錄與提示，不擋
      python scripts/snapshot.py --kind 每週更新 --force     超過門檻也照寫（人工確認過才用）
"""
import sys, json, math, asyncio, datetime, argparse, pathlib
from jsonfmt import load, dump, DATA
DOCS = pathlib.Path(__file__).resolve().parent.parent / "docs"
JS = """()=>{const R=robust();return CO.map(c=>({t:c.t,core:!c.grp,mc:c.mc,vr:+stress(c).vr.toFixed(2),sc:+score(c).toFixed(2),lab:R[c.t].lab}))}"""

async def read_page():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto((DOCS / "index.html").as_uri())
        await pg.wait_for_timeout(1500)
        rows = await pg.evaluate(JS)
        await b.close()
    if errs:
        sys.exit("頁面有 JavaScript 錯誤，無法記錄：" + errs[0])
    return rows

def make_entry(rows, date, kind):
    core = [r for r in rows if r["core"]]
    return {"d": date, "kind": kind, "avg": round(sum(r["vr"] for r in core) / len(core), 2),
            "mcSum": round(sum(r["mc"] for r in core), 2),
            "co": {r["t"]: [r["mc"], r["vr"], r["sc"], r["lab"]] for r in rows}}

def check(prev, cur, guard):
    """回傳超過門檻的項目。門檻以一週為準，間隔較長時依時間的平方根放寬。"""
    days = max(1, (datetime.date.fromisoformat(cur["d"]) - datetime.date.fromisoformat(prev["d"])).days)
    k = max(1.0, math.sqrt(days / 7))
    out = []
    for t, (mc, vr, sc, lab) in cur["co"].items():
        if t not in prev["co"]:
            continue
        pm, pv = prev["co"][t][0], prev["co"][t][1]
        if pm > 0 and abs(mc / pm - 1) * 100 > guard["mcPct"] * k:
            out.append("%s 市值 %.3f → %.3f 兆美元（%+.0f%%，門檻 ±%.0f%%）" % (t, pm, mc, (mc / pm - 1) * 100, guard["mcPct"] * k))
        if abs(vr - pv) > guard["vr"] * k:
            out.append("%s 估值風險 %.1f → %.1f（門檻 ±%.1f）" % (t, pv, vr, guard["vr"] * k))
    if abs(cur["avg"] - prev["avg"]) > guard["avg"] * k:
        out.append("前 20 大平均估值風險 %.2f → %.2f（門檻 ±%.2f）" % (prev["avg"], cur["avg"], guard["avg"] * k))
    return out

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--kind", default="每週更新")
    ap.add_argument("--date", default=datetime.date.today().isoformat())
    ap.add_argument("--no-guard", action="store_true")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    guard = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))["guard"]
    wk = load("weekly")
    W = [e for e in wk["WEEKLY"] if not (e["d"] == a.date and e["kind"] == a.kind)]  # 同一天同類型只留最新一筆
    cur = make_entry(asyncio.run(read_page()), a.date, a.kind)
    if W:
        bad = check(W[-1], cur, guard)
        same = W[-1]["co"] == cur["co"]
        if bad:
            print("超過異常門檻（和 %s 的紀錄比較）：\n- " % W[-1]["d"] + "\n- ".join(bad))
            if not (a.no_guard or a.force):
                sys.exit("已停止，資料沒有寫入。查證後如果數字正確，在 Actions 頁面手動執行並勾選 force。")
            cur["note"] = "超過異常門檻 %d 項，%s" % (len(bad), "人工確認後放行" if a.force else "屬於資料修改，僅提示")
        if same:
            print("和上一筆完全相同，不新增紀錄")
            sys.exit(0)
    W.append(cur)
    wk["WEEKLY"] = W[-60:]
    dump("weekly", wk)
    print("recorded %s %s：平均 %.2f、%d 家" % (cur["d"], cur["kind"], cur["avg"], len(cur["co"])))
