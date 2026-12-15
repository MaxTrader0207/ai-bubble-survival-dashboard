/* ===== 手機專用版：分頁、區塊導覽、精簡卡片 ===== */
(function(){
 const g=i=>document.getElementById(i),mk=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
 const TABS=[["ov","總覽",'<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',["s-top","s-warn","s-kpi","s-tier","s-what"]],
  ["rk","排名",'<path d="M4 20v-6h5v6M9.5 20V8h5v12M15 20v-9h5v9M3 20h18"/>',["s-rank","s-table","s-pos","s-weight"]],
  ["st","壓力",'<path d="M3 3v18h18"/><path d="m7 15 4-5 3 3 5-7"/>',["s-stress","s-cash","s-val","s-dual","s-param","s-sens","s-group","s-capex","s-scn"]],
  ["vf","驗證",'<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',["s-week","s-hist","s-logic","s-log","s-src"]],
  ["ec","生態",'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="11" cy="18" r="2.5"/><path d="m8.4 6.6 7.2 1M7 8.3l3 7.4M16.6 10l-4.2 6"/>',["s-net","s-eco","s-priv","s-tw"]]];
 /* 標題列 */
 const hd=document.querySelector("header"),h1=hd.querySelector("h1");
 h1.innerHTML='<span class="t"><b>AI 泡沫破裂生存力</b><small>美股前 20 大 AI 公司壓力測試・手機版</small></span><button id="mset" type="button" aria-expanded="false">☰ 設定</button>';
 g("mset").onclick=()=>{const o=hd.classList.toggle("open");g("mset").setAttribute("aria-expanded",o)};
 /* 分頁容器 */
 const nav=mk("div"),bar=mk("nav");nav.id="mnav";bar.id="mbar";bar.setAttribute("aria-label","主要分頁");
 const anchor=document.querySelector(".tocw")||g("toc"),host=mk("main");anchor.parentNode.insertBefore(nav,anchor.nextSibling);nav.parentNode.insertBefore(host,nav.nextSibling);
 const used=new Set(),P={};
 TABS.forEach(t=>{const p=mk("section","tabp");p.dataset.tab=t[0];P[t[0]]=p;host.appendChild(p);
  t[3].forEach(id=>{const s=g(id);if(!s)return;const b=s.nextElementSibling;used.add(id);p.appendChild(s);if(b)p.appendChild(b)})});
 [...document.querySelectorAll(".sec")].filter(s=>!used.has(s.id)).forEach(s=>{const b=s.nextElementSibling;P.vf.appendChild(s);if(b)P.vf.appendChild(b);TABS[3][3].push(s.id)});
 const det=g("detail"),db=g("dback");if(det)document.body.appendChild(det);if(db)document.body.appendChild(db);
 document.body.appendChild(bar);
 bar.innerHTML=TABS.map(t=>`<button type="button" data-tab="${t[0]}"><svg viewBox="0 0 24 24" aria-hidden="true">${t[2]}</svg>${t[1]}</button>`).join("");
 const ttl=s=>[...s.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join("").trim().split(/[：（]/)[0];
 const isOpen=s=>!s.classList.contains("closed"),setOpen=(s,o)=>{if(isOpen(s)!==o)s.click()};
 let cur="ov";
 function show(k,keep){cur=k;Object.keys(P).forEach(x=>P[x].classList.toggle("on",x===k));[...bar.children].forEach(b=>{const on=b.dataset.tab===k;b.classList.toggle("on",on);if(on)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
  const ids=TABS.find(t=>t[0]===k)[3];nav.innerHTML=ids.map(id=>`<button type="button" data-s="${id}">${ttl(g(id))}</button>`).join("");
  if(!keep)scrollTo(0,0);spy();try{localStorage.setItem("aibubble_m_tab",k)}catch(e){}}
 bar.onclick=e=>{const b=e.target.closest("button");if(b)show(b.dataset.tab)};
 function go(id){const t=TABS.find(x=>x[3].includes(id));if(!t)return;if(t[0]!==cur)show(t[0],true);const s=g(id);setOpen(s,true);requestAnimationFrame(()=>s.scrollIntoView({block:"start"}))}
 nav.onclick=e=>{const b=e.target.closest("button");if(b)go(b.dataset.s)};
 window.mGo=go;
 let tk=0;function spy(){tk=0;const bs=[...nav.children];let k=0;bs.forEach((b,i)=>{if(g(b.dataset.s).getBoundingClientRect().top<=70)k=i});bs.forEach((b,i)=>b.classList.toggle("on",i===k));const a=bs[k];if(a)nav.scrollTo({left:a.offsetLeft-nav.clientWidth/2+a.offsetWidth/2})}
 addEventListener("scroll",()=>{if(!tk)tk=requestAnimationFrame(spy)},{passive:true});
 /* 頁內連結（來源編號、區塊連結）換到正確分頁 */
 document.addEventListener("click",e=>{const a=e.target.closest('a[href^="#s-"]');if(a){e.preventDefault();go(a.getAttribute("href").slice(1));return}
  if(e.target.closest("a.cref")){if(cur!=="vf")show("vf",true);document.body.classList.remove("dopen")}},true);
 /* 預設只展開每個分頁的第一個區塊 */
 let first=true;try{first=!localStorage.getItem("aibubble_m_init");localStorage.setItem("aibubble_m_init","1")}catch(e){}
 if(first)TABS.forEach(t=>t[3].forEach((id,i)=>{const s=g(id);if(s)setOpen(s,i===0)}));
 /* 靜態的長說明收進「說明與算法」 */
 document.querySelectorAll(".brief .hint:not([id])").forEach(h=>{if(h.textContent.length<110||h.querySelector("input,button,select")||h.closest("details"))return;const d=mk("details","mh","<summary>說明與算法 ▾</summary>");h.parentNode.insertBefore(d,h);d.appendChild(h)});
 /* 精簡卡片 */
 const KEY={stbl:["營收變動","營業利益變動","隱含市值變動","估值風險"],tbl:["韌性總分","估值風險","結論穩定度","生存型態"],grp:["平均韌性總分","平均估值風險","市值加權隱含市值變動","家數"],
  robT:["結論穩定度","目前","300 組參數"],twT:["AI 曝險","自身營收變動","隱含市值變動","現行倍數"],sensT:["範圍","平均影響"],logT:["類別","這版改了什麼","對結論的影響"],wkT:["市值變動","估值風險","估值風險變動","結論穩定度"],wkH:["類型","前 20 大平均估值風險","和上一筆相比","穩定度標籤變動"],vrMx:["換參數後","取決於參數"],rdT:["現行倍數","股價隱含的十年獲利年成長率","十年後獲利須為現在的幾倍"],sotpT:["AI 曝險","非 AI 加淨現金占市值","AI 業務的隱含倍數","壓力測試的隱含市值變動"],netT:["連鎖後：每年少收","占最近四季營收","持股減損","擔保與融資承諾"],cashT:["起始流動性","壓力下最低現金","現金走勢","現金用完的時點"],comT:["合計","相當於幾倍流動性","相當於幾年營業現金流","占市值"],depT:["資本支出 ÷ 折舊","占營業利益","營業利益：目前","已鎖定的折舊增加"],circT:["循環客戶的年營收","占最近四季營收","說明"],scnT:["與預設不同的設定","前 20 大平均估值風險","市值加權隱含市值變動"]};
 const WIDE=/與預設不同|營業利益：目前|300 組參數|這版改了什麼|對結論的影響|換參數後|取決於參數|成員|說明|依據|備註/;
 function cards(){document.querySelectorAll("table").forEach(t=>{const box=t.closest("[id]"),id=t.id||(box&&box.id)||"",keys=KEY[id];
  t.querySelectorAll("tbody tr").forEach(r=>{if(r.dataset.mc||r.children.length<3)return;r.dataset.mc=1;r.classList.add("mc");const tds=[...r.children].slice(1);let n=0,kc=0;
   tds.forEach((d,i)=>{const th=d.dataset.th||"",isK=keys?keys.some(k=>th.indexOf(k)===0):i<4;if(isK){d.classList.add("k");kc++;if(WIDE.test(th))d.classList.add("w")}else{d.classList.add("x");n++}});
   const ks=tds.filter(d=>d.classList.contains("k")&&!d.classList.contains("w"));if(ks.length%2)ks[ks.length-1].classList.add("w");
   if(n){const td=mk("td","mt",`<button type="button" class="mtog" aria-expanded="false">更多欄位（${n}）▾</button>`);r.appendChild(td)}})})}
 document.addEventListener("click",e=>{const b=e.target.closest(".mtog");if(!b)return;e.stopPropagation();const r=b.closest("tr"),o=r.classList.toggle("open");b.setAttribute("aria-expanded",o);b.textContent=o?"收起 ▴":b.textContent.replace("收起 ▴","")||"更多欄位 ▾";if(!o)b.textContent="更多欄位（"+r.querySelectorAll("td.x").length+"）▾"},true);
 const o=afterRender;afterRender=function(){o();cards()};afterRender();
 let st="ov";try{st=localStorage.getItem("aibubble_m_tab")||"ov"}catch(e){}
 show(P[st]?st:"ov",true);
})();
