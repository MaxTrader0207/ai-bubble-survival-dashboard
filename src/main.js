const SRC=DATA.SRC;
const DIMS=[
 {k:"a",name:"非 AI 現金流",w:25,d:"扣掉 AI 相關收入後，本業還能不能賺錢養活公司。"},
 {k:"b",name:"資產負債表",w:25,d:"淨現金、自由現金流，以及是否得靠發債或增資才能運轉。"},
 {k:"c",name:"承諾彈性",w:15,d:"資本支出、租賃、採購合約能不能說砍就砍。越剛性分數越低。"},
 {k:"d",name:"客戶分散度",w:10,d:"營收是否押在少數同樣缺錢的 AI 客戶，或涉入循環融資。"},
 {k:"e",name:"產業地位",w:10,d:"供給端的寡占或不可替代程度；需求回來時是否仍是首選。"},
 {k:"f",name:"需求黏著度",w:15,d:"客戶縮預算時，這筆支出是最後才砍，還是第一個被砍。"}
];
const TIERS={
 1:{cls:"t1",ic:"✓",name:"核心穩固",desc:"本業幾乎不靠 AI 支出；砍掉資本支出後自由現金流回升。"},
 2:{cls:"t2",ic:"▲",name:"必存但重挫",desc:"淨現金或寡占保證存續，但營收、獲利或本益比會大幅下修。"},
 3:{cls:"t3",ic:"◆",name:"條件式生存",desc:"存續取決於能否持續融資、重議合約，或取得政策支持。"},
 4:{cls:"t4",ic:"✕",name:"高度脆弱",desc:"高槓桿、負自由現金流、單一客戶集中三者同時成立。"}
};
// s:[a,b,c,d,e]；f: 事實[文字,來源編號]；l: 推論
const CO=DATA.CO;

// 壓力測試輸入：r 最近四季營收、oi 最近四季營業利益（十億美元）；per 期間；nc 淨現金（負值＝淨負債）；ncn 淨現金口徑；e2 營收或營業利益含估算
// a AI 曝險；ty C=資本支出鏈 U=使用量；b 循環係數；d 減量利潤率；e 曝險是否估計；an 依據；src 來源；fs 財報彙整頁
const FSU=t=>"https://www.stocktitan.net/financials/"+t+"/";
const ST=DATA.ST;
Object.values(ST).forEach(S=>{if(!S.ob)S.ob="GAAP";if(S.lo==null){S.lo=S.a;S.hi=S.a;S.ak=S.e?"e":"d"}if(!S.as)S.as=[S.src]});
const SPD=[{k:"cap",name:"AI 資本支出鏈跌幅",v:50,min:5,max:80,step:5,u:"%",d:"適用晶片、記憶體、代工、設備、網通：客戶砍機房預算的幅度。"},
 {k:"use",name:"AI 使用量營收跌幅",v:25,min:0,max:60,step:5,u:"%",d:"適用模型實驗室、雲端 AI 服務、AI 軟體：客戶減少用量或違約。"},
 {k:"non",name:"非 AI 營收跌幅",v:5,min:0,max:20,step:1,u:"%",d:"泡沫破裂伴隨景氣走弱，對一般業務的衝擊。"},
 {k:"mult",name:"谷底本益比倍數（基準）",v:20,min:8,max:30,step:1,u:"x",d:"市場在低點願意給壓力後獲利的倍數，口徑是企業價值 ÷ 稅後營業利益；越低越悲觀。"},
 {k:"q",name:"谷底倍數的品質調整",v:100,min:0,max:100,step:25,u:"%",d:"0% 為全體同一倍數；100% 依非 AI 現金流、產業地位、需求黏著度三項分數，把倍數調到基準的 0.5–1.2 倍。"},
 {k:"cyc",name:"循環產業的歷史情境",v:0,min:0,max:100,step:50,u:"%",d:"記憶體與設備四家的營收跌幅：0% 用歷次循環的中位數，100% 用最嚴重的一次，並隨資本支出鏈跌幅等比例縮放。"},
 {k:"r2",name:"第二輪效應強度",v:50,min:0,max:100,step:10,u:"%",d:"客戶違約與砍單、需求外溢到非 AI 業務、資金壓力三條管道的強度；0% 等於只算第一輪。"},
 {k:"rig",name:"成本僵固度",v:50,min:0,max:100,step:10,u:"%",d:"營收下滑時費用降不下來的程度：把減量利潤率放大，承諾彈性越低放大越多；0% 等於舊算法。7 個營收下滑的公司年度校準出的中位數約 43%，範圍涵蓋整個滑桿。"},
 {k:"nz",name:"市場看穿谷底獲利的程度",v:50,min:0,max:100,step:10,u:"%",d:"0% 用壓力後獲利估值；100% 用壓力前獲利估值。2022 年獲利減少三成以上、仍有獲利的 6 家裡，4 家的市值接近「完全看穿」、2 家接近「完全不看穿」，呈兩極分布，所以預設取中間的 50%。"},
 {k:"mc",name:"最低倍數收縮",v:25,min:0,max:50,step:5,u:"%",d:"谷底倍數不得高於現行倍數的（100% − 此值）。2022 年連 Apple、Microsoft、Alphabet 的本益比都收縮約 24%，所以預設 25%；10 家半導體與軟體樣本的中位數是 37%，預設值偏保守。0% 等於不設限。"}];
const SP={};SPD.forEach(x=>SP[x.k]=x.v);
const pc=(v,d=1)=>(v>0?"+":v<0?"−":"")+Math.abs(v*100).toFixed(d)+"%", mx=v=>v==null?"—":v>=500?">500x":v.toFixed(1)+"x";
// 品質調整倍數：Q＝（非 AI 現金流＋產業地位＋需求黏著度）÷3；係數＝0.30＋0.085×Q，限制在 0.5–1.2
function qf(s){return Math.max(.5,Math.min(1.2,.30+.085*(s[0]+s[4]+s[5])/3))}
// ===== v32：總體情境、對手方回寫、參數相關性（都不存入情境）=====
let MAC={rate:0,fx:0,net:0},RHO="H",RV={r:9};
const FXC=DATA.FXC;
let _nf=null,_nfk="";function netFloor(){const k=JSON.stringify(NP);if(_nf&&_nfk===k)return _nf;const R=netSim(),m={};Object.keys(R.loss).forEach(t=>{const rv=nRev(t);if(rv)(m[t]=m[t]||{p:0,eq:0}).p=R.loss[t]/rv});Object.keys(R.eq).forEach(t=>{(m[t]=m[t]||{p:0,eq:0}).eq=R.eq[t]});_nfk=k;return _nf=m}
function withMAC(o,f){const b=MAC;MAC={...MAC,...o};try{return f()}finally{MAC=b}}
function qm(c){return SP.mult*(1+(qf(c.s)-1)*SP.q/100)}
function stressA(c,a,o){o=o||{};const S=ST[c.t],g=(o.r2==null?SP.r2:o.r2)/100;let dRev;
  if(S.hc){const k=(o.cyc==null?SP.cyc:o.cyc)/100;dRev=-Math.min(.9,(S.hc.med+(S.hc.worst-S.hc.med)*k)*SP.cap/50)}
  else{const sh=(S.ty==="C"?SP.cap:SP.use)/100,hit=Math.min(1,sh*S.b*(1+.5*g*(10-c.s[3])/10)),non=SP.non/100*(1+2*g*(10-c.s[5])/10);dRev=-(a*hit+(1-a)*non)}
  let nH=0;if(MAC.net){const f=netFloor()[c.t];if(f){if(f.p>-dRev)dRev=-Math.min(.95,f.p);nH=f.eq||0}}
  const R_=MAC.rate/100,adj=m=>R_?1/(1/m+R_):m;
  const dE=(S.hc||S.nr)?S.d:Math.min(1.1,S.d*(1+SP.rig/100*2*(10-c.s[2])/10)),rS=S.r*(1+dRev),oiS=S.oi+S.r*dRev*dE,oiV=oiS+(S.oi-oiS)*SP.nz/100,nop=x=>x*(1-(S.tax||.17)),mc=c.mc*1000,nc=S.nc||0,ev=mc-nc,baseM=S.oi>0?ev/nop(S.oi):null,mcK=S.oi>0?Math.max(0,Math.min(1,1+2*(oiS/S.oi-1))):0,mult=baseM?Math.min(adj(qm(c)),adj(baseM*(1-SP.mc/100*mcK))):adj(qm(c));
  const strM=oiS>0?ev/nop(oiS):null,meth=(S.oi>0&&oiS>0)?"E":"S";
  const evS=meth==="E"?nop(oiV)*mult:rS*.25*mult,hair=.4*g*((10-c.s[2])/10)*((10-c.s[1])/10);let v=(evS+nc-nH)/mc;if(v>0)v*=1-hair;if(MAC.fx&&FXC[c.t])v=v>0?v*(1-MAC.fx/100):v;const dd=Math.max(-1,Math.min(0,v-1));
  return{dRev,rS,oiS,dE,mcK,dOI:S.oi>0?oiS/S.oi-1:null,baseM,strM,dd,meth,ev,evS,nc:S.nc,mult,hair,vr:Math.max(0,Math.min(10,-dd*10))}}
function stress(c){const S=ST[c.t],x=stressA(c,S.a);x.dd1=stressA(c,S.a,{r2:0}).dd;let l,h;
  if(S.hc){l=stressA(c,S.a,{cyc:0});h=stressA(c,S.a,{cyc:100})}else if(S.hi>S.lo){l=stressA(c,S.lo);h=stressA(c,S.hi)}
  if(l){x.ddLo=l.dd;x.ddHi=h.dd;x.vrLo=Math.min(l.vr,h.vr);x.vrHi=Math.max(l.vr,h.vr);x.mix=l.meth!==h.meth}return x}
const CX=DATA.CX;
const $=s=>document.querySelector(s), el=(t,h)=>{const e=document.createElement(t);if(h!=null)e.innerHTML=h;return e};
let W=DIMS.map(d=>d.w), sel="AAPL", sortK="score", sortDir=-1, flt=0, qry="", showCtl=true, showTw=true;
const CORE=CO.filter(c=>!c.grp), A=()=>CO.filter(c=>!c.grp||(c.grp==="tw"?showTw:showCtl)), ctag=c=>c.grp?` <span class="ctl">${c.grp==="tw"?"台股":"對照"}</span>`:"", gname=c=>c.grp==="tw"?"台股供應鏈對照組":c.grp?"軟體對照組":"AI 前 20 大";
const score=c=>{const t=W.reduce((a,b)=>a+b,0)||1;return c.s.reduce((a,v,i)=>a+v*W[i],0)/t};
const chip=t=>`<span class="chip ${TIERS[t].cls}"><s>${TIERS[t].ic}</s>${TIERS[t].name}</span>`;
const fmtMc=v=>v>=1?`$${v.toFixed(2)}T`:`$${Math.round(v*1000)}B`;
const cite=i=>`<sup><a href="#src${i}" class="cref" title="${SRC[i-1][0]}">[${i}]</a></sup>`;

// KPI
const total=CORE.reduce((a,c)=>a+c.mc,0);
[["20 家合計市值",`$${total.toFixed(1)}T`,"2026-12-03 收盤 "+cite(1)],
 ["四大雲端 2026 資本支出","$720–740B","Amazon、Alphabet、Microsoft、Meta 指引合計 "+cite(2)],
 ["Q3 資本支出 ÷ 營業現金流","115%","四家合計；本業現金已不足以支應 "+cite(2)],
 ["NVIDIA 自高點最大市值減損","≈ $2.6T","10/6 至 11/20 連七週下跌 "+cite(3)]
].forEach(k=>$("#kpis").append(el("div",`<div class="card kpi"><div class="lab">${k[0]}</div><div class="num">${k[1]}</div><div class="note">${k[2]}</div></div>`).firstChild));

// dims sliders
DIMS.forEach((d,i)=>{
  const c=el("div");c.className="card dim";
  c.innerHTML=`<h3>${d.name}</h3><p>${d.d}</p><div class="w">權重 <span class="wv" id="wv${i}">${d.w}</span></div><input type="range" min="0" max="50" step="5" value="${d.w}" aria-label="${d.name} 權重">`;
  c.querySelector("input").oninput=e=>{preIdx=-1;drawPre();W[i]=+e.target.value;$("#wv"+i).textContent=W[i];render()};
  $("#dims").append(c);
});
const PRE=DATA.PRE;
let preIdx=0;
function setPre(i){preIdx=i;W=[...PRE[i][1]];document.querySelectorAll(".dim input").forEach((x,j)=>{x.value=W[j];$("#wv"+j).textContent=W[j]});drawPre();render()}
function drawPre(){$("#presets").innerHTML="";PRE.forEach((p,i)=>{const b=el("button",p[0]);if(i===preIdx)b.className="act";b.onclick=()=>setPre(i);b.title=p[2];$("#presets").append(b)})}
drawPre();
SPD.forEach(d=>{const c=el("div");c.className="card dim";
  c.innerHTML=`<h3>${d.name}</h3><p style="min-height:64px">${d.d}</p><div class="w">目前 <span class="wv" id="sp_${d.k}">${d.v}${d.u}</span></div><div class="imp" id="sph_${d.k}" style="min-height:2.6em"></div><input type="range" min="${d.min}" max="${d.max}" step="${d.step}" value="${d.v}" aria-label="${d.name}">`;
  c.querySelector("input").oninput=e=>{SP[d.k]=+e.target.value;$("#sp_"+d.k).textContent=SP[d.k]+d.u;render()};$("#sps").append(c)});
$("#spreset").onclick=()=>{SPD.forEach((d,i)=>{SP[d.k]=d.v;$("#sp_"+d.k).textContent=d.v+d.u;document.querySelectorAll("#sps input")[i].value=d.v});render()};
$("#legend").innerHTML=[1,2,3,4].map(chip).join("　");

// tooltip
const tip=$("#tip");
function bindTip(node,html){node.onmousemove=e=>{tip.innerHTML=html;tip.style.opacity=1;const x=Math.min(e.clientX+14,innerWidth-300);tip.style.left=x+"px";tip.style.top=(e.clientY+14)+"px"};node.onmouseleave=()=>tip.style.opacity=0}

// 未上市關鍵節點（取自投資族譜，2026-12-04 擷取）
const PV=DATA.PV;
function drawPriv(){window.pvRows=[];
  $("#privT").innerHTML=PV.map(p=>`<div class="card" style="margin-bottom:10px"><h3>${p.n} <a href="${ECOB+p.f}_Ecosystem_Capital_Map.html" target="_blank" rel="noopener" style="font-weight:400;font-size:.9em">族譜 ↗</a>${cite(p.src)}</h3><ul class="pvf">${p.facts.map(f=>`<li>${f}</li>`).join("")}</ul><div class="tblwrap"><table style="min-width:0"><thead><tr><th>本表公司</th><th>關係</th><th class="num">金額</th><th class="num">占該公司最近四季營收</th><th>性質</th></tr></thead><tbody>${p.x.map(v=>{const S=ST[v[0]],ra=v[2]&&v[3]&&S?v[2]/S.r:null;window.pvRows.push([p.n,v[0],v[1],v[2]==null?"":v[2],ra==null?"":+ra.toFixed(2),v[3]?"營收來源（合約或客戶）":"股權或投資"]);return `<tr data-t="${v[0]}"><td><a href="#s=&t=${v[0]}" class="xl" data-t="${v[0]}">${v[0]}</a></td><td>${v[1]}</td><td class="num">${v[2]==null?"未揭露":"$"+v[2]+"B"}</td><td class="num">${ra==null?"—":ra>=1?`<b>${ra.toFixed(1)} 倍</b>`:(ra*100).toFixed(0)+"%"}</td><td class="imp">${v[3]?"營收來源":"股權或投資"}</td></tr>`}).join("")}</tbody></table></div><div class="imp" style="margin-top:6px">族譜資料截至 ${p.d}</div></div>`).join("");
  const o=PV[0].x.filter(v=>v[2]&&v[3]).map(v=>[v[0],v[2]/ST[v[0]].r]).sort((a,b)=>b[1]-a[1]);
  $("#privN").innerHTML=`OpenAI 是榜外最大的單一風險來源：它欠本表公司的合約金額合計約 $${PV[0].x.filter(v=>v[2]&&v[3]).reduce((a,v)=>a+v[2],0)}B，自己最近四季營收只有約 $27.6B。相對自身營收曝險最高的是 <b>${o[0][0]}（${o[0][1].toFixed(1)} 倍）</b>，其次是 ${o.slice(1).map(v=>v[0]+"（"+(v[1]*100).toFixed(0)+"%）").join("、")}。合約金額是多年期總額，分母是一年營收，比值只用來比較相對大小；合約落空時損失的是未來營收，不是已入帳的營收，所以沒有併入上面的壓力測試。`}
// 預警指標：族譜 8 項為 2026-12-04 擷取的快照；本表 7 項中標「即時」者隨情境重算
const LT={1:["t1","✓","綠燈"],2:["t2","▲","黃燈"],3:["t4","✕","紅燈"]},lite=(v,y,r)=>v>=r?3:v>=y?2:1;
const WN0=DATA.WN0;
function drawWarn(){
  const S=CORE.map(c=>[c,stress(c)]),mc=CORE.reduce((a,c)=>a+c.mc,0),wdd=S.reduce((a,v)=>a+v[0].mc*v[1].dd,0)/mc;
  const over=CX.filter(k=>k[2]>k[1]),rich=S.filter(v=>v[1].baseM==null||v[1].baseM>2*v[1].mult),hub=Object.values(ECO).filter(e=>e.x.some(v=>v[0]==="NVDA")).length,ne=Object.keys(ECO).length-1;
  const own=[["四大雲端資本支出 ÷ 營業現金流","115%",lite(115,80,100),"達 100% 亮紅燈、80% 亮黃燈","2026 Q3 四家合計；本業現金已不足以支應資本支出",[2],0],
   ["資本支出超過營業現金流的家數",over.length+"／"+CX.length+" 家",lite(over.length/CX.length,.25,.5),"占比達 50% 亮紅燈、25% 亮黃燈",over.map(k=>k[0]).join("、"),[...new Set(over.map(k=>k[5]))],0],
   ["龍頭股連續下跌週數","NVIDIA 連 7 週",lite(7,3,6),"達 6 週亮紅燈、3 週亮黃燈","10/6 至 11/20，市值減損約 $2.6 兆",[3],0],
   ["記憶體毛利率（循環位置）","Micron 87%",lite(87,45,60),"達 60% 亮紅燈、45% 亮黃燈","FY2026 Q4；毛利率越高代表報價越接近循環高檔",[102],0],
   ["前 20 大市值加權隱含跌幅",pc(wdd,0),lite(-wdd,.3,.5),"達 50% 亮紅燈、30% 亮黃燈","目前情境下的壓力測試結果",[],1],
   ["倍數偏高的家數",rich.length+"／"+CORE.length+" 家",lite(rich.length/CORE.length,.2,.4),"現行倍數超過谷底倍數兩倍或沒有獲利者，占比達 40% 亮紅燈、20% 亮黃燈",rich.map(v=>v[0].t).join("、"),[],1],
   ["樞紐集中度","NVIDIA 出現在 "+hub+"／"+ne+" 家的族譜",lite(hub/ne,.3,.5),"單一公司出現在五成以上族譜亮紅燈、三成亮黃燈","它出事時波及面最廣",[],0]];
  const all=[...own.map(w=>[...w,"本表"]),...WN0.map(w=>[...w,[101],0,"族譜"])],cnt=[0,0,0,0];all.forEach(w=>cnt[w[2]]++);
  window.warnRows=all.map(w=>[w[7],w[0],w[1],LT[w[2]][2],w[3],w[4],w[6]?"是":""]);
  $("#warnK").innerHTML=[[3,"紅燈"],[2,"黃燈"],[1,"綠燈"]].map(k=>`<div class="card kpi"><div class="lab"><span class="chip ${LT[k[0]][0]}"><s>${LT[k[0]][1]}</s>${k[1]}</span></div><div class="num">${cnt[k[0]]}</div><div class="note">共 ${all.length} 項</div></div>`).join("");
  $("#warnT").innerHTML=`<table style="min-width:0"><thead><tr><th>來源</th><th>指標</th><th>目前數值</th><th>燈號</th><th>判定規則</th><th>說明</th></tr></thead><tbody>${all.map(w=>`<tr style="cursor:default"><td class="imp">${w[7]}${w[6]?'<span class="est rng">即時</span>':""}</td><td><b>${w[0]}</b></td><td>${w[1]}</td><td><span class="chip ${LT[w[2]][0]}"><s>${LT[w[2]][1]}</s>${LT[w[2]][2]}</span></td><td class="imp">${w[3]}</td><td class="imp">${w[4]}${w[5].map(cite).join("")}</td></tr>`).join("")}</tbody></table>`}
function drawTw(){const T=CO.filter(c=>c.grp==="tw"),core=t=>CO.find(c=>c.t===t&&!c.grp);
  const R=T.map(c=>{const S=ST[c.t],x=stress(c),cu=(ECO[c.t]?ECO[c.t].x:[]).map(v=>v[0]).filter(core),cr=cu.length?cu.reduce((a,t)=>a+stress(core(t)).dRev,0)/cu.length:null,lev=S.nc<0?-S.nc/S.oi:null,wr=(S.wc[0]+S.wc[1])/S.wc[2],sr=S.wc[3]/S.wc[2];return{c,S,x,cu,cr,lev,wr,sr}});
  window.twRows=R.map(r=>[r.c.t,r.c.n,r.S.gr,+(r.S.a*100).toFixed(0),r.cu.join("、"),r.cr==null?"":+(r.cr*100).toFixed(1),+(r.x.dRev*100).toFixed(1),r.S.nc,r.lev==null?"淨現金":+r.lev.toFixed(2),+r.wr.toFixed(2),+(r.sr*100).toFixed(0),r.S.wc[4],+(r.S.oi/r.S.r*100).toFixed(1),+r.x.baseM.toFixed(1),+(r.x.dd*100).toFixed(0),+r.x.vr.toFixed(1)]);
  $("#twT").innerHTML=`<table><thead><tr><th>公司</th><th class="num">營收一年成長</th><th class="num">AI 曝險</th><th>族譜中的榜上客戶或夥伴</th><th class="num">這些客戶的平均營收變動</th><th class="num">自身營收變動</th><th class="num">淨負債 ÷ 營業利益</th><th class="num">（應收＋存貨）÷ 現金</th><th class="num">短期借款 ÷ 現金</th><th class="num">營業利益率</th><th class="num">現行倍數</th><th class="num">隱含市值變動</th></tr></thead><tbody>${R.map(r=>`<tr data-t="${r.c.t}"><td><b>${r.c.t}</b><div class="imp">${r.c.n}</div></td><td class="num">${r.S.gr>=80?"<b>+"+r.S.gr+"%</b>":"+"+r.S.gr+"%"}</td><td class="num">${r.S.hi>r.S.lo?p0(r.S.lo)+"–"+p0(r.S.hi):p0(r.S.a)}</td><td>${r.cu.map(t=>`<a href="#s=&t=${t}" class="xl" data-t="${t}">${t}</a>`).join("、")||'<span class="imp">未記載</span>'}</td><td class="num">${r.cr==null?"—":pc(r.cr)}</td><td class="num">${pc(r.x.dRev)}</td><td class="num">${r.lev==null?"淨現金":r.lev>=2?"<b>"+r.lev.toFixed(1)+" 倍</b>":r.lev.toFixed(1)+" 倍"}</td><td class="num">${r.wr>=3?"<b>"+r.wr.toFixed(1)+" 倍</b>":r.wr.toFixed(1)+" 倍"}<div class="imp">${r.S.wc[4]}</div></td><td class="num">${r.sr>=.7?"<b>"+(r.sr*100).toFixed(0)+"%</b>":(r.sr*100).toFixed(0)+"%"}</td><td class="num">${(r.S.oi/r.S.r*100).toFixed(1)}%</td><td class="num">${mx(r.x.baseM)}</td><td class="num">${pc(r.x.dd,0)}</td></tr>`).join("")}</tbody></table>`;
  const g=[...R].sort((a,b)=>b.S.gr-a.S.gr),lv=R.filter(r=>r.lev!=null).sort((a,b)=>b.lev-a.lev),amp=R.filter(r=>r.cr!=null&&r.x.dRev<r.cr);
  $("#twN").innerHTML=`<b>基期：</b>營收一年成長最快的是 ${g[0].c.n.split(" ")[0]}（+${g[0].S.gr}%）與 ${g[1].c.n.split(" ")[0]}（+${g[1].S.gr}%），成長越快，反轉時回落的空間越大。<b>槓桿：</b>淨負債相對營業利益最高的是 ${lv[0].c.n.split(" ")[0]}（${lv[0].lev.toFixed(1)} 倍），其次是 ${lv[1].c.n.split(" ")[0]}（${lv[1].lev.toFixed(1)} 倍）。<b>營運資金：</b>${[...R].sort((a,b)=>b.wr-a.wr).slice(0,2).map(r=>r.c.n.split(" ")[0]+"（"+r.wr.toFixed(1)+" 倍）").join("、")} 的應收帳款與存貨相對現金最高；${[...R].sort((a,b)=>b.sr-a.sr).slice(0,2).map(r=>r.c.n.split(" ")[0]+"（"+(r.sr*100).toFixed(0)+"%）").join("、")} 的短期借款相對現金最高。客戶延後提貨或付款時，這幾家最先缺現金。<b>傳導：</b>${amp.length} 家的營收變動比它在族譜中的榜上客戶更大（${amp.map(r=>r.c.n.split(" ")[0]).join("、")}），因為客戶還有非 AI 業務，供應商賣給它們的卻多半是 AI 相關產品。`;
  document.querySelectorAll("#twT tbody tr").forEach(tr=>tr.onclick=e=>{if(e.target.closest("a"))return;sel=tr.dataset.t;if(!showTw){showTw=true;$("#twChk").checked=true;drawFilters()}render()})}
// 參數敏感度與結論穩定度
function withSP(o,f){const k=Object.assign({},SP);Object.assign(SP,o);try{return f()}finally{Object.assign(SP,k)}}
const vrOf=c=>stressA(c,ST[c.t].a).vr;
function sensRows(){return SPD.map(d=>{const lo=withSP({[d.k]:d.min},()=>CORE.map(vrOf)),hi=withSP({[d.k]:d.max},()=>CORE.map(vrOf)),ab=hi.map((v,i)=>Math.abs(v-lo[i])),mi=ab.indexOf(Math.max(...ab)),rk=a=>{const o=a.map((v,i)=>[v,i]).sort((p,q)=>q[0]-p[0]),r=[];o.forEach((p,i)=>r[p[1]]=i);return r},r1=rk(lo),r2=rk(hi);
    return{d,avg:ab.reduce((a,b)=>a+b,0)/ab.length,mx:ab[mi],who:CORE[mi].t,sh:r1.filter((v,i)=>Math.abs(v-r2[i])>=3).length,m0:lo.reduce((a,b)=>a+b,0)/lo.length,m1:hi.reduce((a,b)=>a+b,0)/hi.length}}).sort((a,b)=>b.avg-a.avg)}
let _rob=null,_robU=null;
const RSG={cap:1,use:1,non:1,mult:-1,q:0,cyc:1,r2:1,rig:1,nz:-1,mc:1},phi_=z=>{const t=1/(1+.3275911*Math.abs(z)/Math.SQRT2),e=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-z*z/2);return z>=0?.5*(1+e):.5*(1-e)};
// v33：用歷史資料估的相關。C＝資本支出鏈營收、U＝使用端營收、M＝營收倍數；M 對 C、U 取領先一年
const RHOH=DATA.RHOH,
RHOB=DATA.RHOB,
RHOL=DATA.RHOL,
HM3=DATA.HM3,
TRM=DATA.TRM,HG={cap:["C",1],non:["U",1],mult:["M",-1],mc:["M",1]},
hz_=(a,b,c)=>{const{cu,cm,um}=RHOH,l22=Math.sqrt(1-cu*cu),l32=(um-cm*cu)/l22,l33=Math.sqrt(1-cm*cm-l32*l32);return{C:a,U:cu*a+l22*b,M:cm*a+l32*b+l33*c}};
const HY=DATA.HY;
function robRun(useD,rho){rho=rho||0;let s=20261204;const rnd=()=>(s=(s*1103515245+12345)%2147483648)/2147483648,nrm=()=>Math.sqrt(-2*Math.log(Math.max(1e-12,rnd())))*Math.cos(2*Math.PI*rnd()),N=300,acc={},D=useD?dists():{};CO.forEach(c=>acc[c.t]=[]);
  for(let k=0;k<N;k++){const o={},hist=rho==="H",Z=rho&&!hist?nrm():0,Hz=hist?hz_(nrm(),nrm(),nrm()):null;SPD.forEach(d=>{const u0=rnd(),sg=RSG[d.k],hg=hist&&HG[d.k],u=hg?phi_(hg[1]*Hz[hg[0]]):rho&&!hist&&sg?phi_(sg*Math.sqrt(rho)*Z+Math.sqrt(1-rho)*nrm()):u0,x=D[d.k];o[d.k]=x?tri_(x.lo,x.mo,x.hi,u):useD?d.min+u*(d.max-d.min):d.min+Math.floor(u*(Math.round((d.max-d.min)/d.step)+1))*d.step});withSP(o,()=>CO.forEach(c=>acc[c.t].push(vrOf(c))))}
  const R={};CO.forEach(c=>{const a=acc[c.t].sort((x,y)=>x-y),q=p=>a[Math.min(N-1,Math.floor(N*p))],p10=q(.1),p50=q(.5),p90=q(.9);R[c.t]={p10,p50,p90,lab:p10>=7?"穩定偏高":p90<=4?"穩定偏低":p90-p10>=4?"取決於參數":p10>=4.5?"中高":"中等"}});return R}
function robust(){return _rob||(_rob=robRun(true,RHO))}
function drawRho(){if(!$("#rhoT"))return;const f=v=>v.toFixed(2),ci=a=>f(a[0])+" ～ "+f(a[1]);
  window.rhoRows=RHOB.map(b=>[b[0],b[1],b[2][0],b[2][1],b[3],b[4][0],b[4][1],b[5],b[6],b[7],b[8]?"採用":""]);window.rhoYears=HY.map((r,i)=>[r[0],r[1],r[2],HM3[i],r[3]]);
  $("#rhoT").innerHTML=`<table style="min-width:0"><thead><tr><th>倍數的算法</th><th class="num">對資本支出鏈營收</th><th class="num">九成信賴區間</th><th class="num">對使用端營收</th><th class="num">九成信賴區間</th><th class="num">同一年的相關</th><th class="num">每年家數</th><th></th></tr></thead><tbody>${RHOB.map(b=>`<tr style="cursor:default"><td>${b[8]?"<b>"+b[0]+"</b>":b[0]}</td><td class="num"><b>${f(b[1])}</b></td><td class="num">${ci(b[2])}</td><td class="num"><b>${f(b[3])}</b></td><td class="num">${ci(b[4])}</td><td class="num">${f(b[5])}／${f(b[6])}</td><td class="num">${b[7]}</td><td>${b[8]?"<b>採用</b>":""}</td></tr>`).join("")}</tbody></table>`;
  const bad=HY.filter(r=>r[1]<0).map(r=>r[0]),pc=v=>Math.round((1-Math.exp(v/100))*100);
  $("#rhoN").innerHTML=`表中是「倍數的年變動」領先一年、對兩組營收年增率的相關；資本支出鏈營收與使用端營收同一年的相關是 <b>${f(RHOH.cu)}</b>（${ci(RHOH.ci.cu)}）。<br><b>資料核對（v35）：</b>18 家公司的營收、稅前淨利、年底市值共 1,551 個數字，已用瀏覽器直接讀取原頁表格逐格比對，全部相符${cite(173)}${cite(174)}${cite(175)}。v33、v34 用的 1,564 個數字是經由網頁擷取工具取得，其中 224 個與現行頁面不同、21 個在現行頁面上找不到，主因是原頁現在按各公司的會計年度列表，擷取工具回傳的卻是另一種年度切法；這些都已換成現行頁面的數字。<br>算法：資本支出鏈取 10 家（Intel、NVIDIA、AMD、Micron、Applied Materials、Lam Research、台積電、ASML、Cisco、Qualcomm），使用端取 8 家（Microsoft、Oracle、Apple、Amazon、Alphabet、SAP、Adobe、IBM）；每年取各組的中位數，共 ${HY.length} 年（${HY[0][0]}–${HY[HY.length-1][0]}）。會計年度在 1 到 6 月結束的 4 家（NVIDIA、Lam Research、Microsoft、Oracle）歸到前一個曆年，才能和年底市值對齊；不調整的話三個相關是 ${RHOL.map(f).join("、")}，差異在信賴區間內。稅後獲利＝稅前淨利 × 0.83，與模型對營業利益課 17% 的做法一致。<br><b>為什麼用三年平均獲利：</b>模型的倍數是乘在獲利上；用市值營收比會把獲利率下滑也算成倍數收縮（那樣算是 ${f(RHOB[2][1])} 與 ${f(RHOB[2][3])}）。三種算法的結果都落在彼此的信賴區間內，方向一致。當年獲利的算法在虧損年沒有數字，所以採用三年平均。<br>同一年的倍數與營收是負相關，因為股價先反應：資本支出鏈營收衰退的 ${bad.join("、")} 年，倍數大多在前一年就已收縮（三年平均獲利倍數的中位數在 2000、2008、2022 年各跌 ${pc(HM3[2])}%、${pc(HM3[10])}%、${pc(HM3[24])}%）。<br>限制：只有 ${HY.length} 個年度觀察值，倍數對使用端營收的信賴區間下限是 ${f(RHOH.ci.um[0])}${RHOH.ci.um[0]<=0?"，也就是不能排除兩者無關":"，接近零"}；分子是市值而不是模型用的企業價值（沒有歷年淨現金資料）；樣本是活到現在的公司；AI 用量跌幅、循環營收、第二輪、成本僵固度等六個參數沒有可比的歷史，仍當作獨立。`}
const _rr={};function robRho(r){const k=r+"|"+JSON.stringify(MAC)+(useF?"f":"");return _rr[k]||(_rr[k]=robRun(true,r))}
function robustU(){return _robU||(_robU=robRun(false))}
function drawDist(){const D=dists(),U=robustU(),Q=robust(),f1=v=>Math.abs(v)>=10?v.toFixed(0):v.toFixed(1);
  SPD.forEach(d=>{const h=$("#sph_"+d.k),x=D[d.k];if(h)h.innerHTML=x?`歷史：最輕 ${f1(x.lo)}／中間 ${f1(x.mo)}／最重 ${f1(x.hi)}${d.u}；目前值在第 ${Math.round(triC_(x.lo,x.mo,x.hi,SP[d.k])*100)} 百分位`:"沒有可比的歷史數字"});
  const rows=SPD.map(d=>{const x=D[d.k],pct=x?triC_(x.lo,x.mo,x.hi,d.v):(d.v-d.min)/(d.max-d.min);return{d,x,pct}});
  window.distRows=rows.map(r=>[r.d.name,r.x?"三角分布":"均勻",r.x?+r.x.lo.toFixed(1):r.d.min,r.x?+r.x.mo.toFixed(1):"",r.x?+r.x.hi.toFixed(1):r.d.max,r.d.v,Math.round(r.pct*100),r.x?r.x.b:NOB[r.d.k]]);
  $("#distT").innerHTML=`<table style="min-width:0"><thead><tr><th>參數</th><th>取樣方式</th><th class="num">最輕／中間／最重</th><th class="num">預設值</th><th>預設值落在分布的位置</th><th>依據</th></tr></thead><tbody>${rows.map(r=>`<tr style="cursor:default"><td><b>${r.d.name.replace(/（.*）/,"")}</b></td><td>${r.x?"三角分布":'<span class="imp">均勻（沒有歷史依據）</span>'}</td><td class="num">${r.x?f1(r.x.lo)+"／"+f1(r.x.mo)+"／"+f1(r.x.hi):r.d.min+"–"+r.d.max}${r.d.u}</td><td class="num">${r.d.v}${r.d.u}</td><td><span class="cell" style="min-width:110px"><b>第 ${Math.round(r.pct*100)} 百分位</b><i style="--v:${r.pct*100}%"></i></span></td><td class="imp">${r.x?r.x.b+r.x.s.map(cite).join(""):NOB[r.d.k]}</td></tr>`).join("")}</tbody></table>`;
  const cn=(R,k)=>CORE.filter(c=>R[c.t].lab===k).length,w=R=>CORE.reduce((a,c)=>a+R[c.t].p90-R[c.t].p10,0)/CORE.length,ext=rows.filter(r=>r.x&&(r.pct>=.9||r.pct<=.1));
  $("#distN").innerHTML=`10 個參數裡有 <b>${rows.filter(r=>r.x).length} 個</b>找得到歷史數字，改用三角分布取樣；其餘 ${rows.filter(r=>!r.x).length} 個沒有可比的歷史，維持均勻取樣。前 20 大的九成範圍平均寬度由 ${w(U).toFixed(1)} 分變為 <b>${w(Q).toFixed(1)} 分</b>；「取決於參數」由 ${cn(U,"取決於參數")} 家變為 <b>${cn(Q,"取決於參數")} 家</b>，「穩定偏高」由 ${cn(U,"穩定偏高")} 家變為 ${cn(Q,"穩定偏高")} 家，「穩定偏低」由 ${cn(U,"穩定偏低")} 家變為 ${cn(Q,"穩定偏低")} 家。<br><b>參數相關性：</b>嚴重的情境裡參數會一起變壞。下表用 18 家公司 1998–2025 年的年資料估計三組參數之間的相關，並套用在有對應歷史數列的四個參數上（資本支出鏈跌幅、非 AI 營收跌幅、谷底倍數、最低倍數收縮）；其餘六個參數沒有歷史數列，維持互相獨立。各種設定下，前 20 大的平均範圍寬度與「取決於參數」的家數是：${[[0,"互相獨立"],["H","歷史估計"],[.3,"單一因子 0.3"],[.6,"單一因子 0.6"]].map(r=>{const R=robRho(r[0]);return r[1]+"："+w(R).toFixed(1)+" 分、"+cn(R,"取決於參數")+" 家"}).join("；")}。目前使用的是「${RHO==="H"?"歷史估計":RHO===0?"互相獨立":"單一因子 "+RHO}」。${ext.length?"<b>預設情境本身偏離歷史中間值的參數：</b>"+ext.map(r=>r.d.name.replace(/（.*）/,"")+"（預設 "+r.d.v+r.d.u+"，位於第 "+Math.round(r.pct*100)+" 百分位）").join("、")+"。預設情境是刻意設定的嚴重情境，不是歷史上最常見的情況；各公司目前分數如果落在九成範圍之外，原因在這裡。":""}`}
// ===== 公式分數：前三個構面可以直接由財務數字算出，後三個沒有現成指標 =====
// 營業現金流與資本支出（同一幣別，百萬）：[營業現金流, 資本支出, 期間]
const CF=DATA.CF;
CX.forEach(k=>{if(!CF[k[0]])CF[k[0]]=[k[1],k[2],k[4].split("，")[0]]});
CO.forEach(c=>c.s0=c.s.slice());
const cl10=v=>Math.max(0,Math.min(10,Math.round(v)));
function fsOf(c){const S=ST[c.t],f=[null,null,null,null],cf=CF[c.t];
  {const inb=NPAY.filter(e=>e[1]===c.t).reduce((a,e)=>a+e[3],0)/S.r,ci=CIRC[c.t]&&CIRC[c.t][1]!=null?CIRC[c.t][1]/100:null,cc=Math.max(inb||0,ci||0);if(inb>0||ci!=null)f[3]=cl10(10-15*cc)}
  f[0]=cl10((S.oi>0?10:5)*(1-S.a));
  if(S.nc!=null){if(S.oi>0){const L=-S.nc/S.oi;f[1]=cl10(L<=0?8+2*Math.min(1,-L):8-1.5*L)}else f[1]=S.nc>0?cl10(Math.min(8,3-S.nc/S.oi)):0}
  if(cf)f[2]=cf[0]>0?cl10(10-8*cf[1]/cf[0]):0;
  return f}
let useF=false;
function setF(on){useF=on;CO.forEach(c=>{const f=fsOf(c);c.s=c.s0.map((v,i)=>on&&i<4&&f[i]!=null?f[i]:v)});_rob=_robU=null;render()}
function drawFs(){const sc=s=>{const t=W.reduce((a,b)=>a+b,0)||1;return s.reduce((a,v,i)=>a+v*W[i],0)/t},L=A().map(c=>{const f=fsOf(c),m=c.s0.map((v,i)=>i<4&&f[i]!=null?f[i]:v);return{c,f,a:sc(c.s0),b:sc(m)}});
  const K=L.filter(x=>!x.c.grp),rk=k=>{const o=[...K].sort((p,q)=>q[k]-p[k]);return x=>o.indexOf(x)+1};const ra=rk("a"),rb=rk("b");
  const nm=["非 AI 現金流","資產負債表","承諾彈性","客戶分散度"],cellF=(x,i)=>{const m=x.c.s0[i],f=x.f[i];if(f==null)return `<td class="num">${m}</td><td class="num imp">無資料</td>`;const d=f-m;return `<td class="num">${m}</td><td class="num">${Math.abs(d)>=3?"<b>"+f+"</b>":f}<span class="imp">${d?"（"+(d>0?"+":"−")+Math.abs(d)+"）":""}</span></td>`};
  window.fsRows=L.map(x=>[x.c.t,x.c.n,gname(x.c),...[0,1,2,3].flatMap(i=>[x.c.s0[i],x.f[i]==null?"":x.f[i]]),+x.a.toFixed(2),+x.b.toFixed(2),x.c.grp?"":ra(x),x.c.grp?"":rb(x)]);
  $("#fsT").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th>${nm.map(n=>`<th class="num">${n}：人工</th><th class="num">${n}：公式</th>`).join("")}<th class="num">韌性總分：人工</th><th class="num">韌性總分：公式</th><th class="num">名次</th></tr></thead><tbody>${[...L].sort((p,q)=>Math.abs(q.b-q.a)-Math.abs(p.b-p.a)).map(x=>`<tr data-t="${x.c.t}"><td><b>${x.c.t}</b>${ctag(x.c)}<div class="imp">${x.c.n}</div></td>${[0,1,2,3].map(i=>cellF(x,i)).join("")}<td class="num">${x.a.toFixed(2)}</td><td class="num"><b>${x.b.toFixed(2)}</b></td><td class="num">${x.c.grp?"—":ra(x)===rb(x)?ra(x):ra(x)+" → <b>"+rb(x)+"</b>"}</td></tr>`).join("")}</tbody></table>`;
  const mad=i=>{const v=K.filter(x=>x.f[i]!=null);return v.reduce((a,x)=>a+Math.abs(x.f[i]-x.c.s0[i]),0)/v.length},big=K.flatMap(x=>[0,1,2,3].filter(i=>x.f[i]!=null&&Math.abs(x.f[i]-x.c.s0[i])>=3).map(i=>x.c.t+" "+nm[i]+"（"+x.c.s0[i]+"→"+x.f[i]+"）")),rho=spear(K.map(x=>x.a),K.map(x=>x.b)),mv=K.filter(x=>Math.abs(ra(x)-rb(x))>=3).map(x=>x.c.t+"（"+ra(x)+"→"+rb(x)+"）"),t5a=[...K].sort((p,q)=>q.a-p.a).slice(0,5).map(x=>x.c.t),t5b=[...K].sort((p,q)=>q.b-p.b).slice(0,5).map(x=>x.c.t),b5a=[...K].sort((p,q)=>p.a-q.a).slice(0,5).map(x=>x.c.t),b5b=[...K].sort((p,q)=>p.b-q.b).slice(0,5).map(x=>x.c.t);
  $("#fsN").innerHTML=`<b>公式：</b>非 AI 現金流 ＝ 10 ×（1 − AI 曝險），營業虧損的公司減半。資產負債表：有獲利時看淨負債 ÷ 營業利益，淨現金 8 分起（淨現金達一年營業利益為 10 分），每多一倍淨負債扣 1.5 分；虧損的公司看淨現金可支應幾年虧損（3 分起，上限 8 分）。承諾彈性 ＝ 10 − 8 × 資本支出 ÷ 營業現金流，營業現金流為負給 0 分。客戶分散度（v32 新增）＝ 10 − 15 × 集中度，集中度取「循環營收占比」與「對手方矩陣中收到的合約年金額 ÷ 營收」兩者較大的；只有在這兩張表裡出現的公司才有公式分數，其他公司沒有可用的集中度數字，仍用人工分數。<br><b>結果（前 20 大）：</b>公式與人工分數的平均差距：${nm.map((n,i)=>n+" "+mad(i).toFixed(1)+" 分").join("、")}。韌性總分的等級相關係數為 <b>${rho.toFixed(2)}</b>；前五名 ${t5a.filter(t=>t5b.includes(t)).length}／5 相同、後五名 ${b5a.filter(t=>b5b.includes(t)).length}／5 相同；名次變動 3 名以上的有 ${mv.length?mv.join("、"):"無"}。單一構面差 3 分以上的有 ${big.length} 項：${big.join("、")||"無"}。<br><b>差距的來源：</b>人工分數納入了公式看不到的東西，例如採購承諾與長期租約（公式只看資本支出）、自由現金流的穩定度（公式只看淨現金對營業利益）、營收集中在少數 AI 客戶。公式也有明顯的弱點：Intel 的營業利益很小，淨現金相對就顯得很多，資產負債表被算成 10 分。公式分數的好處是可重算、沒有我的判斷；壞處是指標太少。<br><b>沒有做到的部分：</b>客戶分散度只有 ${K.filter(x=>x.f[3]!=null).length} 家有公式分數，而且用的是合約集中度，不是年報的最大客戶占比。產業地位與需求黏著度仍然沒有公式：我試過用營業利益率代理產業地位，但 Amazon 這類低利潤率的龍頭會被算成低分，誤差比人工判斷還大，所以沒有採用。這兩個構面需要市占率與經常性營收占比，要逐家讀年報。Anthropic 沒有公開的現金流量表，承諾彈性維持人工分數。`;
  document.querySelectorAll("#fsT tbody tr").forEach(tr=>tr.onclick=()=>{sel=tr.dataset.t;render()})}

// 估值風險分數與結論穩定度合併判讀
let showRng=true;
function vrRead(c){const q=robust()[c.t],v=stress(c).vr,w=q.p90-q.p10,dep=w>=4,band=v>=7?"高":v>=4?"中":"低";
  const txt=q.lab==="穩定偏高"?"確定偏高":q.lab==="穩定偏低"?"確定偏低":dep?(band==="高"?"目前偏高，但不確定":band==="低"?"目前偏低，但不確定":"不確定"):(band==="高"?"偏高，大致確定":band==="低"?"偏低，大致確定":"中段，大致確定");
  const pos=v>q.p90+.05?"up":v<q.p10-.05?"dn":"in";
  return{q,v,w,dep,band,txt,pos}}
const rbBar=(r,sm)=>`<span class="rb${sm?" sm":""}" title="300 組參數下第 10–90 百分位 ${r.q.p10.toFixed(1)}–${r.q.p90.toFixed(1)}，中位數 ${r.q.p50.toFixed(1)}；圓點為目前情境 ${r.v.toFixed(1)}"><u style="left:${r.q.p10*10}%;width:${Math.max(1,r.w*10)}%"></u><em style="left:${r.q.p50*10}%"></em><s style="left:${r.v*10}%"></s></span>`;
function vrCell(c,full){const r=vrRead(c);return `<span class="vrc"><b>${r.v.toFixed(1)}</b>${rbBar(r,1)}<span class="imp">${r.q.p10.toFixed(1)}–${r.q.p90.toFixed(1)}</span>${full?`<span class="imp">${r.dep?"<b>"+r.txt+"</b>":r.txt}</span>`:""}</span>`}
function stabCell(c){const r=vrRead(c);return `${r.dep?"<b>"+r.txt+"</b>":r.txt}<div class="imp">範圍 ${r.w.toFixed(1)} 分${r.pos==="up"?"・目前在範圍之上":r.pos==="dn"?"・目前在範圍之下":""}</div>`}
function vrBlock(c){const r=vrRead(c);
  return `<div class="lbl" style="margin-top:14px">估值風險與結論穩定度</div><div class="vrb"><div class="vrh"><b>${r.v.toFixed(1)}</b><span>／10</span><span class="est rng">${r.txt}</span></div>${rbBar(r)}<div class="vrl"><span>0</span><span>第 10 百分位 ${r.q.p10.toFixed(1)}・中位數 ${r.q.p50.toFixed(1)}・第 90 百分位 ${r.q.p90.toFixed(1)}</span><span>10</span></div>
  <p class="fine" style="margin-top:6px">色帶是 10 個參數依歷史分布取樣 300 次後，九成結果落在的範圍；直線是中位數，圓點是目前情境。${r.pos==="up"?"目前情境落在這個範圍之上：目前的參數對這家公司偏嚴。":r.pos==="dn"?"目前情境落在這個範圍之下：目前的參數對這家公司偏寬。":""}${r.dep?"範圍超過 4 分，單看目前分數不夠，請以範圍為準。":"範圍小於 4 分，換參數後結論大致不變。"}</p></div>`}
function drawVrMx(){const L=A().map(c=>({c,r:vrRead(c)})),B=[["高","7 分以上"],["中","4–7 分"],["低","低於 4 分"]];
  const cell=(b,d)=>{const m=L.filter(x=>x.r.band===b&&x.r.dep===d).sort((p,q)=>q.r.v-p.r.v);return m.length?m.map(x=>`<span class="tk${x.c.t===sel?" on":""}" data-t="${x.c.t}" title="${x.c.n}｜目前 ${x.r.v.toFixed(1)}，範圍 ${x.r.q.p10.toFixed(1)}–${x.r.q.p90.toFixed(1)}">${x.c.t}${x.c.grp?ctag(x.c):""}<small>${x.r.v.toFixed(1)}</small></span>`).join(""):'<span class="imp">無</span>'};
  window.vrMxRows=L.map(x=>[x.c.t,x.c.n,gname(x.c),+x.r.v.toFixed(1),+x.r.q.p10.toFixed(1),+x.r.q.p50.toFixed(1),+x.r.q.p90.toFixed(1),+x.r.w.toFixed(1),x.r.band,x.r.dep?"取決於參數":"大致確定",x.r.txt,x.r.pos==="up"?"範圍之上":x.r.pos==="dn"?"範圍之下":"範圍之內"]);
  $("#vrMx").innerHTML=`<table style="min-width:0"><thead><tr><th>目前的估值風險分數</th><th>換參數後結論大致不變（範圍小於 4 分）</th><th>取決於參數（範圍 4 分以上）</th></tr></thead><tbody>${B.map(b=>`<tr style="cursor:default"><td><b>${b[0]}</b><div class="imp">${b[1]}</div></td><td><div class="tks">${cell(b[0],false)}</div></td><td><div class="tks">${cell(b[0],true)}</div></td></tr>`).join("")}</tbody></table>`;
  const K=L.filter(x=>!x.c.grp),hi=K.filter(x=>x.r.band==="高"),hs=hi.filter(x=>!x.r.dep),lo=K.filter(x=>x.r.band==="低"),ls=lo.filter(x=>!x.r.dep),out=K.filter(x=>x.r.pos!=="in");
  $("#vrMxN").innerHTML=`前 20 大之中，目前分數在 7 分以上的有 ${hi.length} 家，其中換參數後仍大致不變的有 <b>${hs.length} 家</b>${hs.length?"（"+hs.map(x=>x.c.t).join("、")+"）":""}；目前分數低於 4 分的有 ${lo.length} 家，其中大致不變的有 <b>${ls.length} 家</b>${ls.length?"（"+ls.map(x=>x.c.t).join("、")+"）":""}。${hi.length&&lo.length&&hs.length/hi.length>ls.length/lo.length?"也就是說，「估值風險偏高」的結論比「估值風險偏低」的結論可靠。":hi.length&&lo.length&&hs.length/hi.length<ls.length/lo.length?"也就是說，「估值風險偏低」的結論比「估值風險偏高」的結論可靠。":""}右欄的公司，分數會隨參數大幅移動，排名先後不宜當成結論。${out.length?"目前情境落在九成範圍之外的有 "+out.map(x=>x.c.t+"（"+(x.r.pos==="up"?"之上":"之下")+"）").join("、")+"。":"所有公司的目前分數都在九成範圍之內。"}左右分欄的範圍不隨滑桿變動，上下分列的目前分數會隨滑桿變動。`;
  document.querySelectorAll("#vrMx .tk").forEach(s=>s.onclick=()=>{sel=s.dataset.t;render()})}
function drawSens(){const R=sensRows(),Q=robust(),nm=r=>r.d.name.replace(/（.*）/,"");
  window.sensRows2=R.map((r,i)=>[i+1,r.d.name,r.d.min+r.d.u+"–"+r.d.max+r.d.u,SP[r.d.k]+r.d.u,+r.avg.toFixed(2),+r.mx.toFixed(1),r.who,r.sh,+r.m0.toFixed(1),+r.m1.toFixed(1)]);
  $("#sensT").innerHTML=`<table style="min-width:0"><thead><tr><th class="num">排名</th><th>參數</th><th>範圍（目前值）</th><th>平均影響（分）</th><th class="num">最大影響</th><th class="num">名次變動 3 名以上的家數</th><th class="num">前 20 大平均分數</th></tr></thead><tbody>${R.map((r,i)=>`<tr style="cursor:default"><td class="num">${i+1}</td><td><b>${r.d.name}</b></td><td class="imp">${r.d.min}${r.d.u}–${r.d.max}${r.d.u}（${SP[r.d.k]}${r.d.u}）</td><td><span class="cell" style="min-width:130px"><b>${r.avg.toFixed(2)}</b><i style="--v:${Math.min(100,r.avg/R[0].avg*100)}%"></i></span></td><td class="num">${r.mx.toFixed(1)}<div class="imp">${r.who}</div></td><td class="num">${r.sh}</td><td class="num">${r.m0.toFixed(1)} → ${r.m1.toFixed(1)}</td></tr>`).join("")}</tbody></table>`;
  const big=R.filter(r=>r.avg>=.8),sm=R.filter(r=>r.avg<.3);
  $("#sensN").innerHTML=`每個參數單獨從最小拉到最大（其餘維持目前值），看前 20 大的估值風險分數變動多少。真正決定結論的是 <b>${(big.length?big:[R[0]]).map(nm).join("、")}</b>；影響很小的是 ${sm.map(nm).join("、")||"無"}，看結果時可以不用理會。這張表隨目前情境重算。`;
  const L=[...A()].map(c=>({c,q:Q[c.t],v:stress(c).vr})).sort((a,b)=>b.q.p50-a.q.p50);
  window.robRows=L.map(r=>[r.c.t,r.c.n,gname(r.c),+r.v.toFixed(1),+r.q.p10.toFixed(1),+r.q.p50.toFixed(1),+r.q.p90.toFixed(1),+(r.q.p90-r.q.p10).toFixed(1),r.q.lab]);
  $("#robT").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th><th>結論穩定度</th><th>300 組參數下的分數範圍（第 10–90 百分位；直線為中位數，圓點為目前情境）</th><th class="num">第 10 百分位</th><th class="num">中位數</th><th class="num">第 90 百分位</th><th class="num">目前</th></tr></thead><tbody>${L.map(r=>`<tr data-t="${r.c.t}"><td><b>${r.c.t}</b>${ctag(r.c)}<div class="imp">${r.c.n}</div></td><td>${r.q.lab==="取決於參數"?"<b>取決於參數</b>":r.q.lab}</td><td><div class="rb"><u style="left:${r.q.p10*10}%;width:${Math.max(1,(r.q.p90-r.q.p10)*10)}%"></u><em style="left:${r.q.p50*10}%"></em><s style="left:${r.v*10}%"></s></div></td><td class="num">${r.q.p10.toFixed(1)}</td><td class="num">${r.q.p50.toFixed(1)}</td><td class="num">${r.q.p90.toFixed(1)}</td><td class="num"><b>${r.v.toFixed(1)}</b></td></tr>`).join("")}</tbody></table>`;
  const cnt=k=>L.filter(r=>!r.c.grp&&r.q.lab===k).map(r=>r.c.t);
  $("#robN").innerHTML=`10 個參數依下方「參數分布的依據」取樣，組合 300 次。前 20 大之中，<b>穩定偏高</b>（九成情況都在 7 分以上）的有 ${cnt("穩定偏高").join("、")||"無"}；<b>穩定偏低</b>（九成情況都在 4 分以下）的有 ${cnt("穩定偏低").join("、")||"無"}；<b>取決於參數</b>（範圍超過 4 分）的有 ${cnt("取決於參數").join("、")||"無"}。對「取決於參數」的公司，單一分數沒有太大意義，請看範圍。這張表不隨滑桿變動，只有圓點會動。`;
  document.querySelectorAll("#robT tbody tr").forEach(tr=>tr.onclick=()=>{sel=tr.dataset.t;render()})}
// 版本差異紀錄：[版本, 類別, 這版改了什麼, 對結論的影響]
const LOG=DATA.LOG;
const WEEKLY=DATA.WEEKLY||[];
function drawWeek(){if(!$("#wkT"))return;const W=WEEKLY,n=W.length,sg=(v,d)=>(v>0?"+":v<0?"−":"±")+Math.abs(v).toFixed(d),mcf=v=>v>=1?"$"+v.toFixed(2)+"T":"$"+(v*1000).toFixed(0)+"B";
  const lc=(a,b)=>Object.keys(b.co).filter(t=>a.co[t]&&a.co[t][3]!==b.co[t][3]).length;
  window.wkHist=W.map((e,i)=>[e.d,e.kind,e.avg,e.mcSum,i?+(e.avg-W[i-1].avg).toFixed(2):"",i?lc(W[i-1],e):"",e.note||""]);window.wkRows=[];
  $("#wkH").innerHTML=n?`<table style="min-width:0"><thead><tr><th>日期</th><th>類型</th><th class="num">前 20 大平均估值風險</th><th class="num">和上一筆相比</th><th class="num">前 20 大市值合計</th><th class="num">穩定度標籤變動</th><th>備註</th></tr></thead><tbody>${[...W].reverse().map((e,j)=>{const i=n-1-j,p=i?W[i-1]:null;return `<tr style="cursor:default"><td><b>${e.d}</b></td><td class="imp">${e.kind}</td><td class="num">${e.avg.toFixed(2)}</td><td class="num">${p?sg(e.avg-p.avg,2):"—"}</td><td class="num">$${e.mcSum.toFixed(1)}T</td><td class="num">${p?lc(p,e)+" 家":"—"}</td><td class="imp">${e.note||""}</td></tr>`}).join("")}</tbody></table>`:"";
  if(n<2){$("#wkN").innerHTML=n?"目前只有一筆紀錄，下次更新後才有比較。":"還沒有紀錄。";$("#wkT").innerHTML="";return}
  const b=W[n-1],a=W[n-2],L=CO.filter(c=>a.co[c.t]&&b.co[c.t]).map(c=>{const x=a.co[c.t],y=b.co[c.t];return{c,x,y,dm:(y[0]/x[0]-1)*100,dv:y[1]-x[1]}}).sort((p,q)=>Math.abs(q.dv)-Math.abs(p.dv)||Math.abs(q.dm)-Math.abs(p.dm));
  window.wkRows=L.map(r=>[r.c.t,r.c.n,gname(r.c),r.x[0],r.y[0],+r.dm.toFixed(1),r.x[1],r.y[1],+r.dv.toFixed(2),r.x[2],r.y[2],r.x[3],r.y[3]]);
  const core=L.filter(r=>!r.c.grp),up=core.filter(r=>r.dv>=.3),dn=core.filter(r=>r.dv<=-.3),lab=core.filter(r=>r.x[3]!==r.y[3]);
  $("#wkN").innerHTML=`<b>${b.d}（${b.kind}）</b>和 ${a.d}（${a.kind}）相比：前 20 大平均估值風險由 <b>${a.avg.toFixed(2)}</b> 變為 <b>${b.avg.toFixed(2)}</b>（${sg(b.avg-a.avg,2)}），市值合計由 $${a.mcSum.toFixed(1)}T 變為 $${b.mcSum.toFixed(1)}T（${sg((b.mcSum/a.mcSum-1)*100,1)}%）。估值風險上升 0.3 分以上的有 ${up.length} 家${up.length?"（"+up.slice(0,6).map(r=>r.c.t).join("、")+"）":""}，下降 0.3 分以上的有 ${dn.length} 家${dn.length?"（"+dn.slice(0,6).map(r=>r.c.t).join("、")+"）":""}；結論穩定度標籤改變的有 ${lab.length} 家${lab.length?"（"+lab.map(r=>r.c.t+"："+r.x[3]+"→"+r.y[3]).join("、")+"）":""}。${b.note?"<br><b>注意：</b>"+b.note+"。":""}`;
  const S=L.filter(r=>A().includes(r.c));
  $("#wkT").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th><th class="num">市值</th><th class="num">市值變動</th><th class="num">估值風險</th><th class="num">估值風險變動</th><th class="num">韌性總分</th><th>結論穩定度</th></tr></thead><tbody>${S.map(r=>`<tr style="cursor:default"><td><b>${r.c.t}</b> <span class="imp">${r.c.n}</span>${ctag(r.c)}</td><td class="num">${mcf(r.x[0])} → ${mcf(r.y[0])}</td><td class="num">${Math.abs(r.dm)<.05?"—":sg(r.dm,1)+"%"}</td><td class="num">${r.x[1].toFixed(1)} → <b>${r.y[1].toFixed(1)}</b></td><td class="num">${Math.abs(r.dv)<.05?"—":(Math.abs(r.dv)>=.3?"<b>"+sg(r.dv,1)+"</b>":sg(r.dv,1))}</td><td class="num">${r.x[2].toFixed(1)} → ${r.y[2].toFixed(1)}</td><td class="imp">${r.x[3]===r.y[3]?r.y[3]:"<b>"+r.x[3]+" → "+r.y[3]+"</b>"}</td></tr>`).join("")}</tbody></table>`}
function drawLog(){window.logRows=LOG;const big=LOG.filter(l=>/由 [\d.]+ (升|降)到|改列|更正|異常/.test(l[3])).length;
  $("#logT").innerHTML=`<table style="min-width:0"><thead><tr><th>版本</th><th>類別</th><th>這版改了什麼</th><th>對結論的影響</th></tr></thead><tbody>${LOG.map((l,i)=>`<tr style="cursor:default"><td><b>${l[0]}</b>${i===0?' <span class="est rng">目前</span>':""}</td><td class="imp">${l[1]}</td><td>${l[2]}</td><td class="imp">${l[3]}</td></tr>`).join("")}</tbody></table>`;
  $("#logN").innerHTML=`共 ${LOG.length} 版，其中 ${big} 版改變了個別公司的分數或分類。類別「模型」與「參數」的版本會改變算法，「資料」的版本只換數字來源，「驗證」的版本主要是檢驗而不是修改。分數變動最大的三次是 v14（加入成本僵固度）、v20（最低倍數收縮）與 v22（看穿谷底獲利改為 50%），三次都來自參數設定，不是來自新資料。`}
function afterRender(){document.querySelectorAll("table").forEach(t=>{const h=[...t.querySelectorAll("thead th")].map(x=>x.textContent.trim());t.querySelectorAll("tbody tr").forEach(r=>[...r.children].forEach((d,i)=>{if(h[i])d.dataset.th=h[i]}))});
}
document.addEventListener("click",e=>{if(e.target.closest(".dclose")){document.body.classList.remove("dopen");return}if(e.target.closest("a,button,input,label"))return;if(e.target.closest("#rank .row,#stbl tbody tr,#tbl tbody tr,.pt,#ecoT tbody tr,#privT tbody tr,#twT tbody tr,#robT tbody tr"))openDetail();else if(e.target.id==="dback")document.body.classList.remove("dopen")},true);
// 族譜 Dashboard 互連：節點數、循環數、風險旗標與交易對手取自 investment-ecosystem-map 各實體的 data.json（2026-12-04 擷取）
const ECOB="https://maxtrader0207.github.io/investment-ecosystem-map/",ECO={"AAPL":{"f":"Apple","d":"2026-11-29","n":12,"l":5,"rk":5,"x":[["GOOGL",null],["TSM",null],["AVGO",30],["INTC",null]]},"NVDA":{"f":"NVIDIA","d":"2026-12-04","n":46,"l":6,"rk":7,"x":[["MSFT",null],["AMZN",null],["SPCX",19.7],["AVGO",null],["ANT",20],["AMD",null],["ORCL",null],["INTC",5]]},"GOOGL":{"f":"Google_Alphabet","d":"2026-11-26","n":26,"l":5,"rk":8,"x":[["AMZN",null],["SPCX",0.9],["META",null],["AVGO",null],["ANT",33.3]]},"MSFT":{"f":"Microsoft","d":"2026-12-01","n":13,"l":3,"rk":7,"x":[["NVDA",null],["ANT",50.9],["AMD",null]]},"AMZN":{"f":"Amazon","d":"2026-11-30","n":12,"l":4,"rk":6,"x":[["AAPL",null],["NVDA",null],["ANT",143.0]]},"TSM":{"f":"TSMC","d":"2026-11-29","n":16,"l":5,"rk":5,"x":[["AAPL",null],["NVDA",null],["AVGO",null],["ANT",0.5],["AMD",null]]},"SPCX":{"f":"SpaceX","d":"2026-11-30","n":20,"l":5,"rk":2,"x":[["NVDA",21.0],["GOOGL",124.2],["TSLA",0.7],["ANT",45.0],["AMD",0.5],["INTC",null]]},"TSLA":{"f":"Tesla","d":"2026-11-30","n":9,"l":3,"rk":2,"x":[["TSM",null],["SPCX",3.2],["INTC",null]]},"META":{"f":"Meta","d":"2026-11-29","n":25,"l":5,"rk":7,"x":[["NVDA",null],["GOOGL",10.0],["AMD",null],["ORCL",20.0]]},"AVGO":{"f":"Broadcom","d":"2026-11-27","n":11,"l":3,"rk":4,"x":[["AAPL",30],["GOOGL",null],["META",null],["ANT",204.2]]},"ANT":{"f":"Anthropic","d":"2026-11-29","n":25,"l":6,"rk":5,"x":[["NVDA",10.0],["GOOGL",121.3],["MSFT",44.9],["AMZN",110.0],["TSM",1.5],["SPCX",120.5],["AVGO",161.2],["MU",1.5],["AMD",2.5]]},"AMD":{"f":"AMD","d":"2026-11-26","n":26,"l":5,"rk":3,"x":[["MSFT",null],["SPCX",0.5],["META",null],["ANT",5.0],["CSCO",null],["ORCL",null]]},"PLTR":{"f":"Palantir","d":"2026-11-29","n":14,"l":5,"rk":5,"x":[["NVDA",null]]},"ORCL":{"f":"Oracle","d":"2026-11-26","n":15,"l":4,"rk":5,"x":[["NVDA",null],["SPCX",null],["META",20],["AMD",null]]},"INTC":{"f":"Intel","d":"2026-12-01","n":18,"l":5,"rk":6,"x":[["AAPL",null],["NVDA",5.0],["SPCX",null],["TSLA",null],["ASML",null],["AMAT",null]]},"IBM":{"f":"IBM","d":"2026-12-03","n":17,"l":4,"rk":3,"x":[["NVDA",null],["GOOGL",null],["ANT",null]]},"2317":{"f":"HonHai","d":"2026-12-04","n":11,"l":3,"rk":3,"x":[["NVDA",null]]},"2382":{"f":"Quanta","d":"2026-12-04","n":10,"l":3,"rk":4,"x":[]},"3711":{"f":"ASE","d":"2026-12-04","n":8,"l":3,"rk":5,"x":[["TSM",null]]},"2345":{"f":"Accton","d":"2026-12-04","n":8,"l":3,"rk":4,"x":[["AMZN",null],["AVGO",null]]},"2308":{"f":"Delta","d":"2026-12-04","n":11,"l":3,"rk":3,"x":[["NVDA",null]]},"2383":{"f":"EMC","d":"2026-12-04","n":7,"l":3,"rk":5,"x":[["NVDA",null]]}};
const ecoU=t=>ECOB+ECO[t].f+"_Ecosystem_Capital_Map.html";
const ecoX=t=>ECO[t].x.map(v=>`<a href="#s=&t=${v[0]}" class="xl" data-t="${v[0]}">${v[0]}</a>${v[1]?`<span class="imp">（$${v[1]}B）</span>`:""}`).join("、")||"無";
function ecoBlock(c){const e=ECO[c.t];return `<div class="lbl" style="margin-top:14px">投資族譜</div>`+(e?`<ul><li><a href="${ecoU(c.t)}" target="_blank" rel="noopener">開啟 ${c.n} 的族譜 Dashboard ↗</a>（資料截至 ${e.d}）</li><li>${e.n} 個節點、${e.l} 條資金循環、${e.rk} 個風險旗標</li><li>族譜中出現的本表公司：${ecoX(c.t)}</li></ul>`:`<ul><li>族譜尚未建立這家公司；可到<a href="${ECOB}Ecosystem_Network_Map.html" target="_blank" rel="noopener">跨實體總網路圖 ↗</a>查看它是否為其他實體的交易對手。</li></ul>`)}
function drawEco(){
  const R=CO.filter(c=>ECO[c.t]),inb={};R.forEach(c=>ECO[c.t].x.forEach(v=>{(inb[v[0]]=inb[v[0]]||[]).push(c.t)}));
  window.ecoRows=CO.map(c=>{const e=ECO[c.t];return [c.t,c.n,e?ecoU(c.t):"",e?e.d:"",e?e.n:"",e?e.l:"",e?e.rk:"",e?e.x.map(v=>v[0]+(v[1]?"（$"+v[1]+"B）":"")).join("、"):"",(inb[c.t]||[]).join("、")]});
  $("#ecoT").innerHTML=`<table><thead><tr><th>公司</th><th>族譜 Dashboard</th><th class="num">節點</th><th class="num">資金循環</th><th class="num">風險旗標</th><th>它的族譜中出現的本表公司</th><th>出現在哪些公司的族譜裡</th></tr></thead><tbody>${CO.map(c=>{const e=ECO[c.t];return `<tr data-t="${c.t}"><td><b>${c.t}</b>${ctag(c)}<div class="imp">${c.n}</div></td><td>${e?`<a href="${ecoU(c.t)}" target="_blank" rel="noopener">開啟 ↗</a><div class="imp">截至 ${e.d}</div>`:'<span class="imp">尚未建立</span>'}</td><td class="num">${e?e.n:"—"}</td><td class="num">${e?e.l:"—"}</td><td class="num">${e?e.rk:"—"}</td><td>${e?ecoX(c.t):'<span class="imp">—</span>'}</td><td>${(inb[c.t]||[]).map(t=>`<a href="#s=&t=${t}" class="xl" data-t="${t}">${t}</a>`).join("、")||'<span class="imp">—</span>'}</td></tr>`}).join("")}</tbody></table>`;
  const top=Object.entries(inb).sort((a,b)=>b[1].length-a[1].length).slice(0,3).map(v=>`${v[0]}（${v[1].length} 家）`).join("、");
  $("#ecoN").innerHTML=`已建立族譜的有 ${R.length} 家。最常出現在其他公司族譜裡的是 <b>${top}</b>，它們出事時波及面最廣，這也是第二輪效應的來源。括號內金額是族譜記載的金額合計，混合了股權、合約與承諾等不同口徑，只用來看關係大小，不能相加。`;
  document.querySelectorAll("#ecoT tbody tr").forEach(tr=>tr.onclick=e=>{if(e.target.closest("a"))return;sel=tr.dataset.t;render()});
}
// 情境：分享與儲存
const SCK="aibubble_scn_v1";
const getS=()=>({w:[...W],p:SPD.map(d=>SP[d.k]),c:(showCtl?1:0)+(showTw?2:0)});
const encS=s=>"w"+s.w.join(".")+"_p"+s.p.join(".")+"_c"+s.c;
function decS(str){const m=/w([\d.]+)_p([\d.]+)_c([0-3])/.exec(str||"");return m?{w:m[1].split(".").map(Number),p:m[2].split(".").map(Number),c:+m[3]}:null}
function setS(s,quiet){if(!s)return;
  if(s.w&&s.w.length===6&&s.w.every(v=>v>=0&&v<=50)){W=s.w.map(Number);preIdx=PRE.findIndex(p=>p[1].join()===W.join());document.querySelectorAll("#dims input").forEach((x,j)=>{x.value=W[j];$("#wv"+j).textContent=W[j]});drawPre()}
  if(s.p)SPD.forEach((d,i)=>{const v=+s.p[i];if(s.p[i]!=null&&!isNaN(v)){SP[d.k]=Math.max(d.min,Math.min(d.max,v));$("#sp_"+d.k).textContent=SP[d.k]+d.u;document.querySelectorAll("#sps input")[i].value=SP[d.k]}});
  if(s.c!=null){showCtl=!!(+s.c&1);showTw=!!(+s.c&2);const k=$("#ctlChk"),k2=$("#twChk");if(k)k.checked=showCtl;if(k2)k2.checked=showTw;drawFilters()}
  if(!quiet)render()}
function lsGet(){try{return JSON.parse(localStorage.getItem(SCK)||"[]")}catch(e){return []}}
function lsSet(a){try{localStorage.setItem(SCK,JSON.stringify(a));return true}catch(e){return false}}
function scMsg(t){const m=$("#scnMsg");if(m){m.textContent=t;clearTimeout(scMsg.t);scMsg.t=setTimeout(()=>m.textContent="",6000)}}
function shareURL(){return location.href.split("#")[0]+"#s="+encS(getS())+"&t="+sel}
// ===== v28：現金與承諾壓力測試（十億美元）=====
// l 現金與短期投資、li 長期投資、ppe 淨不動產廠房設備、d12 一年內到期借款（不含租賃）、td 總負債（含租賃）、da 折舊攤銷、sbc 股權報酬、bb 回購、dv 股利、du 第二、三年到期
const CASH=DATA.CASH;
// 表外承諾：ln 尚未起租的租約、pc 採購與其他不可取消承諾、g 擔保或或有、y1 已知一年內到期
const COMM=DATA.COMM;
// 循環營收：由自己或同業出資的客戶帶來的營收。[年金額, 占最近四季營收%, 口徑, 說明]
const CIRC=DATA.CIRC;
// 未動用的承諾授信額度：[金額, 說明, 來源]
const RCF=DATA.RCF;
let CP={T:8,lock:2,cut:50,bb:1,refi:0,circ:0,lti:0,life:6,rcf:1,com:1,lease:1};
const cpPhase=(q,T)=>q<=4?q/4:q<=4+T?1:Math.max(0,1-(q-4-T)/4);
function cashPath(c,o){const P={...CP,...(o||{})},K=CASH[c.t],S=ST[c.t],x=stressA(c,S.a);let dOI=x.oiS-S.oi;
  if(P.circ&&CIRC[c.t]&&CIRC[c.t][1]){const f=CIRC[c.t][1]/100,dr=Math.abs(x.dRev);dOI=dr>1e-6?dOI*Math.max(1,f/dr):-S.r*f*(S.d||.5)}
  const tx=1-(S.tax||.17),M=COMM[c.t],ex=P.com&&M&&M.y1?M.y1*Math.min(1,Math.abs(x.dRev)):0,ls=P.lease&&M&&M.ln?(c.t==="AMZN"?12.448:M.ln/15):0,lq=c.t==="AMZN"?1:5;let cash=K.l+(P.lti?K.li:0)+(P.rcf&&RCF[c.t]?RCF[c.t][0]:0);const path=[cash];let qz=null;
  for(let q=1;q<=12;q++){const ph=cpPhase(q,P.T),ocf=K.ocf/4+dOI/4*tx*ph,cx=K.cx/4*(q<=P.lock?1:1-P.cut/100),ret=K.dv/4+(P.bb?0:K.bb/4),due=P.refi?0:q<=4?K.d12/4:q<=8?K.du[0]/4:K.du[1]/4;
    cash+=ocf-cx-ret-due-(q<=4?ex/4:0)-(q>=lq?ls/4:0);path.push(cash);if(cash<0&&qz==null)qz=q}
  return{path,min:Math.min(...path),qz,start:path[0],end:path[12],dOI,ex,ls,lq}}
const spark=(a,w=120,h=30)=>{const mn=Math.min(0,...a),mx=Math.max(...a,1e-9),X=i=>i*w/(a.length-1),Y=v=>h-2-(v-mn)/(mx-mn)*(h-4);return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="12 季現金走勢"><line x1="0" x2="${w}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)" stroke-dasharray="3 3"/><polyline fill="none" stroke="${Math.min(...a)<0?"var(--warn)":"var(--acc)"}" stroke-width="2" points="${a.map((v,i)=>X(i).toFixed(1)+","+Y(v).toFixed(1)).join(" ")}"/></svg>`};
const b1=v=>v==null?"—":(v<0?"−":"")+"$"+(Math.abs(v)>=100?Math.abs(v).toFixed(0):Math.abs(v).toFixed(1))+"B";
function drawCash(){if(!$("#cashT"))return;const L=A().filter(c=>CASH[c.t]).map(c=>({c,K:CASH[c.t],a:cashPath(c),n:cashPath(c,{cut:0,bb:0,lock:12})}));
  const vd=r=>r.a.qz?["需要外部資金","warn"]:r.a.min<r.a.start*.5?["動用過半存量",""]:r.a.min<r.a.start?["動用部分存量",""]:["現金持續增加",""];
  L.sort((p,q)=>(p.a.qz||99)-(q.a.qz||99)||p.a.min/p.a.start-q.a.min/q.a.start);
  window.cashRows=L.map(r=>[r.c.t,r.c.n,+r.a.start.toFixed(1),r.K.d12,r.K.ocf,r.K.cx,+(r.K.bb+r.K.dv).toFixed(1),+r.a.min.toFixed(1),r.a.qz?"第 "+r.a.qz+" 季":"12 季內不會",r.n.qz?"第 "+r.n.qz+" 季":"12 季內不會",vd(r)[0],r.K.as,r.K.n||""]);
  $("#cashT").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th><th class="num">起始流動性</th><th class="num">其中：未動用授信額度</th><th class="num">一年內到期借款</th><th class="num">營業現金流／資本支出／回購加股利（年）</th><th>現金走勢（12 季）</th><th class="num">壓力下最低現金</th><th>現金用完的時點</th><th>不做任何調整時</th><th>判讀</th></tr></thead><tbody>${L.map(r=>`<tr data-t="${r.c.t}" class="${r.c.t===sel?"on":""}"><td><b>${r.c.t}</b>${ctag(r.c)}<div class="imp">${r.c.n}・${r.K.as}</div></td><td class="num">${b1(r.a.start)}</td><td class="num">${RCF[r.c.t]?(CP.rcf?"":"（未計）")+b1(RCF[r.c.t][0]):'<span class="imp">沒有查到</span>'}</td><td class="num">${b1(r.K.d12)}</td><td class="num">${b1(r.K.ocf)}／${b1(r.K.cx)}／${b1(r.K.bb+r.K.dv)}</td><td>${spark(r.a.path)}</td><td class="num"><b>${b1(r.a.min)}</b></td><td>${r.a.qz?`<b style="color:var(--warn)">第 ${r.a.qz} 季</b>`:"12 季內不會"}</td><td class="imp">${r.n.qz?"第 "+r.n.qz+" 季用完":"12 季內不會"}</td><td>${vd(r)[1]?`<b style="color:var(--warn)">${vd(r)[0]}</b>`:vd(r)[0]}${r.a.ex>0?`<div class="imp">賣不掉仍須付的採購：第一年 ${b1(r.a.ex)}</div>`:""}${r.a.ls>0?`<div class="imp">未起租租約的租金：每年 ${b1(r.a.ls)}，自第 ${r.a.lq} 季起${r.c.t==="AMZN"?"（10-Q 的 2027 年金額）":"（假設）"}</div>`:""}${RCF[r.c.t]?`<div class="imp">授信：${RCF[r.c.t][1]}${cite(RCF[r.c.t][2])}</div>`:""}${r.K.n?`<div class="imp">${r.K.n}</div>`:""}</td></tr>`).join("")}</tbody></table>`;
  const out=L.filter(r=>r.a.qz),out0=L.filter(r=>r.n.qz),half=L.filter(r=>!r.a.qz&&r.a.min<r.a.start*.5);
  $("#cashN").innerHTML=`目前設定：低谷 ${CP.T} 季、資本支出前 ${CP.lock} 季不能砍、之後砍 ${CP.cut}%、${CP.bb?"停止回購":"回購照舊"}、到期借款${CP.refi?"可以":"不能"}再融資、${CP.circ?"循環客戶付不出來":"不另計循環客戶違約"}、${CP.lti?"長期投資可變現":"長期投資不算流動性"}、${CP.rcf?"計入":"不計"}未動用的授信額度、${CP.com?"計入":"不計"}賣不掉仍須付的採購承諾、${CP.lease?"計入":"不計"}未起租租約的租金。營收與獲利的跌幅沿用上方的壓力情境。<br>結果：${L.length} 家裡，<b>${out.length} 家</b>在 12 季內現金用完${out.length?"（"+out.map(r=>r.c.t+" 第 "+r.a.qz+" 季").join("、")+"）":""}；另有 ${half.length} 家會用掉一半以上的現金${half.length?"（"+half.map(r=>r.c.t).join("、")+"）":""}。如果管理層不砍資本支出、也不停回購，用完現金的會有 ${out0.length} 家${out0.length?"（"+out0.map(r=>r.c.t).join("、")+"）":""}。「現金用完」不等於倒閉，代表在那一季之前必須發債、增資、賣資產或進一步砍支出。<br><b>採購承諾怎麼算：</b>已知一年內到期的採購承諾，依營收跌幅的比例視為「賣不掉但仍須付款」，在第一年額外流出（例如營收少三成，就有三成的承諾變成存貨或閒置支出）。只有 Apple、Meta、Amazon、NVIDIA、AMD、Cisco、Applied Materials 有一年內到期金額。<br><b>未起租的租約怎麼算：</b>除了 Amazon 有逐年金額，其他公司都沒有揭露起租時點與年期。這裡假設平均租期 15 年、從第 5 季開始付租金（每年 ＝ 總額 ÷ 15），而且新增的機房在壓力情境下不帶來新營收。這是量級估計，不是合約數字。<br><b>沒有算進去的：</b>Microsoft 與 Meta 的 10-Q 沒有提到授信額度，NVIDIA、Apple、台積電、ASML、Palantir、Applied Materials、Lam Research 沒有查到，所以這幾家偏保守；營運資金的其他變化與或有負債。Anthropic 沒有公開的現金流量表，不在表內。對照組與台股六家的授信額度與表外承諾都沒有查；鴻海與廣達的短期借款屬營運周轉，若勾選「到期借款可再融資」會比較接近實際。`;
  document.querySelectorAll("#cashT tbody tr").forEach(tr=>tr.onclick=()=>{sel=tr.dataset.t;render()});
  // 表外承諾
  const CL=CORE.map(c=>({c,m:COMM[c.t],K:CASH[c.t]})),tot=m=>(m.ln||0)+(m.pc||0)+(m.g||0),has=CL.filter(r=>r.m).sort((p,q)=>tot(q.m)-tot(p.m)),none=CL.filter(r=>!r.m);
  window.comRows=has.map(r=>[r.c.t,r.c.n,r.m.ln,r.m.pc,r.m.g,+tot(r.m).toFixed(1),r.K?+(tot(r.m)/r.K.l).toFixed(1):"",r.K&&r.K.ocf>0?+(tot(r.m)/r.K.ocf).toFixed(1):"",+(tot(r.m)/(r.c.mc*1000)*100).toFixed(0),r.m.y1,r.m.d,r.m.n]);
  $("#comT").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th><th class="num">尚未起租的租約</th><th class="num">採購與其他不可取消承諾</th><th class="num">擔保與或有</th><th class="num">合計</th><th>相當於幾倍流動性</th><th>相當於幾年營業現金流</th><th class="num">占市值</th><th class="num">已知一年內到期</th><th>說明</th></tr></thead><tbody>${has.map(r=>{const t=tot(r.m),xl=r.K?t/r.K.l:null,xo=r.K&&r.K.ocf>0?t/r.K.ocf:null;return `<tr data-t="${r.c.t}"><td><b>${r.c.t}</b><div class="imp">${r.c.n}・${r.m.d}</div></td><td class="num">${b1(r.m.ln)}</td><td class="num">${b1(r.m.pc)}</td><td class="num">${b1(r.m.g)}</td><td class="num"><b>${b1(t)}</b></td><td>${xl==null?"—":`<span class="cell" style="min-width:90px"><b>${xl.toFixed(1)} 倍</b><i style="--v:${Math.min(100,xl*5)}%"></i></span>`}</td><td>${xo==null?"—":`<span class="cell" style="min-width:90px"><b>${xo.toFixed(1)} 年</b><i style="--v:${Math.min(100,xo*10)}%"></i></span>`}</td><td class="num">${(t/(r.c.mc*1000)*100).toFixed(0)}%</td><td class="num">${b1(r.m.y1)}</td><td class="imp">${r.m.n}${cite(r.m.s)}</td></tr>`}).join("")}</tbody></table>`;
  const sum=has.filter(r=>!["ANT","SPCX"].includes(r.c.t)).reduce((a,r)=>a+tot(r.m),0),big=has.filter(r=>r.K&&r.K.ocf>0&&tot(r.m)/r.K.ocf>=3);
  $("#comN").innerHTML=`查到資料的 ${has.filter(r=>!["ANT","SPCX"].includes(r.c.t)).length} 家上市公司，表外承諾合計約 <b>$${(sum/1000).toFixed(2)} 兆</b>，這些都不在資產負債表的負債裡。相當於三年以上營業現金流的有 ${big.map(r=>r.c.t+"（"+(tot(r.m)/r.K.ocf).toFixed(1)+" 年）").join("、")}。這張表說明為什麼只看淨現金會低估剛性：例如 Microsoft 的淨現金為正，但尚未起租的租約是帳上現金的 ${(COMM.MSFT.ln/CASH.MSFT.l).toFixed(1)} 倍。<br><b>判讀時要注意：</b>這些金額分 5 到 20 年支付，不是一次到期；租約與算力合約在正常情況下由對應的營收支應；NVIDIA 的供應承諾會變成存貨與銷貨成本，性質和雲端業者的租約不同。風險在於營收沒有跟上時，這些支出不能取消。<br><b>仍然沒有的：</b>台積電的財報附註列有長期採購、設備與能源合約，但沒有揭露金額；Tesla 的 10-Q 表示一般沒有超過短期的約束性採購訂單，沒有列總額；ASML、Palantir、Lam Research 查了但沒有取得數字；Microsoft 與 Oracle 只有租約，採購承諾沒有查到（Microsoft 只在年報揭露）；Micron 與 Applied Materials 是 2025 財年的舊數字。`;
  // 折舊
  const DL=A().filter(c=>CASH[c.t]&&CASH[c.t].da!=null).map(c=>{const K=CASH[c.t],S=ST[c.t],x=stressA(c,S.a),up=Math.max(0,(K.cx-K.da)/CP.life);return{c,K,S,x,up,r1:K.cx/K.da,r2:S.oi>0?K.da/S.oi:null,r3:S.oi>0?up/S.oi:null,oi2:x.oiS-up,imp:K.ppe*.1}}).sort((p,q)=>(q.r3||0)-(p.r3||0));
  window.depRows=DL.map(r=>[r.c.t,r.c.n,r.K.cx,r.K.da,+r.r1.toFixed(1),r.r2==null?"":+(r.r2*100).toFixed(0),+r.up.toFixed(1),r.r3==null?"":+(r.r3*100).toFixed(0),+r.S.oi.toFixed(1),+r.x.oiS.toFixed(1),+r.oi2.toFixed(1),+r.imp.toFixed(1),+(r.K.sbc/r.K.ocf*100).toFixed(0)]);
  $("#depT").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th><th class="num">資本支出 ÷ 折舊</th><th class="num">折舊 ÷ 營業利益</th><th class="num">已鎖定的折舊增加（每年）</th><th>占營業利益</th><th class="num">營業利益：目前 → 壓力後 → 再扣折舊增加</th><th class="num">淨資產減值一成的金額</th><th class="num">股權報酬 ÷ 營業現金流</th></tr></thead><tbody>${DL.map(r=>`<tr data-t="${r.c.t}"><td><b>${r.c.t}</b><div class="imp">${r.c.n}</div></td><td class="num">${r.r1>=3?"<b>"+r.r1.toFixed(1)+" 倍</b>":r.r1.toFixed(1)+" 倍"}</td><td class="num">${r.r2==null?"—":(r.r2*100).toFixed(0)+"%"}</td><td class="num">${b1(r.up)}</td><td>${r.r3==null?"—":`<span class="cell" style="min-width:90px"><b>${(r.r3*100).toFixed(0)}%</b><i style="--v:${Math.min(100,r.r3*200)}%"></i></span>`}</td><td class="num">${b1(r.S.oi)} → ${b1(r.x.oiS)} → <b>${b1(r.oi2)}</b></td><td class="num">${b1(r.imp)}</td><td class="num">${(r.K.sbc/r.K.ocf*100).toFixed(0)}%</td></tr>`).join("")}</tbody></table>`;
  const hot=DL.filter(r=>r.r3!=null&&r.r3>=.1),flip=DL.filter(r=>r.x.oiS>0&&r.oi2<=0);
  $("#depN").innerHTML=`資本支出遠高於折舊時，就算明年一毛都不再投，折舊也會繼續上升，因為已經買的設備才剛開始攤提。這裡用「（資本支出 − 折舊）÷ 耐用年限」估計每年已鎖定的折舊增加，耐用年限統一假設 ${CP.life} 年（可調）。已鎖定的增加相當於營業利益一成以上的有 ${hot.map(r=>r.c.t+"（"+(r.r3*100).toFixed(0)+"%）").join("、")||"無"}。${flip.length?"壓力後原本還有獲利、扣掉折舊增加後轉為虧損的有 "+flip.map(r=>r.c.t).join("、")+"。":""}<br><b>這一欄沒有回寫到估值風險分數</b>：成本僵固度參數已經涵蓋一部分固定成本，直接再扣會重複計算；這張表的用途是指出哪幾家的僵固成本主要來自折舊。<br><b>限制：</b>耐用年限是我的統一假設，各公司實際的年限、在建工程何時啟用、土地與建物的比重都不同；減值一成只是量級示意，實際是否減值取決於資產能否產生現金流。`;
  // 循環營收
  const RL=CORE.filter(c=>CIRC[c.t]).map(c=>({c,v:CIRC[c.t],x:stressA(c,ST[c.t].a)})).sort((p,q)=>(q.v[1]||0)-(p.v[1]||0));
  window.circRows=RL.map(r=>[r.c.t,r.c.n,r.v[0],r.v[1],r.v[2],+(r.x.dRev*100).toFixed(0),r.v[3]]);
  $("#circT").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th><th class="num">循環客戶的年營收</th><th>占最近四季營收</th><th>口徑</th><th class="num">模型目前的營收跌幅</th><th>說明</th></tr></thead><tbody>${RL.map(r=>`<tr data-t="${r.c.t}"><td><b>${r.c.t}</b><div class="imp">${r.c.n}</div></td><td class="num">${b1(r.v[0])}</td><td>${r.v[1]==null?'<span class="imp">未量化</span>':`<span class="cell" style="min-width:90px"><b>${r.v[1]}%</b><i style="--v:${Math.min(100,r.v[1])}%"></i></span>`}</td><td class="imp">${r.v[2]}</td><td class="num">${pc(r.x.dRev,0)}${r.v[1]!=null&&Math.abs(r.x.dRev)*100<r.v[1]?' <span class="est rng">低於循環占比</span>':""}</td><td class="imp">${r.v[3]}</td></tr>`).join("")}</tbody></table>`;
  const under=RL.filter(r=>r.v[1]!=null&&Math.abs(r.x.dRev)*100<r.v[1]);
  $("#circN").innerHTML=`循環營收是指：付錢的客戶，資金來自這家公司自己或同業的投資與融資。目前主要的付款方是 OpenAI 與 Anthropic，兩家都還沒有獲利，付款能力取決於能不能繼續募到錢。${under.length?"模型目前的營收跌幅小於循環占比的有 <b>"+under.map(r=>r.c.t).join("、")+"</b>：如果這些客戶付不出來，實際跌幅會比模型算的大。":"目前情境下，各家的模型營收跌幅都不低於循環占比。"}勾選上方的「循環客戶付不出來」後，現金跑道會把營收跌幅至少拉到循環占比。資料取自你的投資族譜專案 ${cite(157)}。<br><b>限制：</b>多數是合約年均或報導數字，不是已認列的營收；Oracle 的 $60B 自 2027 年才開始，拿來除以目前的營收，比例會偏高；Broadcom 與 AMD 是上限；NVIDIA 最重要卻無法量化。付款方（Meta、Anthropic）不列在這張表。`;
  document.querySelectorAll("#comT tbody tr,#depT tbody tr,#circT tbody tr").forEach(tr=>tr.onclick=()=>{sel=tr.dataset.t;render()})}
function initCash(){const B=$("#cashCtl");if(!B)return;const sel_=(k,lab,opts)=>`<label class="tg" style="display:inline-flex;gap:6px;align-items:center">${lab}<select data-k="${k}" style="background:var(--panel2);color:var(--text);border:1px solid var(--line);border-radius:6px;padding:4px 6px;font:inherit">${opts.map(o=>`<option value="${o[0]}"${CP[k]==o[0]?" selected":""}>${o[1]}</option>`).join("")}</select></label>`,chk=(k,lab)=>`<label class="tg" style="display:inline-flex"><input type="checkbox" data-k="${k}"${CP[k]?" checked":""}> ${lab}</label>`;
  B.innerHTML=sel_("T","低谷持續",[[4,"4 季"],[8,"8 季"],[12,"12 季"]])+sel_("lock","資本支出不能砍的季數",[[0,"0"],[2,"2 季"],[4,"4 季"],[6,"6 季"]])+sel_("cut","之後可砍",[[0,"0%"],[25,"25%"],[50,"50%"],[75,"75%"]])+sel_("life","耐用年限假設",[[4,"4 年"],[5,"5 年"],[6,"6 年"],[8,"8 年"]])+chk("bb","停止回購")+chk("refi","到期借款可再融資")+chk("circ","循環客戶付不出來")+chk("lti","長期投資可變現")+chk("rcf","計入未動用授信額度")+chk("com","計入賣不掉仍須付的採購承諾")+chk("lease","計入未起租租約的租金（假設）");
  B.querySelectorAll("select,input").forEach(e=>e.onchange=()=>{CP[e.dataset.k]=e.type==="checkbox"?(e.checked?1:0):+e.value;drawCash();if(typeof afterRender==="function")afterRender()})}
// ===== v31：對手方曝險矩陣（十億美元；資料取自投資族譜專案）=====
// 付款合約：[付款方, 收款方, 合約總額, 年金額, 口徑]
const NPAY=DATA.NPAY;
// 持股：[持有方, 被投資方, 已投入或承諾金額]
const NEQ=DATA.NEQ;
// 擔保與融資承諾：[承擔方, 連動對象, 金額, 說明]
const NGU=DATA.NGU;
const NNAME=DATA.NNAME,NREV=DATA.NREV;
const nNm=t=>NNAME[t]||(CO.find(c=>c.t===t)||{n:t}).n,nRev=t=>NREV[t]||(ST[t]?ST[t].r:null);
let NP={trig:"OAI",sev:100,pass:50};
function netSim(){const T=NP.trig.split("+"),s=NP.sev/100,p=NP.pass/100,loss1={},loss={},cut={};T.forEach(t=>cut[t]=s);
  NPAY.forEach(e=>{if(T.includes(e[0])){loss1[e[1]]=(loss1[e[1]]||0)+e[3]*s}});Object.keys(loss1).forEach(k=>loss[k]=loss1[k]);
  for(let r=0;r<3;r++){const nc={};Object.keys(loss).forEach(k=>{if(T.includes(k))return;const rv=nRev(k);if(!rv)return;const c=Math.min(1,loss[k]/rv)*p;if(c>(cut[k]||0)+1e-9)nc[k]=c});
    let ch=false;Object.keys(nc).forEach(k=>{const d=nc[k]-(cut[k]||0);cut[k]=nc[k];NPAY.forEach(e=>{if(e[0]===k&&!T.includes(e[1])){loss[e[1]]=(loss[e[1]]||0)+e[3]*d;ch=true}})});if(!ch)break}
  const eq={},gu={};NEQ.forEach(e=>{if(T.includes(e[1]))eq[e[0]]=(eq[e[0]]||0)+e[2]*s});NGU.forEach(e=>{if(T.includes(e[1]))gu[e[0]]=(gu[e[0]]||0)+e[2]*s});
  return{loss1,loss,eq,gu,cut,T}}
function drawNet(){if(!$("#netM"))return;
  const pay=[...new Set(NPAY.map(e=>e[0]))],rec=[...new Set(NPAY.map(e=>e[1]))].sort((a,b)=>NPAY.filter(e=>e[1]===b).reduce((x,e)=>x+e[3],0)-NPAY.filter(e=>e[1]===a).reduce((x,e)=>x+e[3],0)),mx=Math.max(...NPAY.map(e=>e[3]));
  $("#netM").innerHTML=`<table style="min-width:0"><thead><tr><th>付款方 ↓　收款方 →</th>${rec.map(t=>`<th class="num">${t}</th>`).join("")}<th class="num">每年合計</th></tr></thead><tbody>${pay.map(a=>`<tr style="cursor:default"><td><b>${nNm(a)}</b>${nRev(a)?`<div class="imp">最近四季營收 ${b1(nRev(a))}</div>`:""}</td>${rec.map(b=>{const e=NPAY.find(x=>x[0]===a&&x[1]===b);return e?`<td class="num" title="${e[4]}；合約總額 $${e[2]}B" style="background:color-mix(in srgb,var(--acc) ${Math.round(8+e[3]/mx*42)}%,transparent)"><b>${e[3]>=10?e[3].toFixed(0):e[3].toFixed(1)}</b></td>`:'<td class="num imp">·</td>'}).join("")}<td class="num"><b>${b1(NPAY.filter(e=>e[0]===a).reduce((x,e)=>x+e[3],0))}</b></td></tr>`).join("")}<tr style="cursor:default"><td><b>每年收到合計</b><div class="imp">占收款方最近四季營收</div></td>${rec.map(b=>{const v=NPAY.filter(e=>e[1]===b).reduce((x,e)=>x+e[3],0),rv=nRev(b);return `<td class="num"><b>${v.toFixed(0)}</b><div class="imp">${rv?Math.round(v/rv*100)+"%":"—"}</div></td>`}).join("")}<td></td></tr></tbody></table>`;
  const oa=NPAY.filter(e=>e[0]==="OAI").reduce((x,e)=>x+e[3],0),an=NPAY.filter(e=>e[0]==="ANT").reduce((x,e)=>x+e[3],0);
  $("#netMN").innerHTML=`每一格是付款方每年付給收款方的金額（十億美元），滑鼠停在格子上可看口徑。OpenAI 每年要付約 <b>${b1(oa)}</b>，是它最近四季營收 ${b1(NREV.OAI)} 的 ${(oa/NREV.OAI).toFixed(1)} 倍；Anthropic 每年要付約 <b>${b1(an)}</b>，是它營收 ${b1(ST.ANT.r)} 的 ${(an/ST.ANT.r).toFixed(1)} 倍。兩家都要靠持續募資才付得出來。<br><b>這張矩陣仍有的缺口：</b>Broadcom 與 AMD 來自雲端業者的晶片營收、OpenAI 與 xAI 直接向 NVIDIA 採購的金額、記憶體廠來自 NVIDIA 的營收，都沒有逐筆公開的數字。<br><b>晶片採購（v33 新增）：</b>五大雲端業者付給 NVIDIA 的金額是估算值（各家最近四季資本支出 × Trefis 估計的比例區間中點${cite(169)}），合計約 ${b1(NPAY.filter(x=>x[1]==="NVDA").reduce((a,x)=>a+x[3],0))}；NVIDIA 自己公布的大型雲端客戶營收，最近一季是 $60.1B${cite(170)}。NVIDIA 與 Apple 付給台積電的金額取自台積電 2025 年報的前兩大客戶${cite(171)}；OpenAI 付給 AMD 的金額是假設值${cite(172)}。`;
  const R=netSim(),ids=[...new Set([...Object.keys(R.loss),...Object.keys(R.eq),...Object.keys(R.gu)])].filter(t=>!R.T.includes(t));
  const rows=ids.map(t=>{const c=CO.find(x=>x.t===t),rv=nRev(t),l1=R.loss1[t]||0,l=R.loss[t]||0,x=c?stressA(c,ST[t].a):null,oi=ST[t]?ST[t].oi:null,d=ST[t]?(ST[t].d||.5):null;return{t,c,rv,l1,l,pct:rv?l/rv:null,eq:R.eq[t]||0,gu:R.gu[t]||0,m:x?x.dRev:null,oiHit:d!=null?l*d:null,oi}}).sort((a,b)=>(b.pct||0)-(a.pct||0)||b.eq+b.gu-a.eq-a.gu);
  window.netRows=rows.map(r=>[r.t,nNm(r.t),+r.l1.toFixed(1),+r.l.toFixed(1),r.pct==null?"":+(r.pct*100).toFixed(0),r.m==null?"":+(r.m*100).toFixed(0),r.oiHit==null?"":+r.oiHit.toFixed(1),+r.eq.toFixed(1),+r.gu.toFixed(1)]);
  window.netEdges=NPAY.map(e=>[nNm(e[0]),nNm(e[1]),e[2],e[3],e[4]]);
  $("#netT").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th><th class="num">第一輪：每年少收</th><th class="num">連鎖後：每年少收</th><th>占最近四季營收</th><th class="num">模型目前的營收跌幅</th><th class="num">換算營業利益減少</th><th class="num">持股減損</th><th class="num">擔保與融資承諾</th></tr></thead><tbody>${rows.map(r=>`<tr data-t="${r.c?r.t:""}"${r.c?"":' style="cursor:default"'}><td><b>${r.t}</b>${r.c?"":' <span class="est rng">非本表</span>'}<div class="imp">${nNm(r.t)}</div></td><td class="num">${r.l1?b1(r.l1):"—"}</td><td class="num">${r.l?"<b>"+b1(r.l)+"</b>":"—"}</td><td>${r.pct==null||!r.l?"—":`<span class="cell" style="min-width:90px"><b>${(r.pct*100).toFixed(0)}%</b><i style="--v:${Math.min(100,r.pct*100)}%"></i></span>`}</td><td class="num">${r.m==null?"—":pc(r.m,0)}${r.m!=null&&r.pct!=null&&r.pct>Math.abs(r.m)+.005?' <span class="est rng">模型較輕</span>':""}</td><td class="num">${r.oiHit&&r.l?b1(-r.oiHit)+(r.oi>0?`<div class="imp">目前 ${b1(r.oi)}</div>`:""):"—"}</td><td class="num">${r.eq?b1(-r.eq):"—"}</td><td class="num">${r.gu?b1(r.gu):"—"}</td></tr>`).join("")}</tbody></table>`;
  const tn=R.T.map(nNm).join(" 與 "),top=rows.filter(r=>r.pct>=.1),lt=rows.filter(r=>r.m!=null&&r.pct!=null&&r.pct>Math.abs(r.m)+.005),tl=rows.reduce((a,r)=>a+r.l,0),te=rows.reduce((a,r)=>a+r.eq,0),tg=rows.reduce((a,r)=>a+r.gu,0),sec=rows.filter(r=>r.l-r.l1>.05);
  $("#netN").innerHTML=`情境：${tn} 有 ${NP.sev}% 的款項付不出來，受害公司把自己營收損失比例的 ${NP.pass}% 轉嫁給下游（少付給自己的供應商）。<br>結果：收款方每年合計少收 <b>${b1(tl)}</b>，持股減損合計 <b>${b1(te)}</b>，被動用的擔保與融資承諾上限 <b>${b1(tg)}</b>。營收損失一成以上的有 ${top.map(r=>r.t+"（"+(r.pct*100).toFixed(0)+"%）").join("、")||"無"}。${sec.length?"被第二輪波及（不是直接收款方、或損失被放大）的有 "+sec.map(r=>r.t+"（+"+b1(r.l-r.l1)+"）").join("、")+"。":"這個情境沒有明顯的第二輪傳導。"}${lt.length?"<b>"+lt.map(r=>r.t).join("、")+"</b> 的損失比例高於壓力測試目前算出的營收跌幅，代表原模型對這幾家偏輕。":""}<br><b>限制：</b>年金額多數是合約總額除以年期，不是當年實際付款；Oracle 的 $60B 自 2027 年才開始；Broadcom 與 AMD 是上限。持股減損用已投入的成本，不是目前的帳面價值（Microsoft、Amazon、Alphabet 持股的帳面價值遠高於成本，實際減損會更大）。擔保是上限，不是預期損失。晶片採購關係沒有數字，所以 NVIDIA 的損失被嚴重低估。要把這個結果算進估值風險，請到「壓力測試參數」區塊勾選「把對手方違約的損失算進估值風險」。`;
  document.querySelectorAll("#netT tbody tr").forEach(tr=>{if(tr.dataset.t)tr.onclick=()=>{sel=tr.dataset.t;render()}})}
function initNet(){const B=$("#netCtl");if(!B)return;const sl=(k,lab,o)=>`<label class="tg" style="display:inline-flex;gap:6px;align-items:center">${lab}<select data-k="${k}" style="background:var(--panel2);color:var(--text);border:1px solid var(--line);border-radius:6px;padding:4px 6px;font:inherit">${o.map(x=>`<option value="${x[0]}"${NP[k]==x[0]?" selected":""}>${x[1]}</option>`).join("")}</select></label>`;
  B.innerHTML=sl("trig","誰付不出來",[["OAI","OpenAI"],["ANT","Anthropic"],["OAI+ANT","OpenAI 與 Anthropic 同時"],["META","Meta 砍掉外租算力與晶片承諾"],["MSFT+META+AMZN+GOOGL+ORCL","五大雲端業者同時砍單"]])+sl("sev","付不出來的比例",[[25,"25%"],[50,"50%"],[100,"100%"]])+sl("pass","轉嫁給下游的強度",[[0,"0%（不傳導）"],[25,"25%"],[50,"50%"],[100,"100%"]]);
  B.querySelectorAll("select").forEach(e=>e.onchange=()=>{NP[e.dataset.k]=e.dataset.k==="trig"?e.value:+e.value;if(MAC.net){_rob=_robU=null;Object.keys(_scc).forEach(k=>delete _scc[k]);render()}else{drawNet();afterRender()}})}
// ===== v32：估值檢視（反向推算與分部加總）=====
function impliedG(ev,n0,r,gT,n){if(!(ev>0&&n0>0))return null;const pv=g=>{let s=0,x=n0;for(let t=1;t<=n;t++){x*=1+g;s+=x/Math.pow(1+r,t)}return s+x*(1+gT)/((r-gT)*Math.pow(1+r,n))};let lo=-.5,hi=1.5;if(pv(hi)<ev)return hi;if(pv(lo)>ev)return lo;for(let i=0;i<60;i++){const m=(lo+hi)/2;pv(m)<ev?lo=m:hi=m}return(lo+hi)/2}
function drawVal2(){if(!$("#rdT"))return;const r=RV.r/100,gT=.03,L=A().map(c=>{const S=ST[c.t],tx=1-(S.tax||.17),mc=c.mc*1000,nc=S.nc||0,ev=mc-nc,n0=S.oi>0?S.oi*tx:null,g=n0?impliedG(ev,n0,r,gT,10):null,x=stressA(c,S.a),na=n0?n0*(1-S.a)*qm(c):null,fl=na!=null?(na+nc)/mc:null,ai=na!=null?ev-na:null,aim=n0&&S.a>.02&&ai!=null?ai/(n0*S.a):null;return{c,S,ev,n0,g,x10:g!=null?Math.pow(1+g,10):null,na,fl,ai,aim,dd:x.dd}});
  const G=L.filter(x=>x.g!=null).sort((a,b)=>b.g-a.g),NG=L.filter(x=>x.g==null);
  window.rdRows=G.map(x=>[x.c.t,x.c.n,gname(x.c),+x.ev.toFixed(0),+x.n0.toFixed(1),+(x.ev/x.n0).toFixed(1),+(x.g*100).toFixed(1),+x.x10.toFixed(1)]);
  $("#rdT").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th><th class="num">企業價值</th><th class="num">稅後營業利益（最近四季）</th><th class="num">現行倍數</th><th>股價隱含的十年獲利年成長率</th><th class="num">十年後獲利須為現在的幾倍</th></tr></thead><tbody>${G.map(x=>`<tr data-t="${x.c.t}" class="${x.c.t===sel?"on":""}"><td><b>${x.c.t}</b>${ctag(x.c)}<div class="imp">${x.c.n}</div></td><td class="num">${b1(x.ev)}</td><td class="num">${b1(x.n0)}</td><td class="num">${(x.ev/x.n0).toFixed(1)}x</td><td><span class="cell" style="min-width:110px"><b>${(x.g*100).toFixed(1)}%</b><i style="--v:${Math.max(0,Math.min(100,x.g*200))}%"></i></span></td><td class="num">${x.x10>=10?"<b>"+x.x10.toFixed(0)+" 倍</b>":x.x10.toFixed(1)+" 倍"}</td></tr>`).join("")}</tbody></table>`;
  const hot=G.filter(x=>x.g>=.25),cold=G.filter(x=>x.g<=.08);
  $("#rdN").innerHTML=`算法：假設稅後營業利益等於可分配現金流，未來十年以固定成長率成長，之後每年成長 3%，折現率 ${RV.r}%；反推讓現值等於目前企業價值的成長率。隱含年成長率 25% 以上的有 ${hot.map(x=>x.c.t+"（"+(x.g*100).toFixed(0)+"%）").join("、")||"無"}；8% 以下的有 ${cold.map(x=>x.c.t).join("、")||"無"}。${NG.length?"目前營業虧損、無法反推的有 "+NG.map(x=>x.c.t).join("、")+"。":""}${G.filter(x=>x.ev/x.n0>=100).length?"<b>注意：</b>"+G.filter(x=>x.ev/x.n0>=100).map(x=>x.c.t).join("、")+" 目前的營業利益很低（現行倍數超過 100 倍），反推出的成長率主要反映獲利基期太小，不宜和其他公司直接比較。":""}這張表回答的是「股價已經預支了多少成長」：隱含成長率越高，成長一旦放慢，跌幅越大。<br><b>限制：</b>稅後營業利益不等於自由現金流，資本支出遠高於折舊的公司（見折舊表）實際現金流更低，隱含成長率因此被低估；折現率對所有公司相同；單一固定成長率是簡化。`;
  const SL=L.filter(x=>x.na!=null).sort((a,b)=>b.fl-a.fl);
  window.sotpRows=SL.map(x=>[x.c.t,x.c.n,gname(x.c),+(x.S.a*100).toFixed(0),+x.na.toFixed(0),+(x.S.nc||0).toFixed(1),+(x.fl*100).toFixed(0),+x.ai.toFixed(0),x.aim==null?"":+x.aim.toFixed(0),+(x.dd*100).toFixed(0)]);
  $("#sotpT").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th><th class="num">AI 曝險</th><th class="num">非 AI 業務估值</th><th class="num">淨現金</th><th>非 AI 加淨現金占市值（下檔支撐）</th><th class="num">市場給 AI 業務的價值</th><th class="num">AI 業務的隱含倍數</th><th class="num">壓力測試的隱含市值變動</th></tr></thead><tbody>${SL.map(x=>`<tr data-t="${x.c.t}" class="${x.c.t===sel?"on":""}"><td><b>${x.c.t}</b>${ctag(x.c)}<div class="imp">${x.c.n}</div></td><td class="num">${(x.S.a*100).toFixed(0)}%</td><td class="num">${b1(x.na)}</td><td class="num">${b1(x.S.nc||0)}</td><td><span class="cell" style="min-width:110px"><b>${(x.fl*100).toFixed(0)}%</b><i style="--v:${Math.max(0,Math.min(100,x.fl*100))}%"></i></span></td><td class="num">${b1(x.ai)}</td><td class="num">${x.aim==null?"—":x.aim>=100?"<b>"+x.aim.toFixed(0)+"x</b>":x.aim.toFixed(0)+"x"}</td><td class="num">${pc(x.dd,0)}</td></tr>`).join("")}</tbody></table>`;
  const lo=SL.filter(x=>x.fl<.25),hi=SL.filter(x=>x.fl>=.6);
  $("#sotpN").innerHTML=`算法：非 AI 業務估值 ＝ 稅後營業利益 ×（1 − AI 曝險）× 谷底倍數（依品質調整）；再加淨現金，除以市值，就是 AI 業務價值歸零時還剩下的比例。剩下六成以上的有 ${hi.map(x=>x.c.t+"（"+(x.fl*100).toFixed(0)+"%）").join("、")||"無"}；剩不到四分之一的有 ${lo.map(x=>x.c.t+"（"+(x.fl*100).toFixed(0)+"%）").join("、")||"無"}。「AI 業務的隱含倍數」是市場給 AI 那一塊獲利的倍數，越高代表越多價值壓在 AI 的成長上。<br><b>限制：</b>這裡假設 AI 與非 AI 業務的利潤率相同，這是最大的簡化；各公司的分部營業利益要逐家讀財報才能換掉，這一版沒有做。非 AI 業務用的是谷底倍數，不是正常時期的倍數，所以是偏保守的下檔估計。`;
  document.querySelectorAll("#rdT tbody tr,#sotpT tbody tr").forEach(tr=>tr.onclick=()=>{sel=tr.dataset.t;render()})}
function drawMac(){if(!$("#macN"))return;const cur=CORE.map(c=>stressA(c,ST[c.t].a)),base=withMAC({rate:0,fx:0,net:0},()=>CORE.map(c=>stressA(c,ST[c.t].a))),av=a=>a.reduce((s,x)=>s+x.vr,0)/a.length,ch=CORE.map((c,i)=>({t:c.t,d:cur[i].vr-base[i].vr,a:base[i].vr,b:cur[i].vr})).filter(x=>Math.abs(x.d)>=.25).sort((p,q)=>Math.abs(q.d)-Math.abs(p.d)),on=MAC.rate||MAC.fx||MAC.net;
  $("#macN").innerHTML=on?`<b>目前疊加：</b>${[MAC.rate?"利率 +"+MAC.rate+" 個百分點":"",MAC.fx?"本幣對美元貶值 "+MAC.fx+"%":"",MAC.net?"對手方違約（"+NP.trig.split("+").map(nNm).join(" 與 ")+" "+NP.sev+"% 付不出來）":""].filter(Boolean).join("、")}。前 20 大的平均估值風險由 ${av(base).toFixed(1)} 變為 <b>${av(cur).toFixed(1)}</b>。變動 0.25 分以上的有 ${ch.length?ch.slice(0,12).map(x=>x.t+"（"+x.a.toFixed(1)+"→"+x.b.toFixed(1)+"）").join("、"):"無"}。整份 Dashboard 的估值風險、矩陣與現金跑道都已改用疊加後的數字；這些設定不會存進情境或分享連結。`:`目前沒有疊加，所有分數與預設相同。<b>算法：</b>利率上升時，把倍數的倒數（盈餘殖利率）加上同樣的百分點，例如 20 倍（5%）在利率 +1 個百分點時變成 16.7 倍。匯率只算換算效果：台積電、ASML、SAP 與台股六家的美元市值依貶值幅度下調。對手方違約：營收跌幅至少等於對手方矩陣算出的比例，並從價值中扣掉持股減損。`}
function initMac(){const B=$("#macCtl");if(!B)return;const sl=(id,lab,o,v)=>`<label class="tg" style="display:inline-flex;gap:6px;align-items:center">${lab}<select id="${id}" style="background:var(--panel2);color:var(--text);border:1px solid var(--line);border-radius:6px;padding:4px 6px;font:inherit">${o.map(x=>`<option value="${x[0]}"${v==x[0]?" selected":""}>${x[1]}</option>`).join("")}</select></label>`;
  B.innerHTML=sl("macRate","利率",[[0,"不變"],[1,"+1 個百分點"],[2,"+2 個百分點"],[3,"+3 個百分點"]],MAC.rate)+sl("macFx","本幣對美元",[[0,"不變"],[10,"貶值 10%"],[20,"貶值 20%"]],MAC.fx)+`<label class="tg" style="display:inline-flex"><input type="checkbox" id="macNet"> 把對手方違約的損失算進估值風險（依對手方矩陣目前的設定）</label>`;
  const go=()=>{MAC={rate:+$("#macRate").value,fx:+$("#macFx").value,net:$("#macNet").checked?1:0};_rob=_robU=null;Object.keys(_scc).forEach(k=>delete _scc[k]);render()};["macRate","macFx","macNet"].forEach(i=>$("#"+i).onchange=go);
  const R=$("#rvCtl");if(R){R.innerHTML=sl("rvR","折現率",[[8,"8%"],[9,"9%"],[10,"10%"],[12,"12%"]],RV.r);$("#rvR").onchange=e=>{RV.r=+e.target.value;drawVal2();afterRender()}}
  const C=$("#rhoCtl");if(C){C.innerHTML=sl("rhoS","參數之間的相關性",[["H","歷史估計（預設）"],[0,"0（互相獨立）"],[.3,"單一因子 0.3"],[.6,"單一因子 0.6"]],RHO);$("#rhoS").onchange=e=>{RHO=e.target.value==="H"?"H":+e.target.value;_rob=null;render()}}}
// 內建情境：[名稱, 設定, 類別, 說明, 依據]。p 的順序同 SPD
const SCB=DATA.SCB;
const SCD=SCB[0][1],_scc={};const MKT_ASOF="";const META=DATA.meta;
function scnOut(s){const k=encS(s)+(typeof useF!=="undefined"&&useF?"f":"");if(_scc[k])return _scc[k];const o={};SPD.forEach((d,i)=>o[d.k]=s.p[i]);
  return _scc[k]=withSP(o,()=>{const X=CORE.map(c=>({c,x:stressA(c,ST[c.t].a)})),mc=CORE.reduce((a,c)=>a+c.mc,0),by=[...X].sort((a,b)=>b.x.vr-a.x.vr||a.x.dd-b.x.dd);
    return{vr:X.reduce((a,r)=>a+r.x.vr,0)/X.length,dd:X.reduce((a,r)=>a+r.c.mc*r.x.dd,0)/mc,hi:X.filter(r=>r.x.vr>=7).length,lo:X.filter(r=>r.x.vr<4).length,top:by.slice(0,3).map(r=>r.c.t),bot:by.slice(-3).reverse().map(r=>r.c.t)}})}
function scnDiff(s){const a=[];if(s.w.join()!==SCD.w.join()){const p=PRE.find(x=>x[1].join()===s.w.join());a.push("權重："+(p?p[0]:s.w.join("／")))}
  SPD.forEach((d,i)=>{if(+s.p[i]!==+SCD.p[i])a.push(d.name.replace(/（.*）/,"").replace(/^AI /,"")+" "+s.p[i]+d.u)});return a}
function drawScn(){const L=lsGet(),box=$("#scnList");if(!box)return;box.innerHTML="";const cur=getS(),ck=encS({...cur,c:3}),same=s=>encS({...s,c:3})===ck,hit=SCB.find(b=>same(b[1])),mine=L.find(b=>same(b.s));
  const rows=[...(hit?[]:[[mine?"★ "+mine.n.replace(/[<>&]/g,""):"目前的自訂情境",{...cur,c:3},"目前","由滑桿或權重調整而來，還不是內建情境。","",true]]),...SCB].map(b=>({b,o:scnOut(b[1]),d:scnDiff(b[1]),on:b[5]||same(b[1])})),base=scnOut(SCD);
  window.scnRows=rows.map(r=>[r.b[0],r.b[2],r.b[1].w.join("／"),r.b[1].p.join("／"),r.d.join("、")||"（預設）",+r.o.vr.toFixed(1),+(r.o.dd*100).toFixed(0),r.o.hi,r.o.lo,r.o.top.join("、"),r.o.bot.join("、"),r.b[3],r.b[4]]);
  $("#scnT").innerHTML=`<table style="min-width:0"><thead><tr><th>情境</th><th>與預設不同的設定</th><th>前 20 大平均估值風險</th><th>市值加權隱含市值變動</th><th class="num">7 分以上／低於 4 分</th><th>估值風險最高三家</th><th>最低三家</th></tr></thead><tbody>${rows.map((r,i)=>`<tr data-i="${i}" class="${r.on?"on":""}"${r.b[5]?' style="cursor:default"':""}><td><b>${r.b[0]}</b><span class="est rng">${r.b[2]}</span>${r.on?'<span class="est" style="border-color:var(--acc);color:var(--acc)">使用中</span>':""}<div class="imp">${r.b[3]}</div>${r.b[4]?`<div class="imp">依據：${r.b[4]}</div>`:""}</td><td>${r.d.length?r.d.map(x=>`<span class="tk" style="cursor:inherit;font-weight:400">${x}</span>`).join(""):'<span class="imp">—</span>'}</td><td><span class="cell" style="min-width:96px"><b>${r.o.vr.toFixed(1)}</b><i style="--v:${r.o.vr*10}%"></i></span><div class="imp">${Math.abs(r.o.vr-base.vr)<.05?"":"比預設 "+(r.o.vr>base.vr?"+":"−")+Math.abs(r.o.vr-base.vr).toFixed(1)}</div></td><td><span class="cell" style="min-width:96px"><b>${pc(r.o.dd,0)}</b><i style="--v:${Math.min(100,-r.o.dd*100)}%"></i></span></td><td class="num">${r.o.hi}／${r.o.lo}</td><td class="imp">${r.o.top.join("、")}</td><td class="imp">${r.o.bot.join("、")}</td></tr>`).join("")}</tbody></table>`;
  document.querySelectorAll("#scnT tbody tr").forEach(tr=>{const r=rows[+tr.dataset.i];if(!r.b[5])tr.onclick=()=>{setS({...r.b[1],c:cur.c});scMsg("已套用「"+r.b[0]+"」")}});
  const S=rows.filter(r=>!r.b[5]),mn=[...S].sort((a,b)=>a.o.vr-b.o.vr)[0],mx=[...S].sort((a,b)=>b.o.vr-a.o.vr)[0],cnt={};S.forEach(r=>r.o.top.forEach(t=>cnt[t]=(cnt[t]||0)+1));const always=Object.keys(cnt).filter(t=>cnt[t]>=S.length-1),hist=S.filter(r=>r.b[2]==="歷史類比");
  $("#scnN").innerHTML=`點任一列就會套用（對照組的顯示設定不變）。${S.length} 個內建情境裡，前 20 大的平均估值風險從 <b>${mn.o.vr.toFixed(1)}</b>（${mn.b[0]}）到 <b>${mx.o.vr.toFixed(1)}</b>（${mx.b[0]}）；三個歷史類比是 ${hist.map(r=>r.b[0].split("：")[0]+" "+r.o.vr.toFixed(1)).join("、")}，預設情境是 ${base.vr.toFixed(1)}。${always.length?"幾乎每個情境都排在估值風險前三名的是 <b>"+always.join("、")+"</b>，這幾家的結論不靠情境設定。":"沒有哪一家在每個情境都排前三名。"}`;
  L.forEach((b,i)=>{const w=el("span");w.className="scv";const k=el("button","★ "+b.n.replace(/[<>&]/g,""));if(same(b.s))k.className="act";k.onclick=()=>{setS(b.s);scMsg("已套用「"+b.n+"」")};const d=el("button","✕");d.title="刪除「"+b.n+"」";d.setAttribute("aria-label","刪除 "+b.n);d.onclick=()=>{const a=lsGet();a.splice(i,1);lsSet(a);drawScn()};w.append(k,d);box.append(w)});
  if(!L.length)box.innerHTML='<span class="imp">還沒有自己儲存的情境。</span>';
  const df=scnDiff(cur);$("#scnNow").innerHTML="<b>目前情境：</b>"+(hit?hit[0]:mine?"★ "+mine.n.replace(/[<>&]/g,""):"自訂")+(df.length&&!(hit&&hit===SCB[0])?"｜與預設不同："+df.join("、"):"｜全部是預設值")+"｜軟體對照組"+(showCtl?"顯示":"隱藏")+"、台股對照組"+(showTw?"顯示":"隱藏")}
function initScn(){
  $("#scnSave").onclick=()=>{const n=($("#scnName").value||"").trim()||("情境 "+new Date().toLocaleString("zh-TW",{hour12:false}));const a=lsGet().filter(x=>x.n!==n);a.push({n,s:getS()});if(a.length>20)a.shift();scMsg(lsSet(a)?"已儲存在這個瀏覽器：「"+n+"」":"這個瀏覽器不允許儲存，請改用匯出 JSON");$("#scnName").value="";drawScn()};
  $("#scnLink").onclick=()=>{const u=shareURL(),ok=()=>scMsg(location.protocol==="file:"?"已複製。這是本機檔案路徑，只有同一台電腦能開；要傳給別人請先把檔案放上網站，或改用匯出 JSON":"已複製分享連結"),fb=()=>{const t=document.createElement("textarea");t.value=u;document.body.append(t);t.select();try{document.execCommand("copy");ok()}catch(e){scMsg("無法自動複製，請手動複製："+u)}t.remove()};
    try{history.replaceState(null,"","#s="+encS(getS())+"&t="+sel)}catch(e){}
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(u).then(ok,fb);else fb()};
  $("#scnExp").onclick=()=>{const b=new Blob([JSON.stringify({app:"AI_Bubble_Survival",v:9,current:getS(),saved:lsGet()},null,1)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="AI泡沫生存力_情境.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
  $("#scnImp").onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const o=JSON.parse(r.result);if(Array.isArray(o.saved)){const a=lsGet();o.saved.forEach(x=>{if(x&&x.n&&x.s&&x.s.w&&x.s.p&&!a.some(y=>y.n===x.n))a.push({n:String(x.n).slice(0,30),s:x.s})});lsSet(a.slice(-20))}if(o.current)setS(o.current);drawScn();scMsg("已匯入")}catch(err){scMsg("檔案格式不符，沒有匯入")}e.target.value=""};r.readAsText(f)};
  const ap=()=>{const h=location.hash;if(!/^#s=/.test(h))return false;const s=decS(h),t=/[&]t=([A-Z0-9]+)/.exec(h);if(s)setS(s,true);if(t&&CO.some(c=>c.t===t[1])){sel=t[1];if(!A().includes(CO.find(c=>c.t===sel))){showCtl=showTw=true;$("#ctlChk").checked=$("#twChk").checked=true}}return !!(s||t)};
  const had=ap();addEventListener("hashchange",()=>{if(ap()){render();openDetail()}});
  document.addEventListener("click",e=>{const a=e.target.closest("a.xl");if(a){e.preventDefault();sel=a.dataset.t;if(!A().includes(CO.find(c=>c.t===sel))){showCtl=showTw=true;$("#ctlChk").checked=$("#twChk").checked=true;drawFilters()}render();openDetail(true)}});
  return had}
function openDetail(scroll){if(matchMedia("(max-width:760px)").matches)document.body.classList.add("dopen");else if(scroll){const d=$("#detail");if(d)d.scrollIntoView({block:"nearest",behavior:"smooth"})}}
function render(){
  const ranked=[...A()].sort((a,b)=>score(b)-score(a));if(!A().includes(CO.find(c=>c.t===sel)))sel="AAPL";
  const R=$("#rank");R.innerHTML="";
  let rkN=0;ranked.forEach((c,i)=>{
    const sc=score(c),r=el("div");if(!c.grp)rkN++;r.className="row"+(c.t===sel?" on":"")+(c.grp?" ctlrow":"");
    r.innerHTML=`<span class="n">${c.grp?"—":rkN}</span><span class="nm"><b>${c.t}</b>${ctag(c)}<small>${c.n}</small></span>
      <span class="bar"><u style="width:${sc*8.6}%"></u><em style="left:${sc*8.6}%">${sc.toFixed(2)}</em></span><span class="tier">${chip(c.tier)}</span>`;
    r.onclick=()=>{sel=c.t;render();void 0};
    bindTip(r,`<b>${c.n}</b>｜${c.role}<br>總分 ${sc.toFixed(2)}・市值 ${fmtMc(c.mc)}<br>${DIMS.map((d,j)=>d.name+" "+c.s[j]).join("・")}`);
    R.append(r);
  });
  // table
  const cols=[["t","公司"],["mc","市值","num"],["pe","本益比","num"],...DIMS.map((d,i)=>["d"+i,d.name]),["score","韌性總分","num"],["vr","估值風險","num"],["rw","結論穩定度"],["imp","營收衝擊"],["tier","生存型態"]];
  $("#tbl thead").innerHTML="<tr>"+cols.map(c=>`<th class="${c[2]||""}" data-k="${c[0]}" style="cursor:pointer">${c[1]}${sortK===c[0]?(sortDir<0?" ▾":" ▴"):""}</th>`).join("")+"</tr>";
  document.querySelectorAll("#tbl th").forEach(th=>th.onclick=()=>{const k=th.dataset.k;if(sortK===k)sortDir*=-1;else{sortK=k;sortDir=(k==="t"||k==="tier")?1:-1}render()});
  const val=(c,k)=>k==="score"?score(c):k==="vr"?stress(c).vr:k==="rw"?robust()[c.t].p90-robust()[c.t].p10:k==="mc"?c.mc:k==="tier"?c.tier:k==="t"?c.t:k==="pe"?(parseFloat(c.pe)||0):k==="imp"?["低","低（營收）","中低","中","中高","高","極高"].indexOf(c.imp):c.s[+k.slice(1)];
  const rows=A().filter(c=>(!flt||c.tier===flt)&&(!qry||(c.t+c.n+c.role).toLowerCase().includes(qry))).sort((a,b)=>{const x=val(a,sortK),y=val(b,sortK);return (x>y?1:x<y?-1:0)*sortDir});
  const B=$("#tbl tbody");B.innerHTML="";
  rows.forEach(c=>{
    const tr=el("tr");if(c.t===sel)tr.className="on";
    tr.innerHTML=`<td><b>${c.t}</b>${ctag(c)}<div class="imp">${c.n}</div></td><td class="num">${fmtMc(c.mc)}</td><td class="num">${c.pe}</td>`+
      c.s.map(v=>`<td><span class="cell"><b>${v}</b><i style="--v:${v*10}%"></i></span></td>`).join("")+
      `<td class="num"><b>${score(c).toFixed(2)}</b></td><td class="num">${vrCell(c)}</td><td>${stabCell(c)}</td><td class="imp">${c.imp}</td><td>${chip(c.tier)}</td>`;
    tr.onclick=()=>{sel=c.t;render();void 0};
    B.append(tr);
  });
  if(!rows.length)B.innerHTML='<tr><td colspan="14" class="imp">沒有符合條件的公司。</td></tr>';
  drawScatter();drawStress();drawGroup();drawHist();drawScn();drawWarn();drawTw();drawSens();drawDist();drawRho();drawFs();drawCash();drawNet();drawVal2();drawMac();afterRender();
  // detail
  const c=CO.find(x=>x.t===sel),rk=ranked.filter(x=>!x.grp).findIndex(x=>x.t===sel)+1;
  $("#detail").innerHTML=`<button class="dclose" type="button">✕ 關閉</button><div class="bx"><span class="hint">公司明細・資料輸出</span>${["JSON","Markdown","PNG"].map(f=>`<button class="btn" type="button" data-dx="${f}">${f}</button>`).join("")}</div><div class="toolbar" style="margin-bottom:0"><div><h3>${c.n}（${c.t}）${ctag(c)}</h3><p class="sub">${c.role}・市值 ${fmtMc(c.mc)}・本益比 ${c.pe}</p></div>
    <div>${chip(c.tier)}<div class="fine">總分 ${score(c).toFixed(2)}／10・${c.grp?gname(c)+"（不列入名次）":"第 "+rk+" 名"}・破裂情境營收衝擊：${c.imp}</div><div class="fine">估值風險 ${stress(c).vr.toFixed(1)}／10・${vrRead(c).txt}（範圍 ${robust()[c.t].p10.toFixed(1)}–${robust()[c.t].p90.toFixed(1)}）</div></div></div>
    <div class="two"><div><div class="lbl">關鍵事實</div><ul>${c.f.map(x=>`<li>${x[0]}${cite(x[1])}</li>`).join("")}</ul>
    <div class="lbl" style="margin-top:14px">推論</div><ul>${c.l.map(x=>`<li>${x}</li>`).join("")}</ul></div>
    <div><div class="lbl">六構面分數</div>${DIMS.map((d,i)=>`<div class="drow"><span>${d.name}</span><span class="bar"><u style="width:${c.s[i]*10}%"></u></span><span>${c.s[i]}</span></div>`).join("")}
    <p class="fine" style="margin-top:12px">${TIERS[c.tier].name}：${TIERS[c.tier].desc}</p>
    ${vrBlock(c)}${ecoBlock(c)}<div class="lbl" style="margin-top:14px">壓力測試（目前情境）</div>${(()=>{const x=stress(c),S=ST[c.t];return `<ul><li>AI 曝險 ${S.hi>S.lo?p0(S.lo)+"–"+p0(S.hi)+"，基準 "+p0(S.a):p0(S.a)}（${S.an}）${x.ddLo!=null?"；隱含市值變動區間 "+pc(x.ddLo,0)+" ～ "+pc(x.ddHi,0):""}</li><li>獲利口徑：${S.ob}</li><li>減量利潤率 ${S.d}${S.dn?"（"+S.dn+"）":""} → 加計成本僵固後 ${x.dE.toFixed(S.d<.1?3:2)}${S.nr?"（代工廠成本以材料為主，不加計）":""}</li>${S.wc?`<li>營運資金（${S.wc[4]}）：應收帳款 NT$${S.wc[0]}B、存貨 NT$${S.wc[1]}B，合計是現金與短期投資 NT$${S.wc[2]}B 的 ${((S.wc[0]+S.wc[1])/S.wc[2]).toFixed(1)} 倍；短期借款 NT$${S.wc[3]}B</li>`:""}<li>谷底倍數 ${x.mult.toFixed(1)}x；只算第一輪時隱含市值變動 ${pc(x.dd1,0)}，資金壓力折減 ${(x.hair*100).toFixed(0)}%</li>${S.hc?`<li>營收跌幅用歷史循環：${S.hc.cy.map(v=>v[0]+" "+v[1]+"%").join("、")}</li>`:""}<li>營收 ${pc(x.dRev)}；營業利益 ${x.dOI==null?"基準為虧損":x.oiS<=0?"轉為虧損":pc(x.dOI)}</li><li>最近四季營收 $${S.r}B、營業利益 $${S.oi}B（${S.per}）</li><li>${S.nc==null?"淨現金："+S.ncn:(S.nc>=0?"淨現金":"淨負債")+" $"+Math.abs(S.nc)+"B："+S.ncn}</li><li>企業價值倍數 ${mx(x.baseM)} → 壓力後 ${mx(x.strM)}</li><li>隱含市值變動 ${pc(x.dd)}；估值風險 ${x.vr.toFixed(1)}／10</li></ul>`})()}</div></div>`;
}
function drawFilters(){const F=$("#filters");F.innerHTML="";[["全部（"+A().length+"）",0],...[1,2,3,4].map(t=>[TIERS[t].name+"（"+A().filter(c=>c.tier===t).length+"）",t])].forEach(x=>{const b=el("button",x[0]);if(flt===x[1])b.className="act";b.onclick=()=>{flt=x[1];drawFilters();render()};F.append(b)})}
drawFilters();
$("#q").oninput=e=>{qry=e.target.value.trim().toLowerCase();render()};

function scat(id,P,o){
  const Wd=1100,H=470,L=58,R=30,T=34,Bm=46,pw=Wd-L-R,ph=H-T-Bm,X=v=>L+v/10.5*pw,Y=v=>T+ph-v/10.5*ph;
  const col={1:"var(--good)",2:"var(--warn)",3:"var(--serious)",4:"var(--crit)"};
  let h=`<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${o.aria}">`;
  for(let v=0;v<=10;v+=2){h+=`<line x1="${X(v)}" y1="${T}" x2="${X(v)}" y2="${T+ph}" stroke="var(--line)"/><line x1="${L}" y1="${Y(v)}" x2="${L+pw}" y2="${Y(v)}" stroke="var(--line)"/><text class="ax" x="${X(v)}" y="${T+ph+18}" text-anchor="middle">${v}</text><text class="ax" x="${L-10}" y="${Y(v)+4}" text-anchor="end">${v}</text>`}
  h+=`<line x1="${X(o.mx)}" y1="${T}" x2="${X(o.mx)}" y2="${T+ph}" stroke="var(--text3)" stroke-dasharray="4 4"/><line x1="${L}" y1="${Y(o.my)}" x2="${L+pw}" y2="${Y(o.my)}" stroke="var(--text3)" stroke-dasharray="4 4"/>`;
  h+=`<text class="q" x="${L+8}" y="${T-10}">${o.q[0]}</text><text class="q" x="${L+pw-8}" y="${T-10}" text-anchor="end">${o.q[1]}</text><text class="q" x="${L+8}" y="${T+ph-8}">${o.q[2]}</text><text class="q" x="${L+pw-8}" y="${T+ph-8}" text-anchor="end">${o.q[3]}</text>`;
  h+=`<text class="ax" x="${L+pw/2}" y="${H-6}" text-anchor="middle">${o.xl}</text><text class="ax" transform="rotate(-90 14 ${T+ph/2})" x="14" y="${T+ph/2}" text-anchor="middle">${o.yl}</text>`;
  const dup={};P=P.map(p=>{const k=p.x.toFixed(2)+"|"+p.y.toFixed(2),n=dup[k]=(dup[k]||0)+1;return n>1?{...p,x:p.x-(n-1)*0.16}:p});   // 完全重疊的點向左錯開
  if(o.rng)P.forEach(p=>{if(p.lo==null)return;const on=p.c.t===sel;h+=`<line x1="${X(p.x)}" y1="${Y(p.hi)}" x2="${X(p.x)}" y2="${Y(p.lo)}" stroke="${on?"var(--acc)":"var(--muted)"}" stroke-width="${on?3:2}" opacity="${on?.9:.38}" stroke-linecap="round"/>`});
  const tw=t=>t.length*8.2, mk=P.map(p=>({t:p.c.t,x1:X(p.x)-9,x2:X(p.x)+9,y1:Y(p.y)-9,y2:Y(p.y)+9})), placed=[];
  const CAND=[[0,0],[1,0],[0,-13],[0,13],[1,-13],[1,13],[0,-26],[0,26],[1,-26],[1,26],[0,-39],[0,39]];
  [...P].sort((a,b)=>b.y-a.y).forEach(p=>{const c=p.c,x=X(p.x),y=Y(p.y),f=col[c.tier],on=c.t===sel,w=tw(c.t),edge=p.x>=9.6;
    const box=(L,dy)=>{const x1=L?x-13-w:x+13;return{x1,x2:x1+w,y1:y+dy-9,y2:y+dy+6}}, hit=b=>placed.some(q=>b.x1<q.x2+3&&b.x2>q.x1-3&&b.y1<q.y2&&b.y2>q.y1)||mk.some(q=>q.t!==c.t&&b.x1<q.x2&&b.x2>q.x1&&b.y1<q.y2&&b.y2>q.y1)||b.x2>L+pw+R-2||b.x1<L;
    let pick=CAND.map(([l,dy])=>[edge?1:l,dy]).find(([l,dy])=>!hit(box(l,dy)))||[edge?1:0,0];
    const left=!!pick[0], ly=y+4+pick[1]; placed.push(box(pick[0],pick[1]));
    const hol=c.grp?`fill="var(--panel)" stroke="${f}" stroke-width="2.5"`:`fill="${f}"`;
    const m=c.tier===1?`<circle r="6" ${hol}/>`:c.tier===2?`<path d="M0-7.5L7 5.5H-7Z" ${hol}/>`:c.tier===3?`<path d="M0-7.5L7.5 0 0 7.5-7.5 0Z" ${hol}/>`:`<path d="M-6-6L6 6M6-6L-6 6" stroke="${f}" stroke-width="3.5" stroke-linecap="round"/>`;
    const off=ly-(y+4), lead=Math.abs(off)>6?`<line x1="0" y1="0" x2="${left?-11:11}" y2="${off}" stroke="var(--muted)" stroke-width="1"/>`:"";
    h+=`<g class="pt" data-t="${c.t}" transform="translate(${x} ${y})"><circle r="15" fill="transparent"/>${lead}${on?'<circle r="12" fill="none" stroke="var(--acc)" stroke-width="2"/>':''}<g ${c.grp?"":`stroke="var(--surface)" stroke-width="${c.tier===4?0:1.5}"`}>${m}</g><text x="${left?-13:13}" y="${ly-y}" text-anchor="${left?'end':'start'}" font-size="12.5" font-weight="${on?700:600}">${c.t}</text></g>`});
  $(id).innerHTML=h+"</svg>";
  document.querySelectorAll(id+" .pt").forEach(g=>{const c=CO.find(x=>x.t===g.dataset.t);bindTip(g,o.tip(c));g.onclick=()=>{sel=c.t;render()}})}
function drawScatter(){
  scat("#scatter",A().map(c=>({c,x:c.s[0],y:(c.s[1]+c.s[2])/2})),{aria:"定位矩陣散布圖",mx:5.5,my:5.5,q:["財務安全，但營收押在 AI","本業穩、財務也穩：避風港","雙重曝險","本業穩，但槓桿與承諾拉太緊"],xl:"非 AI 現金流 →（越高越不靠 AI 營收）",yl:"財務餘裕 →（資產負債表與承諾彈性平均）",
    tip:c=>`<b>${c.n}</b>｜${TIERS[c.tier].name}<br>非 AI 現金流 ${c.s[0]}・資產負債表 ${c.s[1]}・承諾彈性 ${c.s[2]}<br>韌性總分 ${score(c).toFixed(2)}`});
  scat("#scatter2",A().map(c=>({c,x:score(c),y:stress(c).vr,lo:robust()[c.t].p10,hi:robust()[c.t].p90})),{rng:showRng,aria:"存續韌性與估值風險散布圖",mx:6.5,my:5,q:["公司脆弱，股價也貴：雙殺","公司穩，但股價貴","公司脆弱，但市場已部分反映","公司穩，估值也不高"],xl:"存續韌性總分 →（越高越可能活得好）",yl:"估值風險分數 →（越高代表隱含跌幅越大）",
    tip:c=>{const x=stress(c);return `<b>${c.n}</b>｜${TIERS[c.tier].name}<br>韌性 ${score(c).toFixed(2)}・估值風險 ${x.vr.toFixed(1)}<br>300 組參數下的範圍 ${robust()[c.t].p10.toFixed(1)}–${robust()[c.t].p90.toFixed(1)}（${vrRead(c).txt}）<br>隱含市值變動 ${pc(x.dd)}・倍數 ${mx(x.baseM)} → ${mx(x.strM)}`}});drawVrMx()}

const p0=v=>(v>0&&v<.095?(v*100).toFixed(1):Math.round(v*100))+"%",AK={d:"",r:'<span class="est rng">區間</span>',n:'<span class="est rng">未揭露</span>',e:'<span class="est">估</span>'};
function drawStress(){
  const cols=["公司","AI 曝險","類型","最近四季營收／營業利益","淨現金（負債）","營收變動","營業利益變動","現行倍數","壓力後倍數","隱含市值變動","估值風險"];const fB=v=>(v<0?"−":"")+"$"+Math.abs(v).toFixed(Math.abs(v)<10?1:0)+"B";
  $("#stbl thead").innerHTML="<tr>"+cols.map((c,i)=>`<th class="${i===7||i===8?"num":""}">${c}</th>`).join("")+"</tr>";
  const B=$("#stbl tbody");B.innerHTML="";
  [...A()].sort((a,b)=>stress(b).vr-stress(a).vr||stress(a).dd-stress(b).dd).forEach(c=>{const S=ST[c.t],x=stress(c),tr=el("tr");if(c.t===sel)tr.className="on";
    const bar=(v,txt)=>`<span class="cell" style="min-width:96px"><b>${txt}</b><i style="--v:${Math.min(100,Math.abs(v)*100)}%"></i></span>`;
    tr.innerHTML=`<td><b>${c.t}</b>${ctag(c)}<div class="imp">${c.n}</div></td>
      <td><b>${S.hi>S.lo?p0(S.lo)+"–"+p0(S.hi):p0(S.a)}</b>${AK[S.ak]}${S.hi>S.lo?`<div class="imp">基準取中點 ${p0(S.a)}</div>`:""}<div class="imp">${S.an}${S.as.map(cite).join("")}</div></td>
      <td class="imp">${S.ty==="C"?"資本支出鏈":"使用量"}${S.hc?`<div class="imp">歷史循環校準<br>中位 −${p0(S.hc.med)}／最嚴重 −${p0(S.hc.worst)}${S.hc.src.map(cite).join("")}</div>`:""}</td>
      <td><b>${fB(S.r)}</b>／<b>${fB(S.oi)}</b>${S.e2?'<span class="est">含估算</span>':""}<div class="imp">${S.ob}</div><div class="imp">${S.per}${S.nofs?"":` <a href="${FSU(c.t)}" target="_blank" rel="noopener" title="Stock Titan 依 SEC 申報整理的財報頁">↗</a>`}</div></td>
      <td title="${S.ncn}">${S.nc==null?'<span class="imp">未調整</span>':`<b>${S.nc>=0?"":"−"}$${Math.abs(S.nc).toFixed(Math.abs(S.nc)<10?1:0)}B</b><div class="imp">${S.nc>=0?"淨現金":"淨負債"}・占市值 ${(Math.abs(S.nc)/(c.mc*10)).toFixed(Math.abs(S.nc)/(c.mc*10)<10?1:0)}%</div>`}</td>
      <td>${bar(x.dRev,pc(x.dRev))}</td>
      <td>${x.dOI==null?'<span class="imp">基準為虧損</span>':x.oiS<=0?bar(1,"轉為虧損"):bar(x.dOI,pc(x.dOI))}</td>
      <td class="num">${mx(x.baseM)}</td><td class="num">${mx(x.strM)}<div class="imp">谷底 ${x.mult.toFixed(1)}x</div></td>
      <td>${x.dd>=0?`<span class="cell" style="min-width:96px"><b class="up">${pc(x.dd)}</b><i style="--v:0%"></i></span>`:bar(x.dd,pc(x.dd))}${x.meth==="S"?'<div class="imp">營收法</div>':""}${x.ddLo!=null?`<div class="imp" title="${S.hc?"歷史循環取中位數與最嚴重一次時的隱含市值變動":"AI 曝險取下限與上限時的隱含市值變動"}">${S.hc?"循環區間 ":"區間 "}${pc(x.ddLo,0)} ～ ${pc(x.ddHi,0)}${x.mix?"（跨算法）":""}</div>`:""}${Math.abs(x.dd-x.dd1)>.0005?`<div class="imp" title="只算第一輪時為 ${pc(x.dd1,0)}">第二輪 ${((x.dd-x.dd1)*100).toFixed(0).replace("-","−")} 個百分點</div>`:""}</td>
      <td class="num">${vrCell(c,1)}</td>`;
    tr.onclick=()=>{sel=c.t;render()};B.append(tr)});
  // capex
  const C=$("#capex");C.innerHTML="";
  CX.map(k=>{const c=CO.find(x=>x.t===k[0]),S=ST[k[0]],x=stress(c),ocfS=k[1]+(x.oiS-S.oi)/4*k[3];return{k,c,base:Math.max(0,1-k[1]/k[2]),cut:Math.max(0,Math.min(1,1-ocfS/k[2]))}})
   .sort((a,b)=>b.cut-a.cut).forEach(o=>{const d=el("div");d.className="cx";
    d.innerHTML=`<span><b>${o.c.t}</b> <small>${o.c.n}</small></span><span class="bar"><u style="width:${o.cut*86}%"></u><em style="left:${o.cut*86}%">${o.cut<=0?"不需削減":"需砍 "+(o.cut*100).toFixed(0)+"%"}</em></span><small>營業現金流 $${o.k[1]}B／資本支出 $${o.k[2]}B（${o.k[4]}）${cite(o.k[5])}<br>不計衝擊時：${o.base<=0?"已為正":"需砍 "+(o.base*100).toFixed(0)+"%"}</small>`;
    bindTip(d,`<b>${o.c.n}</b><br>壓力後要讓自由現金流打平，資本支出需削減 ${(o.cut*100).toFixed(0)}%`);C.append(d)});
  const a=stress(CO.find(c=>c.t==="ANT"));
  $("#antnote").innerHTML=`Anthropic 不以資本支出衡量，壓力來自算力合約：未來 12 個月到期 $70.7B${cite(9)}，對照壓力後最近四季營收約 $${a.rS.toFixed(0)}B；緩衝是 6 月底現金與短期投資 $131.7B${cite(10)} 加上 IPO 募得的 $81.3B${cite(11)}（兩者時點不同，僅供量級參考）。Oracle 的營業現金流含客戶預付款，實際缺口比圖上大。NVIDIA、Broadcom、Palantir 等輕資本公司不在此圖。`;
}
// 2000 年回測：s＝[非泡沫現金流,資產負債表,承諾彈性,客戶分散度,產業地位,需求黏著度]；o＝1 存活且營收跌幅 <30%、2 營收跌幅 ≥30% 或大規模重整、3 破產
const HB=DATA.HB;
const HO={1:["t1","✓","存活，營收跌幅小於三成"],2:["t2","▲","存活，但營收腰斬或重整"],3:["t4","✕","破產或清算"]};
const HV=DATA.HV;
function drawHist2(){
  window.hvRows=HV.map(v=>{const m=20*qf(v[4]);return [v[0],v[1],v[2],+((v[2]/v[1]-1)*100).toFixed(0),v[3],+m.toFixed(1),+(m-v[2]).toFixed(1)]});
  $("#histV").innerHTML=`<table><thead><tr><th>公司</th><th class="num">2000/3 預估本益比</th><th class="num">2002/10 預估本益比</th><th class="num">只靠倍數收縮的跌幅</th><th class="num">實際股價跌幅（約）</th><th class="num">模型的品質調整倍數</th><th class="num">與實際谷底倍數的差</th></tr></thead><tbody>${window.hvRows.map(r=>`<tr><td><b>${r[0]}</b></td><td class="num">${r[1]}x</td><td class="num">${r[2]}x</td><td class="num">${r[3]}%</td><td class="num">${r[4]}%</td><td class="num">${r[5]}x</td><td class="num">${r[6]>0?"+":""}${r[6]}</td></tr>`).join("")}</tbody></table>`;
  const CY=["MU","AMAT","LRCX","ASML"];window.hcRows=[];
  $("#histC").innerHTML=`<table><thead><tr><th>公司</th><th>歷次循環的營收高點到谷底</th><th class="num">中位數</th><th class="num">最嚴重</th><th class="num">採用的減量利潤率</th><th>依據</th></tr></thead><tbody>${CY.map(t=>{const S=ST[t],h=S.hc,c=CO.find(x=>x.t===t);window.hcRows.push([t,c.n,h.cy.map(v=>v[0]+" "+v[1]+"%").join("；"),-h.med*100,-h.worst*100,S.d,h.dn]);return `<tr><td><b>${t}</b><div class="imp">${c.n}</div></td><td>${h.cy.map(v=>v[0]+" <b>"+v[1]+"%</b>").join("、")}${h.src.map(cite).join("")}</td><td class="num">−${p0(h.med)}</td><td class="num">−${p0(h.worst)}</td><td class="num">${S.d}</td><td class="imp">${h.dn}</td></tr>`}).join("")}</tbody></table>`;
}
// 評分邏輯檢驗
const conc=(f,three)=>{let ok=0,t=0;for(const a of HB)for(const b of HB){if(three?a.o>b.o:(a.o===3&&b.o!==3)){t++;const x=f(a),y=f(b);ok+=x<y?1:x===y?.5:0}}return ok/t};
const wsc=w=>{const t=w.reduce((a,b)=>a+b,0)||1;return h=>h.s.reduce((a,v,i)=>a+v*w[i],0)/t};
let _best=null;function bestW(){if(_best)return _best;const D=[25,25,15,10,10,15];let bv=-1,bd=1e9,bw=null;const w=[0,0,0,0,0,0];
  (function rec(i,left){if(i===5){w[5]=left;const v=conc(wsc(w),true),d=w.reduce((a,x,k)=>a+Math.abs(x-D[k]),0);if(v>bv+1e-9||(Math.abs(v-bv)<1e-9&&d<bd)){bv=v;bd=d;bw=[...w]}return}for(let x=0;x<=Math.min(50,left);x+=5){w[i]=x;rec(i+1,left-x)}})(0,100);return _best={w:bw,v:bv}}
function noise(w,n){let s=12345;const rnd=()=>(s=(s*1103515245+12345)%2147483648)/2147483648,out=[];const keep=HB.map(h=>[...h.s]);
  for(let k=0;k<n;k++){HB.forEach((h,i)=>h.s=keep[i].map(v=>Math.max(0,Math.min(10,v+Math.floor(rnd()*3)-1))));out.push(conc(wsc(w),true))}HB.forEach((h,i)=>h.s=keep[i]);out.sort((a,b)=>a-b);return{mean:out.reduce((a,b)=>a+b,0)/n,p5:out[Math.floor(n*.05)],min:out[0]}}
const Y22=DATA.Y22;
const spear=(a,b)=>{const rk=v=>{const o=v.map((x,i)=>[x,i]).sort((p,q)=>p[0]-q[0]),r=[];o.forEach((p,i)=>r[p[1]]=i);return r},x=rk(a),y=rk(b),n=a.length;return 1-6*x.reduce((s,v,i)=>s+(v-y[i])**2,0)/(n*(n*n-1))};
function drawVal(){
  const pct=v=>(v*100).toFixed(0)+"%",dims=DIMS.map((d,i)=>[d.name,conc(h=>h.s[i],true),conc(h=>h.s[i],false)]),B=bestW();
  const sets=[["目前權重（"+W.join("／")+"）",W],["六構面均等",[1,1,1,1,1,1]],...PRE.map(p=>[p[0],p[1]]),["樣本內最佳（"+B.w.join("／")+"）",B.w]].map(s=>[s[0],conc(wsc(s[1]),true),conc(wsc(s[1]),false)]);
  const nz=noise(W,400);window.valRows=[...dims.map(d=>["單一構面",d[0],+(d[1]*100).toFixed(1),+(d[2]*100).toFixed(1)]),...sets.map(d=>["權重組合",d[0],+(d[1]*100).toFixed(1),+(d[2]*100).toFixed(1)])];
  const bar=v=>`<span class="cell" style="min-width:120px"><b>${pct(v)}</b><i style="--v:${Math.max(0,(v-.5)*200)}%"></i></span>`;
  $("#valT").innerHTML=`<table style="min-width:0"><thead><tr><th>類別</th><th>項目</th><th>三級結果排序一致度</th><th>破產與否區分度</th></tr></thead><tbody>${dims.map(d=>`<tr style="cursor:default"><td class="imp">單一構面</td><td>${d[0]}</td><td>${bar(d[1])}</td><td>${bar(d[2])}</td></tr>`).join("")}${sets.map((d,i)=>`<tr style="cursor:default${i===0?";font-weight:600":""}"><td class="imp">權重組合</td><td>${d[0]}</td><td>${bar(d[1])}</td><td>${bar(d[2])}</td></tr>`).join("")}</tbody></table>`;
  const sd=[...dims].sort((a,b)=>b[1]-a[1]),cur=sets[0][1];
  $("#valN").innerHTML=`長條從 50% 起算，50% 等於亂猜。單看一個構面，鑑別力最高的是<b>${sd[0][0]}（${pct(sd[0][1])}）</b>與${sd[1][0]}（${pct(sd[1][1])}），最低的是<b>${sd[5][0]}（${pct(sd[5][1])}）</b>。目前權重的一致度為 <b>${pct(cur)}</b>；樣本內最佳權重為 ${pct(B.v)}，高 ${((B.v-cur)*100).toFixed(1)} 個百分點，${B.v-cur<.03?"差距很小，所以我沒有更動預設權重":"但它把一半權重壓在單一構面、三個構面歸零，是對 20 個樣本配出來的結果，我沒有採用"}。客戶分散度單獨區分破產與否的能力只有 ${pct(dims[3][2])}，接近亂猜，所以它在預設權重中維持最低的一級。把每個分數隨機加減 1 分重算 400 次，一致度平均 ${pct(nz.mean)}、第 5 百分位 ${pct(nz.p5)}、最低 ${pct(nz.min)}，代表結論不靠某一兩個分數撐著。`;
  const pred=Y22.map(v=>Math.min(0,20/v[2]-1)*100),act=Y22.map(v=>v[3]),rho=spear(pred,act),mae=pred.reduce((a,p,i)=>a+Math.abs(p-act[i]),0)/pred.length,hi=Y22.filter(v=>v[2]>=50),lo=Y22.filter(v=>v[2]<50),av=a=>a.reduce((s,v)=>s+v[3],0)/a.length;
  window.y22Rows=Y22.map((v,i)=>[v[0],v[2],+pred[i].toFixed(0),v[3],+(v[3]-pred[i]).toFixed(0),v[4]||""]);
  $("#y22T").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th><th class="num">2021 年底本益比</th><th class="num">模型預測（收縮到 20 倍）</th><th class="num">2022 年實際市值變動</th><th class="num">誤差（百分點）</th><th>備註</th></tr></thead><tbody>${Y22.map((v,i)=>`<tr style="cursor:default"><td><b>${v[0]}</b> <a href="https://companiesmarketcap.com/${v[1]}/pe-ratio/" target="_blank" rel="noopener" title="本益比來源">↗</a><a href="https://companiesmarketcap.com/${v[1]}/marketcap/" target="_blank" rel="noopener" title="市值來源">↗</a></td><td class="num">${v[2]}x</td><td class="num">${pred[i].toFixed(0)}%</td><td class="num">${v[3]}%</td><td class="num">${(v[3]-pred[i]>0?"+":"")+(v[3]-pred[i]).toFixed(0)}</td><td class="imp">${v[4]||""}</td></tr>`).join("")}</tbody></table>`;
  const er=Y22.map((v,i)=>[v[0],Math.abs(v[3]-pred[i])]).sort((a,b)=>b[1]-a[1]).slice(0,4),rho10=spear(pred.slice(0,10),act.slice(0,10));
  $("#y22N").innerHTML=`這 ${Y22.length} 家沒有用到我的任何評分，只用年底本益比，所以是真正的樣本外檢驗。v26 把樣本由 10 家擴為 ${Y22.length} 家（加入半導體、設備與軟體公司；PayPal 在該網站沒有 2021 年底本益比、IBM 的營收數字異常，都沒有納入）。結果：預測與實際的等級相關係數為 <b>${rho.toFixed(2)}</b>（原 10 家是 ${rho10.toFixed(2)}），平均絕對誤差 ${mae.toFixed(0)} 個百分點。本益比 50 倍以上的 ${hi.length} 家平均變動 ${av(hi).toFixed(0).replace("-","−")}%，50 倍以下的 ${lo.length} 家平均 ${av(lo).toFixed(0).replace("-","−")}%。誤差最大的是 ${er.map(e=>e[0]+"（"+e[1].toFixed(0)+" 個百分點）").join("、")}：本益比不高卻跌得重的公司，原因多半是獲利下滑。結論是：起始倍數有一點預測力，高倍數的公司平均跌得較多，但單看倍數的誤差很大，必須搭配獲利壓力測試。低本益比不是保護傘。`}
// 2022 年獲利段檢驗：[公司, 代號, 基期營收, 基期毛利, 基期營業利益, 次期營收, 次期營業利益, 期間, 2022 年度營業利益, 2021 年底市值, 2022 年底市值]（百萬美元；市值十億美元）
// v35：營收與稅前淨利已逐格對照 companiesmarketcap 現行頁面；毛利率沿用原值（毛利＝原毛利率 × 新營收）。Shopify 在原頁沒有 2022 年數字，已移出
const E22=DATA.E22;
// 成本僵固度校準：營收下滑 3% 以上的公司年度。[公司, 代號, 期間, 營收變動, 稅前淨利變動, 基期毛利率]（十億美元）
const RIGC=DATA.RIGC;
// 2021 與 2022 年底本益比（同一網站），用來量倍數收縮
const PE2=DATA.PE2;
const med_=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2},qt_=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(s.length*p))]};
function drawRig(){const R=RIGC.map(r=>({r,dm:r[4]/r[3],k:r[4]/r[3]/r[5]})),km=med_(R.map(x=>x.k)),ks=R.map(x=>x.k).sort((a,b)=>a-b);
  window.rigRows=R.map(x=>[x.r[0],x.r[2],+x.r[3].toFixed(2),+x.r[4].toFixed(2),+x.dm.toFixed(2),+(x.r[5]*100).toFixed(1),+x.k.toFixed(2),Math.round(Math.max(0,Math.min(1,x.k-1))*100)]);
  $("#rigT").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th><th>期間</th><th class="num">營收變動（十億美元）</th><th class="num">稅前淨利變動（十億美元）</th><th class="num">實際減量利潤率</th><th class="num">基期毛利率</th><th class="num">實際 ÷ 毛利率</th><th class="num">換算的成本僵固度</th></tr></thead><tbody>${R.map(x=>`<tr style="cursor:default"><td><b>${x.r[0]}</b> <a href="https://companiesmarketcap.com/${x.r[1]}/revenue/" target="_blank" rel="noopener" title="營收來源">↗</a><a href="https://companiesmarketcap.com/${x.r[1]}/earnings/" target="_blank" rel="noopener" title="稅前淨利來源">↗</a></td><td class="imp">${x.r[2]}</td><td class="num">${x.r[3].toFixed(2).replace("-","−")}</td><td class="num">${x.r[4].toFixed(2).replace("-","−")}</td><td class="num">${x.dm.toFixed(2)}</td><td class="num">${(x.r[5]*100).toFixed(1)}%</td><td class="num"><b>${x.k.toFixed(2)}</b></td><td class="num">${Math.round(Math.max(0,Math.min(1,x.k-1))*100)}%</td></tr>`).join("")}</tbody></table>`;
  $("#rigN").innerHTML=`模型的算法是：減量利潤率 ＝ 毛利率 ×（1 ＋ 成本僵固度 × 2 ×（10 − 承諾彈性）÷ 10）。承諾彈性取中間值 5 分時，倍數就是 1 ＋ 成本僵固度。這 ${R.length} 個營收下滑 3% 以上的公司年度，實際倍數的中位數是 <b>${km.toFixed(2)}</b>，換算成本僵固度約 <b>${Math.round((km-1)*100)}%</b>，與預設的 50% 接近；範圍是 ${ks[0].toFixed(2)}–${ks[ks.length-1].toFixed(2)}，換算後涵蓋 0% 到 100% 的整個滑桿。也就是說，預設值有依據，但個別公司的差異很大：${R.filter(x=>x.k>2).map(x=>x.r[0]+"（"+x.r[2]+"）").join("、")} 的獲利減少幅度是毛利率推算的兩倍半以上。v14 加入這個參數時只有兩個參考點，現在是 ${R.length} 個。<br><b>限制：</b>稅前淨利含業外損益（例如 TSMC 的匯兌與 Intel 的投資利得），不完全是成本僵固造成的；毛利率取自另一個網站的會計年度數字；${R.length} 個樣本全是半導體公司，沒有軟體或雲端公司在這段期間營收下滑 3% 以上。記憶體與設備四家在壓力測試中用歷史循環校準，不套用這個參數。`}
// ===== 參數分布：有歷史依據的用三角分布（最輕、中間、最重），沒有依據的維持均勻 =====
const tri_=(lo,mo,hi,u)=>{const f=(mo-lo)/(hi-lo);return u<f?lo+Math.sqrt(u*(hi-lo)*(mo-lo)):hi-Math.sqrt((1-u)*(hi-lo)*(hi-mo))},triC_=(lo,mo,hi,x)=>x<=lo?0:x>=hi?1:x<=mo?(x-lo)**2/((hi-lo)*(mo-lo)):1-(hi-x)**2/((hi-lo)*(hi-mo));
let _dist=null;function dists(){if(_dist)return _dist;const ms=E22.filter(e=>e[8]>0).map(e=>e[10]*1000/(e[8]*.83)),pcx=PE2.map(p=>(1-p[2]/p[1])*100),km=med_(RIGC.map(r=>r[4]/r[3]/r[5]));
  return _dist={cap:{lo:8,mo:21,hi:57,b:"營收跌幅由輕到重：2023 年全球半導體 −8.2%、2009 年 −9%、Cisco −15%（會計年度 2001→2002）、Intel −21%（2000→2001）、2001 年全球半導體 −32%、Qualcomm −32%（會計年度 1999→2001）、Corning −57%（2000→2003，$7.12B 降到 $3.09B）。取最輕、中位數、最重。v35 對照原頁後，Cisco 由 −24% 改為 −15%、Qualcomm 由 −35% 改為 −32%，中位數因此由 24% 變 21%；v37 對照 Corning，幅度相符，但谷底在 2003 年而不是 2002 年。",s:[140,141,142]},
   non:{lo:0,mo:6.6,hi:12,b:"S&P 500 營收：2022 年沒有下滑（0%）、2001–2002 年實質年減最多 6.6%、2009 年合計年減 12.0%。",s:[149,148]},
   mult:{lo:11.6,mo:med_(ms),hi:qt_(ms,.75),b:`三個數字都用模型的口徑（市值 ÷ 稅後獲利，稅後獲利＝稅前淨利 × 0.83），數字已逐格對照原頁。中間值與上限：2022 年底 ${ms.length} 家獲利為正的樣本的中位數與第 75 百分位。下限：18 家長期樣本在 2008 年底的第 25 百分位 11.6 倍（當年中位數 ${TRM[1][1].toFixed(1)} 倍；年底資料看不到年中低點，所以取較低的四分之一）。對照：同一批公司在 2022 年底的中位數是 ${TRM[2][1]} 倍；2002 年底因獲利大跌是 ${TRM[0][1]} 倍。v33 以前的下限 8.6 倍是 S&P 500 的預估本益比，口徑不同，已換掉。`,s:[145,174,175]},
   mc:{lo:qt_(pcx,.25),mo:med_(pcx),hi:qt_(pcx,.75),b:`${PE2.length} 家樣本 2021 到 2022 年底本益比的收縮幅度，取第 25 百分位、中位數、第 75 百分位。對照：S&P 500 預估本益比 2022 年由 21.4 降到 15.2（−29%）、2020 年由 19.0 降到 13.1（−31%）、2026 年初至 11 月由 22.0 降到 17.7（−20%）。`,s:[143,144,146,147,145]},
   rig:{lo:0,mo:Math.round(Math.max(0,Math.min(1,km-1))*100),hi:100,b:`${RIGC.length} 個營收下滑的公司年度，實際減量利潤率 ÷ 毛利率的中位數為 ${km.toFixed(2)}，範圍換算後涵蓋整個滑桿（見歷史回測區塊的校準表）。`,s:[]}}}
const NOB={use:"沒有可比的歷史：過去的泡沫沒有「按用量計費的 AI 服務」這種營收。",q:"模型內部的設定，沒有對應的歷史數字。",cyc:"在歷次循環的中位數與最嚴重一次之間均勻取樣。",r2:"三條傳導管道的強度沒有可直接量測的歷史數字。",nz:"2022 年獲利減少三成以上、仍有獲利的 6 家：4 家的年底市值接近完全看穿（NVIDIA、AMD、Salesforce、Zoom），2 家接近完全不看穿（Meta、Intel），呈兩極分布，所以維持均勻。"};
function drawE22(){const P=v=>(v>0?"+":"")+(v*100).toFixed(0).replace("-","−")+"%";
  const R=E22.map(e=>{const gm=e[3]/e[2],dr=e[5]-e[2],a=e[6]/e[4]-1,o=(e[4]+dr*gm)/e[4]-1,n=(e[4]+dr*Math.min(1.1,gm*1.5))/e[4]-1,m=e[8]>0?e[10]*1000/(e[8]*.83):null,pb=e[8]*.83*20/(e[9]*1000)-1,ab=e[10]/e[9]-1;return{e,gm,rv:e[5]/e[2]-1,a,o,n,m,pb:Math.max(-1,Math.min(0,pb)),ab}});
  const dn=R.filter(r=>r.rv<.005),mae=(k,A)=>A.reduce((s,r)=>s+Math.abs(r[k]-r.a),0)/A.length*100,rho=spear(R.map(r=>r.pb),R.map(r=>r.ab)),ms=R.filter(r=>r.m!=null).map(r=>r.m),med=med_(ms),R10=R.slice(0,10),rho10=spear(R10.map(r=>r.pb),R10.map(r=>r.ab)),pv=Y22.map(v=>Math.min(0,20/v[2]-1)),rhoPE=spear(pv,Y22.map(v=>v[3])),maeB=R.reduce((s,r)=>s+Math.abs(r.pb-r.ab),0)/R.length*100;
  window.e22Rows=R.map(r=>[r.e[0],r.e[7],+(r.rv*100).toFixed(1),+(r.gm*100).toFixed(1),+(r.o*100).toFixed(0),+(r.n*100).toFixed(0),+(r.a*100).toFixed(0),r.m==null?"虧損":+r.m.toFixed(1),+(r.pb*100).toFixed(0),+(r.ab*100).toFixed(0)]);
  $("#e22T").innerHTML=`<table style="min-width:0"><thead><tr><th>公司</th><th>期間</th><th class="num">營收變動（實際）</th><th class="num">稅前淨利：舊算法</th><th class="num">稅前淨利：新算法</th><th class="num">稅前淨利：實際</th><th class="num">2022 年底實際倍數</th><th class="num">市值：實際獲利 × 20 倍</th><th class="num">市值：實際</th></tr></thead><tbody>${R.map(r=>`<tr style="cursor:default"><td><b>${r.e[0]}</b> <a href="https://companiesmarketcap.com/${r.e[1]}/revenue/" target="_blank" rel="noopener" title="營收來源">↗</a><a href="https://companiesmarketcap.com/${r.e[1]}/earnings/" target="_blank" rel="noopener" title="稅前淨利來源">↗</a>${r.e[11]?`<div class="imp">${r.e[11]}</div>`:""}</td><td class="imp">${r.e[7]}</td><td class="num">${P(r.rv)}</td><td class="num">${P(r.o)}</td><td class="num">${P(r.n)}</td><td class="num"><b>${P(r.a)}</b></td><td class="num">${r.m==null?"虧損":r.m.toFixed(1)+"x"}</td><td class="num">${P(r.pb)}</td><td class="num"><b>${P(r.ab)}</b></td></tr>`).join("")}</tbody></table>`;
  $("#e22N").innerHTML=`v26 把樣本由 10 家擴為 ${R.length} 家。<br><b>第一步：營收變動 → 獲利（稅前淨利）。</b>壓力測試只在營收下滑時用到這一步，所以要看的是營收沒有成長的 ${dn.length} 家（${dn.map(r=>r.e[0]).join("、")}）：舊算法（減量利潤率＝毛利率）的平均誤差是 ${mae("o",dn).toFixed(0)} 個百分點，新算法（毛利率 × 1.5）是 ${mae("n",dn).toFixed(0)} 個百分點。全部 ${R.length} 家的誤差是 ${mae("o",R).toFixed(0)} 與 ${mae("n",R).toFixed(0)} 個百分點，都很大：營收成長的公司，模型預測獲利跟著增加，實際有 ${R.filter(r=>r.rv>.005&&r.a<0).length} 家的獲利反而下滑（費用續增、投資評價損失、一次性項目）。Intel 的實際跌幅是 ${P(R[9].a)}，舊算法估 ${P(R[9].o)}、新算法估 ${P(R[9].n)}。也就是說，這個模型只處理「營收下滑造成的獲利減少」，處理不了營收還在成長時的獲利惡化。成本僵固度的逐家校準見下一張表。<br><b>第二步：獲利 → 市值。</b>用實際獲利乘以 20 倍預測市值，與實際的等級相關係數為 <b>${rho.toFixed(2)}</b>（原 10 家是 ${rho10.toFixed(2)}；只看本益比是 ${rhoPE.toFixed(2)}），平均誤差 ${maeB.toFixed(0)} 個百分點。2022 年底獲利為正的 ${ms.length} 家，實際倍數的中位數是 <b>${med.toFixed(1)} 倍</b>，第 25 到 75 百分位為 ${qt_(ms,.25).toFixed(0)}–${qt_(ms,.75).toFixed(0)} 倍，預設的 20 倍落在中間。獲利剛大跌的公司倍數特別高（NVIDIA ${R[4].m.toFixed(0)} 倍、AMD ${R[8].m.toFixed(0)} 倍），代表市場沒有把谷底獲利當成常態。`}
function drawHist(){drawHist2();drawVal();drawE22();drawRig();
  const sc=h=>{const t=W.reduce((a,b)=>a+b,0)||1;return h.s.reduce((a,v,i)=>a+v*W[i],0)/t}, R=[...HB].sort((a,b)=>sc(b)-sc(a));
  const av=o=>{const m=HB.filter(h=>h.o===o).map(sc);return m.reduce((a,b)=>a+b,0)/m.length};
  let ok=0,tot=0;HB.forEach(a=>HB.forEach(b=>{if(a.o===3&&b.o!==3){tot++;if(sc(a)<sc(b))ok++;else if(sc(a)===sc(b))ok+=.5}}));
  let ok2=0,tot2=0;HB.forEach(a=>HB.forEach(b=>{if(a.o>b.o){tot2++;if(sc(a)<sc(b))ok2++;else if(sc(a)===sc(b))ok2+=.5}}));
  const miss=R.filter((h,i)=>(h.o===1&&sc(h)<av(2))||(h.o===3&&sc(h)>Math.min(...HB.filter(x=>x.o===2).map(sc)))).map(h=>h.n);
  window.histRows=R.map((h,i)=>[i+1,h.n,h.r,+sc(h).toFixed(2),...h.s,HO[h.o][2],h.dd,h.x,h.rv?(h.rv[0]==null?h.rv[2]:h.rv[2]+" "+h.rv[0]+"%"):"未核對"]);
  $("#histK").innerHTML=[["存活者平均分數",av(1).toFixed(2),"營收跌幅小於三成，共 "+HB.filter(h=>h.o===1).length+" 家"],["重創者平均分數",av(2).toFixed(2),"營收腰斬或重整，共 "+HB.filter(h=>h.o===2).length+" 家"],["破產者平均分數",av(3).toFixed(2),"共 "+HB.filter(h=>h.o===3).length+" 家"],["破產與否的區分度",(ok/tot*100).toFixed(0)+"%","任取一家破產與一家未破產，分數排序正確的比例"],["三級結果的排序一致度",(ok2/tot2*100).toFixed(0)+"%","任取結果不同的兩家，分數排序正確的比例"]].map(k=>`<div class="card kpi"><div class="lab">${k[0]}</div><div class="num">${k[1]}</div><div class="note">${k[2]}</div></div>`).join("");
  $("#histR").innerHTML=R.map((h,i)=>{const s=sc(h),o=HO[h.o];return `<div class="row" style="cursor:default;grid-template-columns:26px 190px 1fr 210px 96px" title="${h.x}"><span class="n">${i+1}</span><span class="nm"><b>${h.n}</b><small>${h.r}</small></span><span class="bar"><u style="width:${s*8.6}%"></u><em style="left:${s*8.6}%">${s.toFixed(2)}</em></span><span class="chip ${o[0]}"><s>${o[1]}</s>${o[2]}</span><span class="imp" style="text-align:right">股價約 ${h.dd===-100?"歸零":h.dd+"%"}${h.rv?` <a href="https://companiesmarketcap.com/${h.rv[1]}/revenue/" target="_blank" rel="noopener" title="營收已用歷年資料核對：${h.rv[0]==null?h.rv[2]:h.rv[2]+" "+h.rv[0]+"%"}">✓核對</a>`:""}</span></div>`}).join("");
  $("#histN").innerHTML=`目前權重下，模型把破產者與未破產者分開的正確率為 <b>${(ok/tot*100).toFixed(0)}%</b>。${miss.length?"排序明顯不符的案例："+miss.join("、")+"。":""}Amazon 分數偏低卻存活，原因是它在 2000 年初搶在市場關閉前募到資金，這正是模型歸類為「條件式生存」的情形；WorldCom 靠長途電話本業拿到中等分數，但模型看不到會計舞弊。存活者的股價仍下跌約六成到九成九，與韌性分數的關係不明顯，這支持把「公司存續」與「估值風險」分成兩個分數。`;
}
function drawGroup(){
  const G=[...[1,2,3,4].map(t=>[TIERS[t].name,CORE.filter(c=>c.tier===t),chip(t)]),["AI 前 20 大合計",CORE,"<b>AI 前 20 大合計</b>"],["軟體對照組",CO.filter(c=>c.grp==="ctl"),'<b>軟體對照組</b> <span class="ctl">對照</span>'],["台股供應鏈對照組",CO.filter(c=>c.grp==="tw"),'<b>台股供應鏈對照組</b> <span class="ctl">台股</span>']];
  const av=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
  const R=G.map(([n,m,lab])=>{const S=m.map(stress),mc=m.reduce((a,c)=>a+c.mc,0);return{n,lab,k:m.length,mc,res:av(m.map(score)),vr:av(S.map(x=>x.vr)),p10:av(m.map(c=>robust()[c.t].p10)),p90:av(m.map(c=>robust()[c.t].p90)),dep:m.filter(c=>vrRead(c).dep).length,rev:av(S.map(x=>x.dRev)),oi:av(S.filter(x=>x.dOI!=null&&x.oiS>0).map(x=>x.dOI)),dd:m.reduce((a,c,i)=>a+c.mc*S[i].dd,0)/mc,who:m.map(c=>c.t).join("、")}});
  window.groupRows=R;
  const bar=(v,mx,t)=>`<span class="cell" style="min-width:110px"><b>${t}</b><i style="--v:${Math.min(100,Math.abs(v)/mx*100)}%"></i></span>`;
  $("#grp").innerHTML=`<thead><tr><th>群組</th><th class="num">家數</th><th class="num">合計市值</th><th>平均韌性總分</th><th>平均估值風險（與穩定度）</th><th>平均營收變動</th><th>平均營業利益變動</th><th>市值加權隱含市值變動</th><th>成員</th></tr></thead><tbody>`+R.map((r,i)=>`<tr style="cursor:default${i>=4?";font-weight:600":""}"><td>${r.lab}</td><td class="num">${r.k}</td><td class="num">$${r.mc.toFixed(2)}T</td><td>${bar(r.res,10,r.res.toFixed(2))}</td><td>${bar(r.vr,10,r.vr.toFixed(1))}<div class="imp">平均範圍 ${r.p10.toFixed(1)}–${r.p90.toFixed(1)}・${r.dep}／${r.k} 家取決於參數</div></td><td>${bar(r.rev,1,pc(r.rev))}</td><td>${r.oi==null?'<span class="imp">無正獲利樣本</span>':bar(r.oi,1,pc(r.oi))}</td><td>${bar(r.dd,1,pc(r.dd))}</td><td class="imp" style="font-weight:400">${r.who}</td></tr>`).join("")+"</tbody>";
  const a=R[4],b=R[5];
  $("#grpnote").innerHTML=`目前情境下，軟體對照組的平均韌性為 <b>${b.res.toFixed(2)}</b>，高於 AI 前 20 大的 <b>${a.res.toFixed(2)}</b>；平均營收變動 ${pc(b.rev)}，也小於 AI 前 20 大的 ${pc(a.rev)}。但平均估值風險為 <b>${b.vr.toFixed(1)}</b>，與 AI 前 20 大的 <b>${a.vr.toFixed(1)}</b> ${Math.abs(b.vr-a.vr)<1?"相近":b.vr>a.vr?"相比更高":"相比較低"}。也就是說：不靠 AI 支出能保住營收，卻保不住偏高的倍數。平均營業利益變動只計入基準與壓力後皆為正獲利的公司。<br>台股供應鏈六家的平均營收變動為 <b>${pc(R[6].rev)}</b>，比 AI 前 20 大的 ${pc(a.rev)} ${R[6].rev<a.rev?"更大":"較小"}；平均估值風險 <b>${R[6].vr.toFixed(1)}</b>。代工與零組件廠的客戶就是榜上的雲端與晶片公司，衝擊會沿供應鏈往下傳，但毛利薄、倍數低的代工廠，股價跌幅未必比客戶大。台股六家已改用營業利益與含借款的淨現金，口徑與美股一致；市值用 12/3 或 12/4 的收盤價，與美股的 12/3 基準日相差不到一天。`;
}
// tiers
[1,2,3,4].forEach(t=>{
  const m=CORE.filter(c=>c.tier===t);
  $("#tiers").append(el("div",`<div class="card">${chip(t)}<div class="names">${m.map(c=>c.t).join("、")}</div><ul><li>${TIERS[t].desc}</li><li>共 ${m.length} 家，合計市值 $${m.reduce((a,c)=>a+c.mc,0).toFixed(1)}T</li></ul></div>`).firstChild);
});
SRC.forEach((s,i)=>$("#src").append(el("li",`<span id="src${i+1}"></span>${s[0]}<br><a href="${s[1]}" target="_blank" rel="noopener">${s[1]}</a>`)));
drawEco();drawPriv();drawLog();drawWeek();initCash();initNet();initMac();const _had=initScn();render();if(_had)setTimeout(()=>{const r=$("#s-rank");if(r)r.scrollIntoView();openDetail()},200);
