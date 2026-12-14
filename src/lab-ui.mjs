function renderControlPanel(token){
  const payload=JSON.stringify(token);
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AetherEvo Research Lab</title><style>'+CSS+'</style></head><body>'+BODY+'<script>('+browser.toString()+')('+payload+');</script></body></html>';
}
const CSS=`*{box-sizing:border-box}body{margin:0;background:#101820;color:#e5edf1;font:15px system-ui,sans-serif;color-scheme:dark}header,main{max-width:1280px;margin:auto;padding:20px}header{border-bottom:1px solid #354754}h1{font-size:26px;margin:0}h2{font-size:18px}p,label{color:#a9bcc7}section{border:1px solid #354754;background:#17242e;border-radius:9px;padding:15px;margin-bottom:14px}.grid{display:grid;grid-template-columns:1fr 1.4fr;gap:14px}button,input,select,textarea{font:inherit;background:#101820;color:#e5edf1;border:1px solid #526977;border-radius:5px;padding:8px}button{cursor:pointer}button:disabled{opacity:.5;cursor:default}button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:2px solid #65d5bb}textarea{width:100%;min-height:240px;font:13px monospace}select{max-width:100%}.toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}.metric{font-size:14px;color:#a9bcc7}.metric strong{color:#65d5bb}progress{width:100%;accent-color:#65d5bb}table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:7px;border-bottom:1px solid #354754;overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere}.error{color:#ffc0a5}#message{min-height:24px}@media(max-width:850px){.grid{grid-template-columns:1fr}header,main{padding:12px}}`;
const BODY=`<header><h1>AetherEvo / Research laboratory</h1><p><a href="/vocabulary" style="color:#65d5bb">Recursive vocabulary laboratory →</a></p><p>Local CPU execution · Persistent evidence · Live campaign control</p><div id="telemetry" class="metric" aria-live="polite"></div></header><main><div id="message" role="status"></div><div class="grid"><section><h2>New research campaign</h2><p>Edit the bounded JSON manifest or use the example. Creating a campaign does not start computation.</p><textarea id="plan" aria-label="Campaign manifest"></textarea><div class="toolbar"><button id="create">Create campaign</button></div><h2>Saved campaigns</h2><select id="campaign" aria-label="Saved campaign"></select><button id="refresh">Refresh</button></section><section><h2 id="title">Campaign monitor</h2><div class="toolbar"><label for="workers">CPU workers</label><input id="workers" type="number" min="1" max="8" value="2" style="width:75px"><button id="start" disabled>Start / resume</button><button id="pause" disabled>Pause after batch</button><button id="view" disabled>Open evidence workstation</button></div><progress id="progress" value="0" max="1"></progress><p id="status"></p><table><thead><tr><th>Job</th><th>Domain</th><th>State</th><th>Failures</th><th>Cost</th></tr></thead><tbody id="jobs"></tbody></table><pre id="error" class="error"></pre></section></div></main>`;
function browser(token){
 "use strict";
 const $=id=>document.getElementById(id);
 const example={schema:1,name:"local-research",limits:{workUnits:8192,caseSlots:2000000},jobs:[{id:"sort",domain:"sorting",config:{budget:512}},{id:"arithmetic",domain:"composition",config:{task:"average",budget:2048}},{id:"graph",domain:"graph",config:{budget:128}},{id:"quadrature",domain:"stencil",config:{task:"quadrature",budget:4096}},{id:"feedback",domain:"feedback",config:{budget:1024}}]};
 $("plan").value=JSON.stringify(example,null,2);
 let selected="",busy=false,polling=false;
 const api=async(path,body,html=false)=>{
  const response=await fetch("/api/v1/"+path,{method:body===undefined?"GET":"POST",headers:{"X-AetherEvo-Token":token,...(body===undefined?{}:{"Content-Type":"application/json"})},body:body===undefined?undefined:JSON.stringify(body)});
  if(!response.ok){const e=await response.json();throw Error(e.error??response.statusText);}
  return html?response.text():response.json();
 };
 function message(text,error=false){$("message").textContent=text;$("message").className=error?"error":"";}
 function text(tag,value){const e=document.createElement(tag);e.textContent=String(value);return e;}
 function show(c,global){
   $("title").textContent=c?c.name:"Campaign monitor";
   $("progress").max=c?c.summary.completed+c.summary.pending:1;$("progress").value=c?c.summary.completed:0;
   $("status").textContent=c?c.phase+" · "+c.summary.completed+"/"+(c.summary.completed+c.summary.pending)+" jobs · "+c.summary.solved+" solved · "+c.summary.consumedWorkUnits+" work units":"Select a campaign.";
   $("jobs").replaceChildren();$("error").textContent=c?.error??"";
   for(const r of c?.summary.rows??[]){const row=document.createElement("tr");for(const v of [r.id,r.domain,c.activeJobs.includes(r.id)?"running":r.status,r.failures??"—",r.cost??"—"])row.append(text("td",v));$("jobs").append(row);}
   $("start").disabled=busy||!c||c.phase==="complete"||Boolean(global.activeCampaign||global.activeCurriculum);
   $("pause").disabled=busy||!c||c.phase!=="running";
   $("view").disabled=busy||!c||["running","pausing"].includes(c.phase)||c.summary.completed===0;
 }
 async function refresh(){
   if(polling)return;polling=true;
   try{
    const [global,list]=await Promise.all([api("status"),api("campaigns")]);
    $("telemetry").textContent="Service RSS "+(global.rssBytes/1048576).toFixed(1)+" MiB · Heap "+(global.heapUsedBytes/1048576).toFixed(1)+" MiB · Process CPU "+((global.cpuUserMicros+global.cpuSystemMicros)/1e6).toFixed(2)+" s · "+global.campaigns+" saved campaigns"+(global.unreadableCampaigns?" · "+global.unreadableCampaigns+" unreadable":"");
    if(!list.campaigns.some(c=>c.id===selected))selected=list.campaigns[0]?.id??"";
    $("campaign").replaceChildren();for(const c of list.campaigns){const o=text("option",c.name+" · "+c.id.slice(0,8));o.value=c.id;$("campaign").append(o);}
    $("campaign").value=selected;show(list.campaigns.find(c=>c.id===selected),global);
   }catch(e){message(e.message,true);}finally{polling=false;}
 }
 async function action(fn){if(busy)return;busy=true;try{await fn();}catch(e){message(e.message,true);}finally{busy=false;await refresh();}}
 $("create").onclick=()=>action(async()=>{const r=await api("campaigns",JSON.parse($("plan").value));selected=r.campaign.id;message(r.created?"Campaign created.":"Existing identical campaign recovered.");});
 $("start").onclick=()=>action(async()=>{await api("campaigns/"+selected+"/start",{workers:Number($("workers").value)});message("Execution accepted.");});
 $("pause").onclick=()=>action(async()=>{await api("campaigns/"+selected+"/pause",{});message("Pause requested; current batch will finish.");});
 $("view").onclick=()=>action(async()=>{const html=await api("campaigns/"+selected+"/workstation",undefined,true);const url=URL.createObjectURL(new Blob([html],{type:"text/html"}));const a=text("a","Open generated workstation");a.href=url;a.download="aetherevo-workstation.html";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);message("Offline evidence workstation downloaded.");});
 $("refresh").onclick=refresh;$("campaign").onchange=()=>{selected=$("campaign").value;refresh();};
 refresh();setInterval(refresh,1000);
}
export {renderControlPanel};
