/* ===== v4：區塊導覽、收合、每區塊資料輸出（版型沿用投資族譜 Dashboard） ===== */
(function(){
 const g=id=>document.getElementById(id), STAMP='2026-12-04', PFX='AI泡沫生存力';
 const saveAs=(name,data,mime)=>{const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([mime==='text/csv'?'﻿':'',data],{type:mime}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)};
 window.saveAs=saveAs;
 /* 圖示 */
 const IC={week:'<path d="M4 5h16v15H4z"/><path d="M4 9h16M8 3v4M16 3v4M8 14l2.5 2.5L16 12"/>',top:'<path d="M6 3h12v18l-6-4-6 4z"/>',kpi:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',logic:'<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7"/>',weight:'<path d="M4 17a8 8 0 0 1 16 0"/><path d="m12 17 4-6"/>',rank:'<path d="M4 20v-6h5v6M9.5 20V8h5v12M15 20v-9h5v9M3 20h18"/>',pos:'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="11" cy="18" r="2.5"/><path d="m8.4 6.6 7.2 1M7 8.3l3 7.4M16.6 10l-4.2 6"/>',param:'<path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.4 2h11.2A1.5 1.5 0 0 0 19 19L14 9V3"/><path d="M7.5 15h9"/>',stress:'<path d="M3 20h18M5 20V11h4v9M10 20V5h4v15M15 20v-7h4v7"/><path d="m4 7 5-3 5 2 6-4"/>',dual:'<path d="M3 3v18h18"/><path d="m7 15 4-5 3 3 5-7"/>',warn:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',val:'<path d="M4 19h16M6 16l4-6 3 3 5-8"/><circle cx="18" cy="5" r="1.5"/>',net:'<circle cx="5" cy="6" r="2.2"/><circle cx="19" cy="6" r="2.2"/><circle cx="12" cy="18" r="2.2"/><path d="M7 6h10M6.2 7.8l4.6 8.4M17.8 7.8l-4.6 8.4"/>',cash:'<path d="M3 7h18v11H3z"/><circle cx="12" cy="12.5" r="2.5"/><path d="M6 10v5M18 10v5"/>',log:'<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>',sens:'<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',tw:'<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/>',priv:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',scn:'<path d="M6 3h12v18l-6-4-6 4z"/><path d="M9 8h6"/>',eco:'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="11" cy="18" r="2.5"/><path d="m8.3 6.6 7.3 1M7 8.2l3 7.5M16.6 10l-4.2 6"/>',hist:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',group:'<rect x="4" y="4" width="6" height="16" rx="1"/><rect x="14" y="4" width="6" height="16" rx="1"/>',capex:'<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',table:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M3 15h18M9 4v16"/>',tier:'<path d="m12 3 8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',what:'<path d="M12 3 2 20h20z"/><path d="M12 10v5M12 17.5v.4"/>',src:'<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5M8.5 11l2 2 3-3.5"/>'};
 const ico=k=>IC[k]?`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`:'';
 const secs=[...document.querySelectorAll('.sec')];
 const title=s=>[...s.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
 g('toc').innerHTML=secs.map(s=>`<a href="#${s.id}">${ico(s.id.slice(2))}${title(s).split(/[：（]/)[0]}</a>`).join('');
 secs.forEach(s=>s.insertAdjacentHTML('afterbegin',ico(s.id.slice(2))));
 /* 資料輸出：各區塊的表格內容 */
 const R=v=>v==null?'':+(+v).toFixed(2), P=v=>v==null?'':+(v*100).toFixed(1), rk=()=>[...A()].sort((a,b)=>score(b)-score(a)), GP=c=>gname(c), TN=c=>TIERS[c.tier].name, DN=DIMS.map(d=>d.name);
 const XC={
  's-top':{name:'本期結論'},'s-logic':{name:'推論邏輯'},'s-what':{name:'結論會改變的情況'},
  's-kpi':{name:'關鍵指標',get:()=>[{name:'關鍵指標',head:['指標','數值','說明'],rows:[...document.querySelectorAll('#kpis .kpi')].map(k=>[k.querySelector('.lab').textContent,k.querySelector('.num').textContent,k.querySelector('.note').textContent.replace(/\[\d+\]/g,'').trim()])}]},
  's-weight':{name:'評分構面與權重',get:()=>[{name:'評分構面與權重',head:['構面','權重','定義'],rows:DIMS.map((d,i)=>[d.name,W[i],d.d])},{name:'公式分數對照',head:['代碼','公司','組別','非AI現金流人工','非AI現金流公式','資產負債表人工','資產負債表公式','承諾彈性人工','承諾彈性公式','客戶分散度人工','客戶分散度公式','韌性總分人工','韌性總分公式','名次人工','名次公式'],rows:window.fsRows||[]},{name:'成本僵固度校準',head:['公司','期間','營收變動（十億美元）','稅前淨利變動（十億美元）','實際減量利潤率','基期毛利率%','實際÷毛利率','換算成本僵固度%'],rows:window.rigRows||[]}]},
  's-rank':{name:'韌性排名',get:()=>[{name:'韌性排名',head:['排名','代碼','公司','組別','定位','韌性總分',...DN,'生存型態'],rows:rk().map((c,i)=>[i+1,c.t,c.n,GP(c),c.role,R(score(c)),...c.s,TN(c)])}]},
  's-pos':{name:'定位矩陣',get:()=>[{name:'定位矩陣',head:['代碼','公司','組別','非 AI 現金流','財務餘裕（資產負債表與承諾彈性平均）','生存型態'],rows:A().map(c=>[c.t,c.n,GP(c),c.s[0],(c.s[1]+c.s[2])/2,TN(c)])}]},
  's-param':{name:'壓力測試情境參數',get:()=>[{name:'情境參數',head:['參數','數值','單位','說明'],rows:SPD.map(d=>[d.name,SP[d.k],d.u,d.d])}]},
  's-stress':{name:'壓力測試結果',get:()=>[{name:'壓力測試結果',head:['代碼','公司','組別','AI 曝險基準%','曝險下限%','曝險上限%','曝險來源類型','曝險依據','獲利口徑','類型','循環係數','減量利潤率','最近四季營收（US$十億）','最近四季營業利益（US$十億）','期間','含估算','淨現金（US$十億，負值為淨負債）','淨現金口徑','營收變動%','營業利益變動%','現行倍數','壓力後倍數','隱含市值變動%','估值風險分數','估值方法','區間下限情境隱含市值變動%','區間上限情境隱含市值變動%','谷底倍數','只算第一輪的隱含市值變動%','資金壓力折減%','營收跌幅來源'],
    rows:[...A()].sort((a,b)=>stress(b).vr-stress(a).vr).map(c=>{const S=ST[c.t],x=stress(c);return [c.t,c.n,GP(c),P(S.a),P(S.lo),P(S.hi),({d:'公司揭露',r:'有來源的區間',n:'未揭露，以 0 計',e:'估計'})[S.ak,x.ddLo==null?'':P(x.ddLo),x.ddHi==null?'':P(x.ddHi),R(x.mult),P(x.dd1),P(x.hair),S.hc?'歷史循環':'AI 曝險'],S.an,S.ob,S.ty==='C'?'資本支出鏈':'使用量',S.b,S.d,S.r,S.oi,S.per,S.e2?'是':'',S.nc==null?'':S.nc,S.ncn,P(x.dRev),x.dOI==null?'基準為虧損':x.oiS<=0?'轉為虧損':P(x.dOI),R(x.baseM),R(x.strM),P(x.dd),R(x.vr),x.meth==='S'?'營收法':'獲利法']})},{name:'情境參數',head:['參數','數值','單位'],rows:SPD.map(d=>[d.name,SP[d.k],d.u])}]},
  's-dual':{name:'雙分數矩陣',get:()=>[{name:'雙分數矩陣',head:['代碼','公司','組別','韌性總分','估值風險分數','隱含市值變動%','生存型態'],rows:rk().map(c=>{const x=stress(c);return [c.t,c.n,GP(c),R(score(c)),R(x.vr),P(x.dd),TN(c)]})},{name:'合併判讀',head:['代碼','公司','組別','目前估值風險','第10百分位','中位數','第90百分位','範圍','目前分數級距','穩定度','合併判讀','目前情境位置'],rows:window.vrMxRows||[]}]},
  's-group':{name:'群組比較',get:()=>[{name:'群組比較',head:['群組','家數','合計市值（US$兆）','平均韌性總分','平均估值風險','平均營收變動%','平均營業利益變動%','市值加權隱含市值變動%','成員'],rows:(window.groupRows||[]).map(r=>[r.n,r.k,R(r.mc),R(r.res),R(r.vr),P(r.rev),r.oi==null?'':P(r.oi),P(r.dd),r.who])}]},
  's-hist':{name:'歷史回測_2000年',get:()=>[{name:'2000年回測',head:['排名','公司','當年定位','加權分數',...DN,'實際結果','股價自高點約略跌幅%','說明','營收核對'],rows:window.histRows||[]},{name:'評分邏輯檢驗',head:['類別','項目','三級結果排序一致度%','破產與否區分度%'],rows:window.valRows||[]},{name:'2022樣本外檢驗',head:['公司','2021年底本益比','模型預測%','2022年實際市值變動%','誤差（百分點）','備註'],rows:window.y22Rows||[]},{name:'2022獲利段檢驗',head:['公司','期間','營收變動%（實際）','基期毛利率%','稅前淨利變動%：舊算法','稅前淨利變動%：新算法','稅前淨利變動%：實際','2022年底實際倍數','市值變動%：實際獲利×20倍','市值變動%：實際'],rows:window.e22Rows||[]},{name:'估值回測',head:['公司','2000/3 預估本益比','2002/10 預估本益比','只靠倍數收縮的跌幅%','實際股價跌幅%（約）','模型的品質調整倍數','與實際谷底倍數的差'],rows:window.hvRows||[]},{name:'循環校準',head:['代碼','公司','歷次循環營收高點到谷底','中位數%','最嚴重%','減量利潤率','依據'],rows:window.hcRows||[]}]},
  's-warn':{name:'預警指標',get:()=>[{name:'預警指標',head:['來源','指標','目前數值','燈號','判定規則','說明','隨情境重算'],rows:window.warnRows||[]}]},
  's-val':{name:'估值檢視',get:()=>[{name:'反向推算',head:['代碼','公司','組別','企業價值','稅後營業利益','現行倍數','隱含十年年成長率%','十年後獲利倍數'],rows:window.rdRows||[]},{name:'分部加總',head:['代碼','公司','組別','AI曝險%','非AI業務估值','淨現金','下檔支撐占市值%','AI業務價值','AI業務隱含倍數','壓力測試隱含市值變動%'],rows:window.sotpRows||[]}]},
  's-net':{name:'對手方曝險矩陣',get:()=>[{name:'違約傳導結果',head:['代碼','公司','第一輪每年少收','連鎖後每年少收','占最近四季營收%','模型營收跌幅%','換算營業利益減少','持股減損','擔保與融資承諾'],rows:window.netRows||[]},{name:'付款合約',head:['付款方','收款方','合約總額','年金額','口徑'],rows:window.netEdges||[]},{name:'持股',head:['持有方','被投資方','金額'],rows:NEQ.map(e=>[nNm(e[0]),nNm(e[1]),e[2]])},{name:'擔保與融資承諾',head:['承擔方','連動對象','金額','說明'],rows:NGU.map(e=>[nNm(e[0]),nNm(e[1]),e[2],e[3]])}]},
  's-cash':{name:'現金與承諾壓力測試',get:()=>[{name:'現金跑道',head:['代碼','公司','起始流動性（含授信額度）','一年內到期借款','營業現金流','資本支出','回購加股利','壓力下最低現金','現金用完的時點','不做任何調整時','判讀','基準日','備註'],rows:window.cashRows||[]},{name:'表外承諾',head:['代碼','公司','尚未起租的租約','採購與其他承諾','擔保與或有','合計','相當於幾倍流動性','相當於幾年營業現金流','占市值%','已知一年內到期','基準日','說明'],rows:window.comRows||[]},{name:'折舊與減值',head:['代碼','公司','資本支出','折舊攤銷','資本支出÷折舊','折舊÷營業利益%','已鎖定折舊增加','占營業利益%','營業利益','壓力後營業利益','再扣折舊增加','淨資產減值一成','股權報酬÷營業現金流%'],rows:window.depRows||[]},{name:'循環營收',head:['代碼','公司','循環客戶年營收','占最近四季營收%','口徑','模型營收跌幅%','說明'],rows:window.circRows||[]}]},
  's-week':{name:'每週變動紀錄',get:()=>[{name:'最近一次變動',head:['代碼','公司','群組','市值（前，兆美元）','市值（後）','市值變動%','估值風險（前）','估值風險（後）','估值風險變動','韌性總分（前）','韌性總分（後）','穩定度（前）','穩定度（後）'],rows:window.wkRows||[]},{name:'歷次紀錄',head:['日期','類型','前 20 大平均估值風險','前 20 大市值合計（兆美元）','和上一筆相比','穩定度標籤變動家數','備註'],rows:window.wkHist||[]}]},
  's-log':{name:'版本差異紀錄',get:()=>[{name:'版本差異紀錄',head:['版本','類別','這版改了什麼','對結論的影響'],rows:window.logRows||[]}]},
  's-sens':{name:'參數敏感度與穩定度',get:()=>[{name:'參數相關性',head:['倍數的算法','對資本支出鏈營收','下限','上限','對使用端營收','下限','上限','同年：對資本支出鏈','同年：對使用端','每年家數','採用'],rows:window.rhoRows||[]},{name:'相關性年資料',head:['年','資本支出鏈營收年增（對數×100，中位數）','使用端營收年增','三年平均獲利倍數的年變動','市值營收比的年變動'],rows:window.rhoYears||[]},{name:'參數敏感度',head:['排名','參數','範圍','目前值','平均影響（分）','最大影響（分）','最大影響的公司','名次變動3名以上的家數','參數最小時前20大平均','參數最大時前20大平均'],rows:window.sensRows2||[]},{name:'結論穩定度',head:['代碼','公司','組別','目前估值風險','第10百分位','中位數','第90百分位','範圍','穩定度'],rows:window.robRows||[]},{name:'參數分布依據',head:['參數','取樣方式','最輕','中間','最重','預設值','預設值百分位','依據'],rows:window.distRows||[]}]},
  's-tw':{name:'台股供應鏈對照組',get:()=>[{name:'台股供應鏈對照組',head:['代號','公司','營收一年成長%','AI 曝險基準%','族譜中的榜上客戶或夥伴','這些客戶的平均營收變動%','自身營收變動%','淨現金（US$十億，負值為淨負債）','淨負債÷營業利益（倍）','（應收＋存貨）÷現金（倍）','短期借款÷現金%','營運資金資料日期','營業利益率%','現行倍數','隱含市值變動%','估值風險分數'],rows:window.twRows||[]}]},
  's-priv':{name:'未上市關鍵節點',get:()=>[{name:'未上市關鍵節點',head:['節點','本表公司','關係','金額（US$十億）','占該公司最近四季營收（倍）','性質'],rows:window.pvRows||[]}]},
  's-scn':{name:'情境',get:()=>[{name:'內建情境比較',head:['情境','類別','權重','壓力參數（十項）','與預設不同的設定','前20大平均估值風險','市值加權隱含市值變動%','7分以上家數','低於4分家數','估值風險最高三家','最低三家','說明','依據'],rows:window.scnRows||[]},{name:'情境',head:['名稱','權重（六構面）','壓力參數（十項）','顯示對照組'],rows:[['目前',W.join('／'),SPD.map(d=>SP[d.k]).join('／'),(showCtl?'軟體':'')+(showTw?' 台股':'')],...lsGet().map(b=>[b.n,b.s.w.join('／'),b.s.p.join('／'),(b.s.c&1?'軟體':'')+(b.s.c&2?' 台股':'')])]}]},
  's-eco':{name:'族譜互連',get:()=>[{name:'族譜互連',head:['代碼','公司','族譜網址','資料截至','節點數','資金循環數','風險旗標數','族譜中出現的本表公司','出現在哪些公司的族譜裡'],rows:window.ecoRows||[]}]},
  's-capex':{name:'資本支出壓力',get:()=>[{name:'資本支出壓力',head:['代碼','公司','營業現金流（US$十億）','資本支出（US$十億）','期間','不計衝擊需削減%','壓力後需削減%'],rows:CX.map(k=>{const c=CO.find(x=>x.t===k[0]),S=ST[k[0]],x=stress(c),o=k[1]+(x.oiS-S.oi)*k[3];return [c.t,c.n,k[1],k[2],k[4],P(Math.max(0,1-k[1]/k[2])),P(Math.max(0,Math.min(1,1-o/k[2])))]})}]},
  's-table':{name:'完整資料表',get:()=>[{name:'完整資料表',head:['代碼','公司','組別','定位','市值（US$兆）','本益比',...DN,'韌性總分','估值風險分數','估值風險第10百分位','估值風險第90百分位','合併判讀','營收衝擊','生存型態','關鍵事實','推論'],rows:rk().map(c=>[c.t,c.n,GP(c),c.role,c.mc,c.pe,...c.s,R(score(c)),R(stress(c).vr),R(robust()[c.t].p10),R(robust()[c.t].p90),vrRead(c).txt,c.imp,TN(c),c.f.map(x=>x[0]).join('｜'),c.l.join('｜')])}]},
  's-tier':{name:'四種生存型態',get:()=>[{name:'生存型態',head:['型態','說明','公司','家數','合計市值（US$兆）'],rows:[1,2,3,4].map(t=>{const m=CORE.filter(c=>c.tier===t);return [TIERS[t].name,TIERS[t].desc,m.map(c=>c.t).join('、'),m.length,R(m.reduce((a,c)=>a+c.mc,0))]})}]},
  's-src':{name:'資料來源',get:()=>[{name:'資料來源',head:['編號','來源','網址'],rows:SRC.map((s,i)=>[i+1,s[0],s[1]])}]}
 };
 const q=v=>`"${String(v).replace(/"/g,'""')}"`, mdT=s=>`### ${s.name}\n\n| ${s.head.join(' | ')} |\n|${s.head.map(()=>'---').join('|')}|\n`+s.rows.map(r=>'| '+r.map(c=>String(c===''?'—':c).replace(/\|/g,'｜').replace(/\n/g,' ')).join(' | ')+' |').join('\n')+'\n';
 const NOTE='本檔為假設情境下的邏輯推演與公開資料彙整；分數為分析判斷，標「估」者為假設值。非投資建議。';
 function run(id,f){const c=XC[id],nm=`${PFX}_${c.name}_${STAMP}`,body=g(id+'-body');
  if(f==='PNG'){openSec(id);return setTimeout(()=>elToPNG(body.querySelector('.rcard,.kpis,.tiers,.grid')===null?body:body.firstElementChild,nm,'.bx'),60)}
  if(!c.get) return saveAs(nm+'.md',`# ${c.name}（${STAMP}）\n\n${body.innerText.trim()}\n\n> ${NOTE}\n`,'text/markdown');
  const S=c.get();
  if(f==='Excel') return saveAs(nm+'.xlsx',makeXLSX(S));
  if(f==='CSV') return saveAs(nm+'.csv',S.map(s=>[...(S.length>1?[[`【${s.name}】`]]:[]),s.head,...s.rows].map(r=>r.map(q).join(',')).join('\r\n')).join('\r\n\r\n'),'text/csv');
  if(f==='JSON') return saveAs(nm+'.json',JSON.stringify({title:c.name,asOf:STAMP,note:NOTE,tables:Object.fromEntries(S.map(s=>[s.name,s.rows.map(r=>Object.fromEntries(s.head.map((h,i)=>[h,r[i]])))]))},null,1),'application/json');
  if(f==='Markdown') return saveAs(nm+'.md',`# ${c.name}（${STAMP}）\n\n`+S.map(mdT).join('\n')+`\n> ${NOTE}\n`,'text/markdown');}
 /* 區塊收合（狀態記在瀏覽器） */
 const K='aibubble_sec_v1';let st={};try{st=JSON.parse(localStorage.getItem(K)||'{}')}catch(e){}
 const all=g('secAll'),items=[];
 const upd=()=>{all.textContent=items.some(x=>x.body.hasAttribute('hidden'))?'全部展開':'全部收合'};
 secs.forEach(s=>{const body=document.createElement('div');body.className='secbody';body.id=s.id+'-body';const mv=[];let n=s.nextElementSibling;
  while(n&&!n.classList.contains('sec')&&!/^(FOOTER|SCRIPT|STYLE)$/.test(n.tagName)&&n.id!=='tip'&&n.id!=='toTop'){mv.push(n);n=n.nextElementSibling}
  s.after(body);mv.forEach(x=>body.appendChild(x));
  const btn=document.createElement('button');btn.type='button';btn.className='secx';btn.setAttribute('aria-controls',body.id);s.prepend(btn);
  const it={s,body,set(open,keep){if(open)body.removeAttribute('hidden');else body.setAttribute('hidden','until-found');s.classList.toggle('closed',!open);btn.setAttribute('aria-expanded',open);btn.textContent=open?'▾':'▸';btn.title=open?'收合這一區':'展開這一區';if(keep){st[s.id]=open?1:0;try{localStorage.setItem(K,JSON.stringify(st))}catch(e){}}upd()}};
  s.addEventListener('click',e=>{if(e.target.closest('a,.sxp'))return;it.set(body.hasAttribute('hidden'),true)});
  body.addEventListener('beforematch',()=>it.set(true,false));
  items.push(it);it.set(s.id in st?!!st[s.id]:true,false);
  /* 標題列右側的資料輸出 */
  const c=XC[s.id];if(c){const sp=document.createElement('span');sp.className='sxp';
   sp.innerHTML='<span class="hint">資料輸出</span>'+(c.get?['CSV','Excel','JSON','Markdown','PNG']:['Markdown','PNG']).map(f=>`<button type="button" class="btn" data-x="${f}" title="把「${c.name}」輸出為 ${f}">${f}</button>`).join('');
   sp.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('button[data-x]');if(b)run(s.id,b.dataset.x)});s.appendChild(sp)}
 });
 function openSec(id){const it=items.find(x=>x.s.id===id);if(it&&it.body.hasAttribute('hidden'))it.set(true,true)}
 all.onclick=()=>{const o=items.some(x=>x.body.hasAttribute('hidden'));items.forEach(x=>x.set(o,true))};
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#s-"]');if(a)openSec(a.getAttribute('href').slice(1));
  const cr=e.target.closest('a.cref');if(cr){e.preventDefault();e.stopPropagation();openSec('s-src');const t=g(cr.getAttribute('href').slice(1));if(t)requestAnimationFrame(()=>{t.scrollIntoView({block:'center'});const li=t.closest('li');if(li){li.style.outline='2px solid var(--acc)';setTimeout(()=>li.style.outline='',1800)}})}
  const dx=e.target.closest('[data-dx]');if(dx){const c=CO.find(x=>x.t===sel),x=stress(c),S=ST[c.t],nm=`${PFX}_${c.t}_${STAMP}`,f=dx.dataset.dx;
   if(f==='PNG')return elToPNG(g('detail'),nm,'.bx');
   const o={代碼:c.t,公司:c.n,定位:c.role,'市值（US$兆）':c.mc,本益比:c.pe,生存型態:TN(c),韌性總分:R(score(c)),構面分數:Object.fromEntries(DN.map((d,i)=>[d,c.s[i]])),壓力測試:{'AI 曝險%':P(S.a),曝險依據:S.an,'營收變動%':P(x.dRev),'營業利益變動%':x.dOI==null?'基準為虧損':P(x.dOI),現行倍數:R(x.baseM),壓力後倍數:R(x.strM),'隱含市值變動%':P(x.dd),估值風險分數:R(x.vr)},關鍵事實:c.f.map(v=>({內容:v[0],來源:SRC[v[1]-1][0],網址:SRC[v[1]-1][1]})),推論:c.l};
   if(f==='JSON')return saveAs(nm+'.json',JSON.stringify(o,null,1),'application/json');
   return saveAs(nm+'.md',`# ${c.n}（${c.t}）\n\n- 定位：${c.role}\n- 市值：$${c.mc}T｜本益比 ${c.pe}\n- 生存型態：${TN(c)}｜韌性總分 ${R(score(c))}／10｜估值風險 ${R(x.vr)}／10\n\n## 構面分數\n${DN.map((d,i)=>`- ${d}：${c.s[i]}`).join('\n')}\n\n## 關鍵事實\n${c.f.map(v=>`- ${v[0]}（[${SRC[v[1]-1][0]}](${SRC[v[1]-1][1]})）`).join('\n')}\n\n## 推論\n${c.l.map(v=>'- '+v).join('\n')}\n\n## 壓力測試（目前情境）\n- AI 曝險 ${P(S.a)}%（${S.an}）\n- 營收 ${P(x.dRev)}%；隱含市值變動 ${P(x.dd)}%\n\n> ${NOTE}\n`,'text/markdown')}
 },true);
 g('fsChk').onchange=e=>setF(e.target.checked);g('rngChk').onchange=e=>{showRng=e.target.checked;drawScatter()};g('ctlChk').onchange=e=>{showCtl=e.target.checked;drawFilters();render()};g('twChk').onchange=e=>{showTw=e.target.checked;drawFilters();render()};
 /* 全部輸出 */
 const allS=()=>Object.keys(XC).filter(k=>XC[k].get).flatMap(k=>XC[k].get().map(s=>({...s,name:(XC[k].get().length>1?XC[k].name+'_'+s.name:s.name).slice(0,28)}))).filter((s,i,a)=>a.findIndex(x=>x.name===s.name)===i);
 g('xAllX').onclick=()=>saveAs(`${PFX}_全部資料_${STAMP}.xlsx`,makeXLSX(allS()));
 g('xAllJ').onclick=()=>saveAs(`${PFX}_全部資料_${STAMP}.json`,JSON.stringify({asOf:STAMP,note:NOTE,weights:Object.fromEntries(DIMS.map((d,i)=>[d.name,W[i]])),scenario:SP,companies:CO.map(c=>({...c,score:R(score(c)),stress:stress(c),inputs:ST[c.t]})),sources:SRC},null,1),'application/json');
})();

(function(){var e=document.getElementById('mktAsof');if(e&&typeof MKT_ASOF!=='undefined'&&MKT_ASOF)e.textContent='市值自動更新於 '+MKT_ASOF+'｜'})();
