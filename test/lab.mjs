import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {controlOptions,publicPlan,checkServicePlan,controlState,routeRequest} from "../src/lab-model.mjs";
import {startLab} from "../src/lab-server.mjs";
import {createController} from "../src/lab-controller.mjs";
import {runCampaign} from "../src/campaign.mjs";
function pureTests(){
 let n=0;const eq=(a,b)=>{n++;if(JSON.stringify(a)!==JSON.stringify(b))throw Error("pure test");};const rejects=fn=>{let hit=false;try{fn()}catch{hit=true}eq(hit,true);};
 eq(controlOptions(),{workers:2,timeoutMs:120000});eq(controlOptions({workers:8,timeoutMs:100}),{workers:8,timeoutMs:100});
 for(const x of [{workers:0},{workers:9},{timeoutMs:99},{timeoutMs:600001},{foo:1},null,[]])rejects(()=>controlOptions(x));
 const id="a".repeat(64);eq(routeRequest("GET","/"),{action:"home"});eq(routeRequest("POST","/api/v1/campaigns"),{action:"create"});eq(routeRequest("POST","/api/v1/campaigns/"+id+"/pause"),{action:"pause",id});
 for(const x of ["/api/v1/campaigns/../x","/api/v1/campaigns/"+id+"/start/","/api/v1/campaigns/"+id+"/%73tart","/api/v1/campaigns/"+id+"?x=1"])eq(routeRequest("POST",x),null);
 eq(routeRequest("GET","/api/v1/campaigns/"+id+"/start"),null);
 eq(controlState({state:"complete"},"running"),"complete");eq(controlState({state:"pending"},"pausing"),"pausing");
 rejects(()=>controlState({state:"pending"},"bad"));
 eq(checkServicePlan({jobs:[],reserved:{workUnits:131072,caseSlots:50000000}}).reserved.workUnits,131072);
 rejects(()=>checkServicePlan({jobs:Array(65),reserved:{workUnits:1,caseSlots:1}}));
 rejects(()=>checkServicePlan({jobs:[],reserved:{workUnits:131073,caseSlots:1}}));
 rejects(()=>checkServicePlan({jobs:[],reserved:{workUnits:1,caseSlots:50000001}}));
 return n;
}
const root=mkdtempSync(join(tmpdir(),"aetherevo-lab-"));
const raw={schema:1,name:"live-test",limits:{workUnits:1024,caseSlots:1000000},jobs:[{id:"sorting",domain:"sorting",config:{budget:64}},{id:"graph",domain:"graph",config:{budget:128}},{id:"derivative",domain:"stencil",config:{task:"derivative",budget:128}}]};
let checks=pureTests(),lab;
try{
 // Controlled batch gate exercises pause without timing-dependent races.
 let releaseBatch,entered;
 const gate=new Promise(r=>releaseBatch=r),seen=new Promise(r=>entered=r);
 const control=createController(join(root,"control"),{runner:async(...args)=>{entered();await gate;return runCampaign(...args);}});
 try{
  const c=control.create(raw).campaign;
  control.start(c.id,{workers:1});await seen;
  assert.equal(control.pause(c.id).phase,"pausing");checks++;
  assert.throws(()=>control.start(c.id,{}),/active/);checks++;
  releaseBatch();const partial=await control.wait(c.id);
  assert.equal(partial.phase,"paused");assert.equal(partial.summary.completed,1);checks+=2;
  const saved=readFileSync(join(control.directory(c.id),"sorting.json"));
  control.start(c.id,{workers:2});assert.equal((await control.wait(c.id)).phase,"complete");checks++;
  assert.deepEqual(readFileSync(join(control.directory(c.id),"sorting.json")),saved);checks++;
 }finally{releaseBatch();await control.close();}
 const dir=join(root,"http");
 lab=await startLab({root:dir});
 const req=async(path,{method="GET",body,headers={},auth=true}={})=>fetch(lab.origin+path,{method,headers:{...(auth?{"X-AetherEvo-Token":lab.token}:{}),...(body===undefined?{}:{"Content-Type":"application/json"}),...headers},body:body===undefined?undefined:JSON.stringify(body)});
 const expect=async(path,status,opts)=>{const r=await req(path,opts);assert.equal(r.status,status);checks++;return r;};
 const home=await expect("/",200,{auth:false});assert.match(await home.text(),/Research laboratory/);checks++;
 await expect("/api/v1/status",403,{auth:false});
 await expect("/api/v1/status",403,{headers:{Origin:"https://example.org"}});
 await expect("/api/v1/status",403,{headers:{"Sec-Fetch-Site":"cross-site"}});
 await expect("/api/v1/status",403,{headers:{"X-AetherEvo-Token":"x".repeat(64)}});
 await expect("/api/v1/campaigns",400,{method:"POST",body:{...raw,limits:{workUnits:1,caseSlots:1}}});
 await expect("/api/v1/campaigns",415,{method:"POST",body:raw,headers:{"Content-Type":"text/plain"}});
 await expect("/api/v1/campaigns",413,{method:"POST",body:{padding:"x".repeat(140000)}});
 const created=await (await expect("/api/v1/campaigns",201,{method:"POST",body:raw})).json(),id=created.campaign.id;
 const base="/api/v1/campaigns/"+id;
 const repeated=await (await expect("/api/v1/campaigns",200,{method:"POST",body:raw})).json();
 assert.equal(repeated.campaign.id,id);checks++;
 await expect(base+"/start",400,{method:"POST",body:{workers:9}});
 await expect(base+"/start",202,{method:"POST",body:{workers:2}});
 assert.equal((await lab.controller.wait(id)).phase,"complete");checks++;
 const detail=await (await expect(base,200)).json();assert.equal(detail.summary.completed,3);checks++;
 const workstation=await expect(base+"/workstation",200);assert.match(await workstation.text(),/AetherEvo Workstation/);checks++;
 await expect("/api/v1/campaigns/"+"f".repeat(64),404);
 await lab.close();lab=null;
 lab=await startLab({root:dir});
 assert.equal(lab.controller.detail(id).phase,"complete");checks++;
 assert.equal(lab.controller.detail(id).summary.completed,3);checks++;
 console.log(JSON.stringify({checks,api:"qualified",pauseResume:true,restartRecovery:true}));
}finally{if(lab)await lab.close();rmSync(root,{recursive:true,force:true});}
