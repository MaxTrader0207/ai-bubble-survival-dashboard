#!/usr/bin/env python3
"""每週更新市值：用 yfinance 取市值，寫回 data/companies.json 的 mc（單位：兆美元）與 data/meta.json 的市值基準日。
只更新市值，不動財務數字。
用法：python scripts/update_market.py              連網取價
      python scripts/update_market.py --mock f.json  用 {"AAPL": 5.2, ...}（兆美元）測試，不連網
"""
import sys, json, datetime
from jsonfmt import load, dump
# Dashboard 代碼 → Yahoo 代碼。ANT、SPCX 請確認 Yahoo 代碼後填入；留空就跳過。
YF = {"AAPL": "AAPL", "NVDA": "NVDA", "GOOGL": "GOOGL", "MSFT": "MSFT", "AMZN": "AMZN", "TSM": "TSM", "TSLA": "TSLA",
      "META": "META", "AVGO": "AVGO", "MU": "MU", "AMD": "AMD", "ASML": "ASML", "PLTR": "PLTR", "CSCO": "CSCO",
      "ORCL": "ORCL", "INTC": "INTC", "AMAT": "AMAT", "LRCX": "LRCX", "ANT": "", "SPCX": "",
      "SAP": "SAP", "IBM": "IBM", "PANW": "PANW", "CRWD": "CRWD",
      "2317": "2317.TW", "2382": "2382.TW", "3711": "3711.TW", "2345": "2345.TW", "2308": "2308.TW", "2383": "2383.TW"}

def fetch():
    import yfinance as yf
    fx = {"USD": 1.0}
    out = {}
    for t, y in YF.items():
        if not y:
            continue
        try:
            fi = yf.Ticker(y).fast_info
            cap, cur = float(fi["market_cap"]), (fi["currency"] or "USD").upper()
            if cur not in fx:  # 1 美元可換多少當地貨幣
                fx[cur] = float(yf.Ticker("USD%s=X" % cur).fast_info["last_price"])
            out[t] = cap / fx[cur] / 1e12
        except Exception as e:  # 單一代碼失敗不影響其他公司
            print("skip", t, repr(e)[:120])
    return out, {k: round(v, 4) for k, v in fx.items() if k != "USD"}

def apply(caps, fx=None):
    comp, meta = load("companies"), load("meta")
    changed = []
    for c in comp["CO"]:
        v = caps.get(c["t"])
        if v is None:
            continue
        old = c["mc"]
        if not (0.2 * old <= v <= 5 * old):  # 與現值差五倍以上視為資料錯誤，不寫入
            print("reject", c["t"], old, "->", v)
            continue
        c["mc"] = round(v, 2) if v >= 1 else round(v, 3)
        changed.append((c["t"], old, c["mc"]))
    if len(changed) >= 10:  # 成功家數太少時不更新基準日，避免頁面標示成已更新
        meta["mktDate"] = datetime.date.today().isoformat()
        meta["mktAuto"] = True
        if fx:
            meta["fx"].update(fx)
        dump("companies", comp)
        (load.__globals__["DATA"] / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    else:
        print("只取得 %d 家，未寫入" % len(changed))
    return changed

if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--mock":
        caps, fx = json.load(open(sys.argv[2])), None
    else:
        caps, fx = fetch()
    ch = apply(caps, fx)
    for t, a, b in ch:
        print("%-6s %8.3f -> %8.3f  (%+.1f%%)" % (t, a, b, (b / a - 1) * 100))
    print("updated", len(ch), "of", len(caps))
