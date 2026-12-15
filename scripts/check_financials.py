#!/usr/bin/env python3
"""每週比對財務數字：用 yfinance 的最近四季資料和 data/ 裡的數字比較，差距超過門檻的寫進 data/pending.json。
這支程式不會改任何財務數字。pending.json 的項目要人工查證原始財報後，自己改 data/companies.json 或 data/cash.json。
用法：python scripts/check_financials.py              連網
      python scripts/check_financials.py --mock f.json  用 {"AAPL": {"r":480,"ocf":150,"cx":9,"l":57,"asOf":"2026-12-27"}}（十億美元）測試
"""
import sys, json, datetime
from jsonfmt import load, DATA

def load_meta():
    return json.loads((DATA / "meta.json").read_text(encoding="utf-8"))

def _d(s):
    y, m, d = [int(x) for x in s.replace("/", "-").split("-")[:3]]
    return datetime.date(y, m, d)
from update_market import YF
TOL = 0.05  # 差距超過 5% 才列入
ITEMS = {"r": ("營收（最近四季）", "ST"), "ocf": ("營業現金流（最近四季）", "CASH"), "cx": ("資本支出（最近四季）", "CASH"),
         "l": ("現金與短期投資", "CASH")}
SKIP = {("NVDA", "l"): "模型用公司公布的現金與有價債券，不含上市股權投資"}

def _row(df, names):
    for n in names:
        if n in df.index:
            return df.loc[n].dropna()
    return None

def fetch():
    import yfinance as yf
    # 財務數字用 meta.json 的固定匯率 fxFin 換算（和資料檔一致），不用即時匯率，否則匯率變動會被誤判成數字不符
    fx, out = dict({"USD": 1.0}, **load_meta().get("fxFin", {})), {}
    for t, y in YF.items():
        if not y:
            continue
        try:
            tk = yf.Ticker(y)
            cur = (tk.info.get("financialCurrency") or "USD").upper()
            if cur not in fx:
                fx[cur] = float(yf.Ticker("USD%s=X" % cur).fast_info["last_price"])
            f = fx[cur] * 1e9
            inc, cf, bs = tk.quarterly_income_stmt, tk.quarterly_cashflow, tk.quarterly_balance_sheet
            rec = {}
            rev, ocf, cx = _row(inc, ["Total Revenue", "Operating Revenue"]), _row(cf, ["Operating Cash Flow"]), _row(cf, ["Capital Expenditure"])
            cash = _row(bs, ["Cash Cash Equivalents And Short Term Investments", "Cash And Cash Equivalents"])
            if rev is not None and len(rev) >= 4: rec["r"] = float(rev.iloc[:4].sum()) / f; rec["asOf"] = str(rev.index[0].date())
            if ocf is not None and len(ocf) >= 4: rec["ocf"] = float(ocf.iloc[:4].sum()) / f
            if cx is not None and len(cx) >= 4: rec["cx"] = -float(cx.iloc[:4].sum()) / f
            if cash is not None and len(cash): rec["l"] = float(cash.iloc[0]) / f
            if rec: out[t] = rec
        except Exception as e:
            print("skip", t, repr(e)[:120])
    return out

def compare(latest):
    comp, cash = load("companies"), load("cash")
    model = {"ST": comp["ST"], "CASH": cash["CASH"]}
    pend = []
    # dismissed.json：人工查證後確認是定義不同、不需要改的項目，格式 [{"key": "CASH.IBM.cx", "why": "..."}]
    done = {x["key"] for x in json.loads((DATA / "dismissed.json").read_text(encoding="utf-8"))}
    for t, rec in latest.items():
        kind = "同期數字不同"
        try:
            gap = (_d(rec["asOf"]) - _d(model["CASH"][t]["as"])).days
            if gap < -20:  # 來源的資料比模型舊，不比對
                continue
            if gap > 20:
                kind = "來源已有新一季"
        except Exception:
            pass
        for k, (label, src) in ITEMS.items():
            if k not in rec or (t, k) in SKIP:
                continue
            m = model[src].get(t, {}).get(k)
            if src + "." + t + "." + k in done or not isinstance(m, (int, float)) or abs(m) < 0.05:
                continue
            diff = rec[k] / m - 1
            if abs(diff) > TOL:
                pend.append({"t": t, "item": label, "key": src + "." + t + "." + k, "model": round(m, 3), "latest": round(rec[k], 3),
                             "diffPct": round(diff * 100, 1), "kind": kind, "latestAsOf": rec.get("asOf", ""), "checked": datetime.date.today().isoformat(),
                             "src": "yfinance（未經人工查證）"})
    return sorted(pend, key=lambda p: -abs(p["diffPct"]))

if __name__ == "__main__":
    latest = json.load(open(sys.argv[2])) if len(sys.argv) > 2 and sys.argv[1] == "--mock" else fetch()
    if not latest:
        sys.exit("沒有取得任何資料，pending.json 不變")
    pend = compare(latest)
    (DATA / "pending.json").write_text("[\n" + ",\n".join(" " + json.dumps(p, ensure_ascii=False) for p in pend) + "\n]\n" if pend else "[]\n", encoding="utf-8")
    for p in pend:
        print("%-6s %-14s 模型 %9.2f 最新 %9.2f (%+.1f%%)" % (p["t"], p["item"], p["model"], p["latest"], p["diffPct"]))
    print("pending", len(pend), "of", len(latest), "companies checked")
