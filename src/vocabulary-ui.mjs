function renderVocabularyPanel(token){return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AetherEvo Vocabulary Lab</title><style>'+CSS+'</style></head><body>'+BODY+'<script>('+browser.toString()+')('+JSON.stringify(token)+');</script></body></html>';}
const CSS=`*{box-sizing:border-box}body{margin:0;background:#101820;color:#e5edf1;font:15px system-ui,sans-serif;color-scheme:dark}header,main{max-width:1400px;margin:auto;padding:20px}a{color:#65d5bb}section{background:#17242e;border:1px solid #354754;border-radius:8px;padding:14px;margin-bottom:12px}h1{font-size:26px}h2{font-size:18px}button,input,select,textarea{font:inherit;background:#101820;color:#e5edf1;border:1px solid #526977;border-radius:5px;padding:8px}button:disabled{opacity:.5}button{cursor:pointer}textarea{width:100%;height:280px;font:13px monospace}select{max-width:100%}.grid{display:grid;grid-template-columns:1fr 1.5fr;gap:12px}.toolbar{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;align-items:center}table{width:100%;border-collapse:collapse;font-size:13px}td,th{padding:7px;border-bottom:1px solid #354754;text-align:left}pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:350px;overflow:auto}progress{width:100%;accent-color:#65d5bb}#graph div{padding:6px;border-left:2px solid #65d5bb;margin:6px}#error{color:#ffc0a5}@media(max-width:850px){.grid{grid-template-columns:1fr}header,main{padding:12px}}`;
const BODY=`<header><a href="/">← Original research laboratory</a><h1>Recursive vocabulary laboratory</h1><p>Verified modules · Growing knowledge · Matched-budget experiments</p></header><main><p id="message" role="status"></p><div class="grid"><section><h2>Curriculum specification</h2><textarea id="plan" aria-label="Curriculum specification"></textarea><div class="toolbar"><button id="create">Create curriculum</button></div><label for="curriculum">Saved curricula</label> <select id="curriculum"></select><div class="toolbar"><button id="start" disabled>Start / resume</button><button id="pause" disabled>Pause after stage</button></div><progress id="progress" max="1" value="0"></progress><p id="status"></p><pre id="error"></pre></section><section><h2>Research results</h2><table><thead><tr><th>Task</th><th>Fixed</th><th>Growing</th><th>Fixed work</th><th>Growing work</th><th>Module</th></tr></thead><tbody id="results"></tbody></table><h2>Module dependencies</h2><div id="graph"></div><div class="toolbar"><label for="module">Module</label><select id="module"></select><button id="export" disabled>Export executable</button><button id="library" disabled>Download library</button><button id="report" disabled>Download report</button></div><pre id="module-detail"></pre><h2>Candidate genealogy</h2><div class="toolbar"><label for="stage">Stage</label><select id="stage"></select><select id="arm" aria-label="Search arm"><option>growing</option><option>fixed</option></select><label for="candidate">Candidate ID</label><input id="candidate" type="number" value="0" min="0" max="15999"><button id="inspect" disabled>Inspect</button></div><pre id="candidate-detail"></pre></section></div></main>`;
function browser(token){
 const $=id=>document.getElementById(id);
 const example={schema:1,name:"recursive-research",bits:3,tasks:["gray","gray-next","gray-vector","gray-vector-sum"],options:{budget:1000,maxSurface:5,maxWork:20000000,ops:["add","sub","xor","shr1","shl1","and","or","not","pair","first","second","sum","get"]}};
 $("plan").value=JSON.stringify(example,null,2);
 let selected="",busy=false,polling=false,current=null;
 const api=async(path,body,plain=false)=>{const r=await fetch("/api/v1/"+path,{method:body===undefined?"GET":"POST",headers:{"X-AetherEvo-Token":token,...(body===undefined?{}:{"Content-Type":"application/json"})},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw Error((await r.json()).error);return plain?r.text():r.json();};
 const el=(tag,value)=>{const e=document.createElement(tag);e.textContent=String(value);return e;};
 const download=(name,body,type)=>{const u=URL.createObjectURL(new Blob([body],{type})),a=el("a",name);a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);};
 const message=m=>$("message").textContent=m;
 function options(node,items,value){node.replaceChildren();for(const [id,label] of items){const o=el("option",label);o.value=id;node.append(o);}if(items.some(x=>x[0]===value))node.value=value;}
 function detail(){const m=current?.modules.find(m=>m.id===$("module").value);$("module-detail").textContent=m?JSON.stringify(m,null,2):"No learned modules yet.";}
 function show(c,g){
  current=c;const s=c?.summary;
  $("status").textContent=c?c.phase+" · "+s.completed+"/"+(s.completed+s.pending)+" stages · "+c.modules.length+" modules":"Select a curriculum.";
  $("progress").max=s?s.completed+s.pending:1;$("progress").value=s?.completed??0;
  $("results").replaceChildren();
  for(const r of s?.rows??[]){const tr=el("tr","");for(const v of [r.task,r.fixed.solved?"solved":"unsolved",r.growing.solved?"solved":"unsolved",r.fixed.workUnits,r.growing.workUnits,r.moduleId??"—"])tr.append(el("td",v));$("results").append(tr);}
  $("start").disabled=busy||!c||c.phase==="complete"||Boolean(g.activeCampaign||g.activeCurriculum);
  $("pause").disabled=busy||c?.phase!=="running";
  const active=!c||["running","pausing"].includes(c.phase);
  for(const k of ["library","report","export","inspect"])$(k).disabled=busy||active||(k==="export"&&!c?.modules.length)||(k==="inspect"&&!s?.completed);
  options($("module"),(c?.modules??[]).map(m=>[m.id,m.id+" · "+m.task]),$("module").value);
  options($("stage"),(s?.rows??[]).map(r=>[String(r.index),r.task]),$("stage").value);
  $("graph").replaceChildren();
  for(const m of c?.modules??[]){const row=el("div",m.id+" · "+m.task+" ← "+(m.dependencies.join(", ")||"base primitives")+" · depth "+m.depth);$("graph").append(row);}
  $("error").textContent=c?.error??"";detail();
 }
 async function refresh(){if(polling)return;polling=true;try{const [g,l]=await Promise.all([api("status"),api("curricula")]);if(!l.curricula.some(c=>c.id===selected))selected=l.curricula[0]?.id??"";options($("curriculum"),l.curricula.map(c=>[c.id,c.name+" · "+c.id.slice(0,8)]),selected);show(l.curricula.find(c=>c.id===selected),g);}catch(e){message(e.message);}finally{polling=false;}}
 async function action(fn){if(busy)return;busy=true;try{await fn();}catch(e){message(e.message);}finally{busy=false;await refresh();}}
 const path=()=> "curricula/"+selected;
 $("create").onclick=()=>action(async()=>{const r=await api("curricula",JSON.parse($("plan").value));selected=r.curriculum.id;message(r.created?"Curriculum created.":"Existing curriculum recovered.");});
 $("start").onclick=()=>action(async()=>{await api(path()+"/start",{});message("Research accepted.");});
 $("pause").onclick=()=>action(async()=>{await api(path()+"/pause",{});message("Pause requested after current stage.");});
 $("library").onclick=()=>action(async()=>download("vocabulary.json",JSON.stringify(await api(path()+"/library"),null,2),"application/json"));
 $("report").onclick=()=>action(async()=>download("vocabulary-report.md",await api(path()+"/report",undefined,true),"text/markdown"));
 $("export").onclick=()=>action(async()=>{const id=$("module").value;download(id+".mjs",await api(path()+"/module/"+id,undefined,true),"text/javascript");});
 $("inspect").onclick=()=>action(async()=>{const p=path()+"/candidate/"+$("stage").value+"/"+$("arm").value+"/"+Number($("candidate").value);$("candidate-detail").textContent=JSON.stringify(await api(p),null,2);});
 $("curriculum").onchange=()=>{selected=$("curriculum").value;refresh();};$("module").onchange=detail;
 refresh();setInterval(refresh,1000);
}
export {renderVocabularyPanel};
