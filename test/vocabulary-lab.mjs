import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {startLab,enumerateVocabularyInputs,executeVocabulary,vocabularyModuleSource,runVocabularyCurriculum,emptyVocabulary,searchVocabulary,promoteDiscovery} from "aetherevo";
import {createVocabularyController} from "../src/vocabulary-lab.mjs";
const root=mkdtempSync(join(tmpdir(),"aetherevo-vocab-lab-"));
const raw={schema:1,name:"lab-test",bits:3,tasks:["gray","gray-next","gray-vector","gray-vector-sum"],options:{budget:1000,maxWork:20000000,ops:["add","sub","xor","shr1","shl1","and","or","not","pair","first","second","sum","get"]}};
let lab,checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};
try{
 let entered,release;const seen=new Promise(r=>entered=r),gate=new Promise(r=>release=r);
 const c=createVocabularyController(join(root,"pause"),{runner:async(...a)=>{entered();await gate;return runVocabularyCurriculum(...a,{maxStages:1});}});
 try{const id=c.create(raw).curriculum.id;c.start(id);await seen;eq(c.pause(id).phase,"pausing");release();eq((await c.wait(id)).summary.completed,1);eq(c.detail(id).phase,"paused");c.start(id);eq((await c.wait(id)).phase,"complete");}finally{release();await c.close();}
 lab=await startLab({root:join(root,"lab")});
 const req=async(path,status,body,auth=true)=>{const r=await fetch(lab.origin+path,{method:body===undefined?"GET":"POST",headers:{...(auth?{"X-AetherEvo-Token":lab.token}:{}),...(body===undefined?{}:{"Content-Type":"application/json"})},body:body===undefined?undefined:JSON.stringify(body)});eq(r.status,status);return r;};
 await req("/vocabulary",200,undefined,false);await req("/api/v1/curricula",403,undefined,false);
 const {curriculum}=await (await req("/api/v1/curricula",201,raw)).json(),id=curriculum.id,path="/api/v1/curricula/"+id;
 await req("/api/v1/curricula",200,raw);await req(path+"/start",202,{});
 // Shared execution lease blocks legacy campaigns while a vocabulary worker is active.
 const old=lab.controller.create({schema:1,name:"old",limits:{workUnits:64,caseSlots:1024},jobs:[{id:"s",domain:"sorting",config:{width:4,budget:64}}]}).campaign;
 assert.throws(()=>lab.controller.start(old.id,{}),/active/);checks++;
 eq((await lab.vocabulary.wait(id)).phase,"complete");
 const library=await (await req(path+"/library",200)).json();eq(library.modules.length,4);
 for(const m of library.modules){
  const source=await (await req(path+"/module/"+m.id,200)).text();
  const mod=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
  eq(mod.contract.cost,m.cost);
  for(const [i,args] of enumerateVocabularyInputs(m.task.inputs,3).entries())eq(mod.execute(...args),m.task.table[i]);
 }
 const bad=structuredClone(library);bad.modules[0].cost++;assert.throws(()=>vocabularyModuleSource(bad,"m0"));checks++;
 await req(path+"/module/m99",404);const candidate=await (await req(path+"/candidate/0/growing/0",200)).json();eq(candidate.id,0);
 await req(path+"/candidate/0/fixed/99999",404);
 assert.match(await (await req(path+"/report",200)).text(),/Qualified modules/);checks++;
 await lab.close();lab=null;lab=await startLab({root:join(root,"lab")});eq(lab.vocabulary.detail(id).phase,"complete");eq(lab.vocabulary.library(id),library);
 const evidence=JSON.parse(readFileSync(new URL("../evidence/vocabulary-study.json",import.meta.url),"utf8"));
 let exportedModules=0,exportedCases=0;
 for(const lib of evidence.libraries)for(const m of lib.modules){
  const source=vocabularyModuleSource(lib,m.id);
  const mod=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
  eq(mod.contract.bits,lib.bits);eq(mod.contract.cost,m.cost);
  for(const [i,args] of enumerateVocabularyInputs(m.task.inputs,lib.bits).entries()){eq(mod.execute(...args),m.task.table[i]);exportedCases++;}
  exportedModules++;
 }
 eq(exportedModules,12);eq(exportedCases,728);
 // Additional portable structured-data contracts, synthesized rather than inserted.
 const models=[
  {name:"heap-second",inputs:["heap"],output:"u",ops:["heap-pop","heap-min"],oracle:([v])=>v.slice().sort((a,b)=>a-b)[1]??0},
  {name:"dict-default",inputs:["dict","u"],output:"u",ops:["dict-get","dict-has","if-u"],oracle:([v,k])=>k<2&&v[k]!==null?v[k]:1}
 ];
 let structureCases=0;
 for(const model of models){
  const cases=enumerateVocabularyInputs(model.inputs,2),task={name:model.name,bits:2,inputs:model.inputs,output:model.output,table:cases.map(model.oracle)};
  const cold=emptyVocabulary(2),run=searchVocabulary(task,cold,{budget:1000,ops:model.ops,controls:[]});
  eq(run.stats.solved,true);
  const lib=promoteDiscovery(cold,run).library,source=vocabularyModuleSource(lib,"m0");
  const mod=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
  for(const [i,args] of cases.entries()){eq(mod.execute(...args),task.table[i]);structureCases++;}
 }
 eq(structureCases,145);
 console.log(JSON.stringify({checks,modules:4,exportedModules,exportedCases,structureCases,standalone:true,sharedExecutionLease:true,pauseResume:true,restart:true}));
}finally{if(lab)await lab.close();rmSync(root,{recursive:true,force:true});}
