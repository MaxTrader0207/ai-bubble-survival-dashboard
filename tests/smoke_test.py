#!/usr/bin/env python3
"""建置後的基本檢查：兩個頁面都能開、沒有 JavaScript 錯誤、30 家公司都算得出分數、手機版沒有水平捲動。
用法：pip install playwright && playwright install chromium && python tests/smoke_test.py
"""
import asyncio, pathlib, sys
from playwright.async_api import async_playwright
DOCS = pathlib.Path(__file__).resolve().parent.parent / "docs"

async def main():
    bad = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, path, vp in (("desktop", DOCS / "index.html", (1400, 900)), ("mobile", DOCS / "m" / "index.html", (390, 844))):
            pg = await b.new_page(viewport={"width": vp[0], "height": vp[1]})
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(path.as_uri())
            await pg.wait_for_timeout(1500)
            r = await pg.evaluate("""()=>({n:CO.length,ok:CO.filter(c=>{const s=stress(c);return isFinite(s.vr)&&s.vr>=0&&s.vr<=10}).length,
                rob:Object.keys(robust()).length,w:document.documentElement.scrollWidth,src:SRC.length})""")
            print(name, r, errs)
            if errs: bad.append(name + " 有 JavaScript 錯誤：" + errs[0])
            if r["ok"] != r["n"] or r["n"] < 20: bad.append(name + " 有公司算不出分數")
            if name == "mobile" and r["w"] > vp[0]: bad.append("手機版出現水平捲動")
        await b.close()
    if bad:
        sys.exit("檢查失敗：\n- " + "\n- ".join(bad))
    print("全部通過")

asyncio.run(main())
