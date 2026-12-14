import {moduleSource,reportMarkdown} from "./catalog.mjs";
function renderWorkstation(catalog){
  const payload=JSON.stringify({...catalog,entries:catalog.entries.map(e=>({...e,source:e.qualified?moduleSource(e):null})),report:reportMarkdown(catalog)}).replace(/</g,"\\u003c").replace(/\u2028/g,"\\u2028").replace(/\u2029/g,"\\u2029");
  return "<!doctype html>\n"+HTML_HEAD+'<script type="application/json" id="catalog">'+payload+"</script><script>("+browser.toString()+")();</script></body></html>";
}
const HTML_HEAD=`<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AetherEvo Workstation</title><style>
:root{color-scheme:dark;--bg:#101820;--panel:#17242e;--line:#354754;--text:#e5edf1;--muted:#a9bcc7;--accent:#65d5bb}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px system-ui,sans-serif}header,main{max-width:1440px;margin:auto;padding:20px}header{border-bottom:1px solid var(--line)}h1{font-size:26px;margin:0}h2{font-size:18px}h3{font-size:16px}p{color:var(--muted)}button,input,select{font:inherit;background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:6px;padding:8px}button{cursor:pointer}button:disabled{opacity:.5;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent)}.metrics{display:flex;flex-wrap:wrap;gap:12px}.metric,section{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:14px}.metric{flex:1;min-width:120px}.metric strong{font-size:24px;display:block}.grid{display:grid;grid-template-columns:minmax(260px,1fr) minmax(0,2fr);gap:14px;margin-top:16px}.toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}#entries{display:grid;gap:6px;max-height:500px;overflow:auto}#entries button{text-align:left;overflow-wrap:anywhere}#entries button[aria-pressed=true]{border-color:var(--accent)}pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:420px;overflow:auto;background:var(--bg);padding:12px;border-radius:6px}svg{width:100%;height:160px;background:var(--bg);border-radius:6px}label{color:var(--muted)}.good{color:var(--accent)}.muted{color:var(--muted)}@media(max-width:800px){.grid{grid-template-columns:1fr}header,main{padding:12px}} </style></head>
<body><header><h1>AetherEvo <span class="muted">/ Research workstation</span></h1><p id="subtitle"></p><div class="toolbar"><button id="report">Download scientific report</button><button id="catalogExport">Download catalog JSON</button></div></header>
<main><div class="metrics" id="metrics"></div><div class="grid"><section><h2>Algorithm catalog</h2><div class="toolbar"><input id="filter" placeholder="Search algorithms" aria-label="Search algorithms"><select id="status" aria-label="Qualification filter"><option value="all">All results</option><option value="qualified">Qualified</option><option value="failed">Unqualified</option></select></div><div id="entries"></div></section><section><h2 id="detailTitle">Algorithm details</h2><p id="detail"></p><button id="module" disabled>Download executable JavaScript</button><pre id="program"></pre><h2>Experiment history</h2><label for="run">Experiment</label> <select id="run"></select><p>Best observed failure count by evaluated candidate (misses omitted).</p><svg id="trend" viewBox="0 0 640 160" role="img" aria-label="Best observed failure count"></svg><div class="toolbar"><label for="candidate">Candidate ID</label><input id="candidate" type="number" min="0" value="0"><button id="prev">Previous</button><button id="next">Next</button></div><div id="links"></div><pre id="node"></pre></section></div></main>`;
function browser(){
  "use strict";
  const data=JSON.parse(document.getElementById("catalog").textContent),$=id=>document.getElementById(id);
  const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);return e;};
  const download=(name,body,type)=>{const url=URL.createObjectURL(new Blob([body],{type})),a=el("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  let selected=null,run=null;
  $("subtitle").textContent=data.name+" · Offline evidence viewer · No network required";
  for(const [label,value] of [["Completed experiments",data.summary.completed],["Qualified algorithms",data.entries.filter(e=>e.qualified).length],["Distinct winners",data.entries.length],["Work units",data.summary.consumedWorkUnits]]){
    const box=el("div");box.className="metric";box.append(el("strong",value),el("span",label));$("metrics").append(box);
  }
  function list(){
    $("entries").replaceChildren();
    const q=$("filter").value.toLowerCase(),status=$("status").value;
    for(const e of data.entries){
      if(!JSON.stringify([e.id,e.domain,e.contract,e.sources]).toLowerCase().includes(q)||status==="qualified"&&!e.qualified||status==="failed"&&e.qualified)continue;
      const b=el("button",e.id+" · "+e.domain+" · "+(e.qualified?"qualified":"unqualified"));b.setAttribute("aria-pressed",String(e===selected));b.onclick=()=>select(e);$("entries").append(b);
    }
    if(!$("entries").children.length)$("entries").append(el("p","No matching algorithms."));
  }
  function select(e){
    selected=e;$("detailTitle").textContent=e.id+" · "+e.domain;
    $("detail").textContent=(e.qualified?"Qualified":"Not qualified")+" · Cost "+e.cost+" · "+e.verification.cases+" verification cases · "+e.verification.failures+" failures";
    $("program").textContent=JSON.stringify({contract:e.contract,program:e.program,verification:e.verification,sources:e.sources},null,2);
    $("module").disabled=!e.source;
    $("run").replaceChildren();for(const r of data.runs.filter(r=>r.entryId===e.id)){const o=el("option",r.jobId);o.value=r.jobId;$("run").append(o);}
    selectRun();list();
  }
  function draw(){
    const svg=$("trend");svg.replaceChildren();
    const points=run.nodes.filter(n=>Number.isFinite(n.failures));
    if(!points.length)return;
    const ns="http://www.w3.org/2000/svg",line=document.createElementNS(ns,"polyline"),max=Math.max(1,...points.map(n=>n.failures)),last=Math.max(1,run.nodes.length-1);
    let best=Infinity;line.setAttribute("points",points.map(n=>{best=Math.min(best,n.failures);return (8+624*n.id/last)+","+(152-144*best/max);}).join(" "));
    line.setAttribute("fill","none");line.setAttribute("stroke","#65d5bb");line.setAttribute("stroke-width","2");svg.append(line);
  }
  function selectRun(){
    run=data.runs.find(r=>r.jobId===$("run").value);
    if(!run)return;
    $("candidate").max=String(run.nodes.length-1);
    $("candidate").value=String(run.bestId??Math.max(0,run.nodes.length-1));draw();showNode();
  }
  function showNode(){
    if(!run)return;
    const id=Math.max(0,Math.min(run.nodes.length-1,Math.trunc(Number($("candidate").value)||0)));
    $("candidate").value=String(id);const n=run.nodes[id];$("node").textContent=JSON.stringify(n,null,2);
    $("links").replaceChildren();
    for(const [label,ids] of [["Parents",n.parents],["Children",run.nodes.filter(x=>x.parents.includes(id)).map(x=>x.id)]]){
      const group=el("div");group.className="toolbar";group.append(el("span",label+":"));
      if(!ids.length)group.append(el("span","none"));
      for(const x of ids.slice(0,100)){const b=el("button",x);b.onclick=()=>{$("candidate").value=String(x);showNode();};group.append(b);}
      if(ids.length>100)group.append(el("span",(ids.length-100)+" more; enter candidate ID"));$("links").append(group);
    }
    $("prev").disabled=id===0;$("next").disabled=id===run.nodes.length-1;
  }
  $("filter").oninput=list;$("status").onchange=list;$("run").onchange=selectRun;$("candidate").onchange=showNode;
  $("prev").onclick=()=>{$("candidate").value=Number($("candidate").value)-1;showNode();};$("next").onclick=()=>{$("candidate").value=Number($("candidate").value)+1;showNode();};
  $("module").onclick=()=>{if(selected?.source)download(selected.id+".mjs",selected.source,"text/javascript");};
  $("report").onclick=()=>download("research-report.md",data.report,"text/markdown");$("catalogExport").onclick=()=>download("catalog.json",JSON.stringify(data,null,2),"application/json");
  list();if(data.entries.length)select(data.entries[0]);
}
export {renderWorkstation};
