#!/usr/bin/env python3
"""把 data/ 的資料注入 src/ 的版型，產生桌面版 docs/index.html 與手機版 docs/m/index.html。
用法：python build.py
"""
import json, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent
S, D, OUT = ROOT / "src", ROOT / "data", ROOT / "docs"
R = lambda f: (S / f).read_text(encoding="utf-8")
GROUPS = ["companies", "cash", "network", "history", "scenarios", "signals", "sources", "changelog", "weekly"]

def load_data():
    data = {}
    for g in GROUPS:
        part = json.loads((D / (g + ".json")).read_text(encoding="utf-8"))
        dup = set(part) & set(data)
        assert not dup, "重複的資料鍵：%s" % dup
        data.update(part)
    data["meta"] = json.loads((D / "meta.json").read_text(encoding="utf-8"))
    data["pending"] = json.loads((D / "pending.json").read_text(encoding="utf-8"))
    return data

def validate(d):
    err = []
    tk = [c["t"] for c in d["CO"]]
    if len(tk) != len(set(tk)): err.append("CO 有重複代碼")
    for c in d["CO"]:
        if not (isinstance(c.get("mc"), (int, float)) and c["mc"] > 0): err.append("%s 市值不是正數" % c["t"])
        if len(c.get("s", [])) != 6: err.append("%s 的六構面分數不是 6 個" % c["t"])
        if c["t"] not in d["ST"]: err.append("%s 缺 ST 財務資料" % c["t"])
    for t, s in d["ST"].items():
        for k in ("r", "oi", "nc", "a"):
            if not isinstance(s.get(k), (int, float)): err.append("ST.%s.%s 不是數字" % (t, k))
    for t in list(d["CASH"]) + list(d["COMM"]):
        if t not in tk: err.append("CASH/COMM 的 %s 不在公司清單" % t)
    n = len(d["SRC"])
    for m in re.finditer(r"cite\((\d+)\)", R("main.js")):
        if not 1 <= int(m.group(1)) <= n: err.append("cite(%s) 超出來源清單" % m.group(1))
    if err:
        sys.exit("資料檢查失敗：\n- " + "\n- ".join(err))

def head(d):
    m = d["meta"]
    H = R("head.html")
    pend = len(d["pending"])
    for k, v in (("{{VERSION}}", m["version"]), ("{{BUILD_DATE}}", m["buildDate"]), ("{{MKT_DATE}}", m["mktDate"]),
                 ("{{MKT_NOTE}}", "（每週自動更新）" if m.get("mktAuto") else ""),
                 ("{{PENDING}}", ("<b>%d 項財務數字待人工確認</b>｜" % pend) if pend else "")):
        assert k in H, k
        H = H.replace(k, v)
    return H

def data_js(d):
    return "const DATA=" + json.dumps(d, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + ";\n"

def desktop(d):
    return (head(d) + "\n<script>\n" + data_js(d) + R("main.js") + "\n</script>\n<script>\n" + R("parts_xlsx.js")
            + R("extra.js") + "\n</script>\n" + R("parts_tail.html") + "\n</body></html>")

def mobile(d):
    H, J = head(d), R("main.js")
    for w in ("1100", "900", "760", "860", "640"):
        H = H.replace("@media(max-width:%spx)" % w, "@media all")
    H = H.replace("<body>", '<body>\n<style id="m-css">\n' + R("mobile.css") + "</style>", 1)
    H = re.sub(r"<title>.*?</title>", "<title>AI 泡沫破裂生存力（手機版）</title>", H, count=1)
    for a, b in (('matchMedia("(max-width:760px)").matches', "true"),
                 ("const Wd=1100,H=470,L=58,R=30,T=34,Bm=46", "const Wd=400,H=540,L=44,R=12,T=30,Bm=42"),
                 ("const tw=t=>t.length*8.2", "const tw=t=>t.length*7.4"),
                 ('font-size="12.5" font-weight="${on?700:600}"', 'font-size="11.5" font-weight="${on?700:600}"'),
                 ('transform="rotate(-90 14 ${T+ph/2})" x="14"', 'transform="rotate(-90 11 ${T+ph/2})" x="11"')):
        assert J.count(a) == 1, a
        J = J.replace(a, b)
    return (H + "\n<script>\n" + data_js(d) + J + "\n</script>\n<script>\n" + R("parts_xlsx.js") + R("extra.js")
            + "\n</script>\n" + R("parts_tail.html") + '\n<script id="m-js">\n' + R("mobile.js") + "\n</script>\n</body></html>")

if __name__ == "__main__":
    d = load_data()
    validate(d)
    (OUT / "m").mkdir(parents=True, exist_ok=True)
    (OUT / "index.html").write_text(desktop(d), encoding="utf-8")
    (OUT / "m" / "index.html").write_text(mobile(d), encoding="utf-8")
    (OUT / ".nojekyll").write_text("", encoding="utf-8")
    print("built %s：%d 家公司、%d 筆來源、%d 項待確認" % (d["meta"]["version"], len(d["CO"]), len(d["SRC"]), len(d["pending"])))
