import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {normalizePlan} from "../src/campaign-model.mjs";
import {executeJob} from "../src/campaign-job.mjs";
import {oracle} from "../src/register.mjs";
import {graphCases,graphClosure} from "../src/graph.mjs";
import {applyStencil} from "../src/stencil.mjs";
import {winnerSpec,lineage,buildCatalog,mergeCatalogs,exportRuntime,moduleSource,reportMarkdown} from "../src/catalog.mjs";
import {loadCatalog} from "../src/catalog-io.mjs";
import {runCampaign} from "../src/campaign.mjs";
function pureStudy(){
  const raw={schema:1,name:"workstation-qualification",limits:{workUnits:20000,caseSlots:4000000},jobs:[
    {id:"sorting",domain:"sorting",config:{width:4,budget:512,seed:1}},
    {id:"register",domain:"register",config:{task:"xor",budget:1024,seed:1}},
    {id:"expression",domain:"expression",config:{task:"affine",budget:1024,seed:1}},
    {id:"composition",domain:"composition",config:{task:"average",budget:2048}},
    {id:"graph",domain:"graph",config:{budget:128}},
    {id:"stencil",domain:"stencil",config:{task:"quadrature",budget:4096}},
    {id:"unsolved",domain:"sorting",config:{width:10,budget:1,maxLength:1}},
    {id:"repeat-stencil",domain:"stencil",config:{task:"quadrature",budget:4096}}
  ]};
  const plan=normalizePlan(raw),records=plan.jobs.map(executeJob),catalog=buildCatalog(plan,records);
  let checks=0;const eq=(a,b,m)=>{checks++;if(JSON.stringify(a)!==JSON.stringify(b))throw Error(m);};
  const ok=(x,m)=>{checks++;if(!x)throw Error(m);};
  const reject=(fn)=>{checks++;let hit=false;try{fn();}catch{hit=true;}if(!hit)throw Error("expected rejection");};
  eq(catalog.runs.length,8,"run count");eq(catalog.entries.length,7,"dedup");
  eq(catalog.entries.filter(e=>e.qualified).length,6,"qualified");
  const rejected=catalog.entries.find(e=>!e.qualified);reject(()=>moduleSource(rejected));
  const corrupted=JSON.parse(JSON.stringify(records[0]));corrupted.summary.failures++;
  reject(()=>winnerSpec(corrupted));
  const badLineage=JSON.parse(JSON.stringify(records[0]));badLineage.result.history[0].parents=[0];reject(()=>lineage(badLineage));
  const partial=buildCatalog(plan,records.slice(0,1));eq(partial.summary.pending,7,"partial");
  eq(reportMarkdown(catalog),reportMarkdown(catalog),"deterministic report");
  const results=[];
  for(const entry of catalog.entries.filter(e=>e.qualified)){
    const {domain,contract,program}=entry;
    let cases=0;
    const check=(args,expected)=>{eq(exportRuntime(entry,...args),expected,"export differential");cases++;};
    if(domain==="sorting"){
      for(let mask=0;mask<2**contract.width;mask++){const a=Array.from({length:contract.width},(_,i)=>(mask>>i)&1);check([a],a.slice().sort((x,y)=>x-y));}
      check([[3,-1,3,0]],[-1,0,3,3]);
    }else if(["register","expression","composition"].includes(domain)){
      for(let a=0;a<2**contract.bits;a++)for(let b=0;b<2**contract.bits;b++)check([a,b],oracle(contract.task,contract.bits,a,b));
    }else if(domain==="graph"){
      for(const {rows,set} of graphCases(4))check([4,rows,set],graphClosure(program,4,rows,set).set);
    }else{
      for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(let c=-2;c<=2;c++)check([[a,b,c]],applyStencil(program,[a,b,c]));
    }
    results.push({domain,cases,verification:entry.verification});
  }
  return {checks,qualified:catalog.entries.filter(e=>e.qualified).length,distinct:catalog.entries.length,runs:catalog.runs.length,results};
}
const evidence=pureStudy();
assert.deepEqual(evidence,JSON.parse(readFileSync(new URL("../evidence/catalog.json",import.meta.url),"utf8")).result);
const root=mkdtempSync(join(tmpdir(),"aetherevo-catalog-"));
try{
  const raw={schema:1,name:"export-test",limits:{workUnits:4096,caseSlots:1000000},jobs:[
    {id:"sort",domain:"sorting",config:{budget:512,seed:1}},
    {id:"xor",domain:"register",config:{task:"xor",budget:1024,seed:1}},
    {id:"graph",domain:"graph",config:{budget:128}},
    {id:"derivative",domain:"stencil",config:{task:"derivative",budget:256}},
    {id:"affine",domain:"expression",config:{task:"affine",budget:1024,seed:1}}]};
  await runCampaign(raw,root,{workers:2});
  const catalog=loadCatalog(root);
  const second=join(root,"second-campaign");
  await runCampaign({...raw,name:"export-test-second"},second,{workers:2});
  const combined=mergeCatalogs([catalog,loadCatalog(second)]);
  assert.equal(combined.entries.length,catalog.entries.length);
  assert.equal(combined.runs.length,catalog.runs.length*2);
  assert.equal(combined.entries[0].sources.length,2);
  assert.equal(new Set(combined.runs.map(r=>r.jobId)).size,combined.runs.length);
  assert.throws(()=>mergeCatalogs([catalog,catalog]),/duplicate/);
  assert.equal(catalog.entries.filter(e=>e.qualified).length,5);
  for(const e of catalog.entries){
    const mod=await import("data:text/javascript;base64,"+Buffer.from(moduleSource(e)).toString("base64"));
    const args=e.domain==="sorting"?[[3,1,0,2]]:e.domain==="graph"?[3,[2,4,0],1]:e.domain==="stencil"?[[1,2,3]]:[3,5];
    assert.deepEqual(mod.execute(...args),exportRuntime(e,...args));
    assert.deepEqual(mod.contract,e.contract);
  }
  console.log(JSON.stringify({checks:evidence.checks,qualified:evidence.qualified,standaloneModules:5,mergedCampaigns:2}));
}finally{rmSync(root,{recursive:true,force:true});}
