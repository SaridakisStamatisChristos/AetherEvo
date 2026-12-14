import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {normalizeJob,normalizePlan,summarizeCampaign} from "../src/campaign-model.mjs";
import {runCampaign} from "../src/campaign.mjs";
import {openCampaign,readCompleted,readRecord,acquireCoordinator} from "../src/campaign-store.mjs";
import {executeJob} from "../src/campaign-job.mjs";
function pureTests(){
  let checks=0;const ok=(v,m)=>{checks++;if(!v)throw Error(m);};
  const rejects=(f,m)=>{let hit=false;try{f();}catch{hit=true;}ok(hit,m);};
  const raw={schema:1,name:"test",limits:{workUnits:100,caseSlots:100000},jobs:[{id:"a",domain:"sorting",config:{budget:16}},{id:"b",domain:"graph",config:{budget:32}}]};
  const p=normalizePlan(raw);
  ok(p.reserved.workUnits===48&&p.reserved.caseSlots===16640,"reservation");
  rejects(()=>normalizePlan({...raw,limits:{workUnits:47,caseSlots:100000}}),"work cap");
  rejects(()=>normalizePlan({...raw,limits:{workUnits:100,caseSlots:16639}}),"case cap");
  rejects(()=>normalizePlan({...raw,jobs:[raw.jobs[0],raw.jobs[0]]}),"duplicate");
  rejects(()=>normalizeJob({id:"../a",domain:"sorting"}),"path");
  for(const id of ["manifest","con","prn","aux","nul","com1","com9","lpt1","lpt9"])rejects(()=>normalizeJob({id,domain:"sorting"}),"reserved filename");
  rejects(()=>normalizeJob({id:"a",domain:"sorting",config:{budget:0}}),"budget");
  rejects(()=>normalizeJob({id:"a",domain:"expression",config:{maxDepth:7}}),"depth");
  rejects(()=>normalizeJob({id:"a",domain:"register",config:{strategy:"bad"}}),"strategy");
  rejects(()=>normalizeJob({id:"a",domain:"graph",config:{n:4}}),"graph bound");
  rejects(()=>normalizeJob({id:"a",domain:"composition",config:{extra:true}}),"unknown config");
  rejects(()=>normalizePlan({...raw,jobs:Array(2)}),"sparse jobs");
  const rec=j=>({schema:1,job:j,summary:{workUnits:1,failures:0,cost:1,solved:true},result:{}});
  const a=rec(p.jobs[0]),b=rec(p.jobs[1]);
  ok(summarizeCampaign(p,[]).pending===2,"empty");
  ok(summarizeCampaign(p,[b]).rows[0].status==="pending","ordered");
  ok(JSON.stringify(summarizeCampaign(p,[b,a]))===JSON.stringify(summarizeCampaign(p,[a,b])),"deterministic order");
  ok(summarizeCampaign(p,[a,b]).state==="complete","complete");
  rejects(()=>summarizeCampaign(p,[a,a]),"duplicate records");
  rejects(()=>summarizeCampaign(p,[{...a,summary:{...a.summary,workUnits:17}}]),"record cap");
  rejects(()=>summarizeCampaign(p,[{...a,summary:{...a.summary,solved:false}}]),"record mismatch");
  return checks;
}
const root=mkdtempSync(join(tmpdir(),"aetherevo-campaign-"));
const raw={schema:1,name:"qualification",limits:{workUnits:512,caseSlots:100000},jobs:[
  {id:"sort",domain:"sorting",config:{budget:64}},
  {id:"register",domain:"register",config:{task:"xor",budget:64}},
  {id:"expression",domain:"expression",config:{task:"affine",budget:64}},
  {id:"composition",domain:"composition",config:{task:"average",budget:64}},
  {id:"graph",domain:"graph",config:{budget:64,maxOps:2}}
]};
let checks=pureTests();
const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};
try{
  const a=join(root,"serial"),b=join(root,"parallel"),c=join(root,"timeout");
  const partial=await runCampaign(raw,a,{workers:1,maxJobs:2});
  eq(partial.completed,2);eq(partial.pending,3);
  const saved=readFileSync(join(a,"sort.json"));
  const status=await runCampaign(raw,a,{maxJobs:0});eq(status,partial);
  const serial=await runCampaign(raw,a,{workers:1});
  eq(serial.completed,5);eq(readFileSync(join(a,"sort.json")),saved);
  const parallel=await runCampaign(raw,b,{workers:3});
  eq(serial,parallel);eq(await runCampaign(raw,b,{workers:2}),parallel);
  for(const job of normalizePlan(raw).jobs){
    eq(readFileSync(join(a,job.id+".json")),readFileSync(join(b,job.id+".json")));
    const record=readRecord(join(a,job.id+".json")).record;
    eq(record,executeJob(job));
  }
  await assert.rejects(runCampaign({...raw,name:"changed"},a),/manifest mismatch/);checks++;
  const release=acquireCoordinator(a);
  try{await assert.rejects(runCampaign(raw,a),{code:"EEXIST"});checks++;}finally{release();}
  await assert.rejects(runCampaign(raw,c,{workers:1,timeoutMs:1}),/timeout/);checks++;
  eq(existsSync(join(c,"sort.json")),false);eq(existsSync(join(c,"coordinator.lock")),false);
  eq(await runCampaign(raw,c,{workers:2}),serial);
  const corrupt=JSON.parse(readFileSync(join(b,"sort.json"),"utf8"));corrupt.payload+=" ";
  writeFileSync(join(b,"sort.json"),JSON.stringify(corrupt));
  await assert.rejects(runCampaign(raw,b),/checksum/);checks++;
  eq(existsSync(join(b,"coordinator.lock")),false);
  console.log(JSON.stringify({checks,serial,parallelIdentical:true,recoveredAfterTimeout:true}));
}finally{rmSync(root,{recursive:true,force:true});}
