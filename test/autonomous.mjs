import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {autonomousStudy,campaignStudy,runAutonomousCycle,cycleConfig,objectiveAt,macroSearch} from "aetherevo";
import {readRecord,publish} from "../src/campaign-store.mjs";
const expected=JSON.parse(readFileSync(new URL("../evidence/autonomous-multiseed.json",import.meta.url),"utf8"));
assert.deepEqual(campaignStudy(),expected);
assert.deepEqual(autonomousStudy(),expected.runs[0]);
function exhaustiveCycleModules(study){
 // Separate small-word integer interpreter; neither BigInt interpreter nor BDD engine is used.
 function run(t,a,b){
  const op=t[0];if(op==="arg")return t[1]===0?a:b;if(op==="const")return Number(BigInt(t[1])%256n);
  const x=run(t[1],a,b),y=t.length===3?run(t[2],a,b):0;
  switch(op){
   case "add":return (x+y)%256;case "sub":return (x-y+256)%256;case "not":return 255-x;
   case "shl1":return (2*x)%256;case "shr1":return Math.floor(x/2);
   case "xor":case "and":case "or":{let z=0;for(let i=0;i<8;i++){const u=Math.floor(x/2**i)%2,v=Math.floor(y/2**i)%2;if(op==="xor"?u!==v:op==="and"?u&&v:u||v)z+=2**i;}return z;}
   default:throw Error("unexpected proof fragment");
  }
 }
 let modules=0,cases=0;
 for(const r of study.runs)for(const m of r.library){
  const target=r.rows.find(x=>x.objective.id===m.source).objective.target;
  for(let a=0;a<256;a++)for(let b=0;b<256;b++){if(run(m.body,a,b)!==run(target,a,b))throw Error("exhaustive mismatch");cases++;}
  modules++;
 }
 return {modules,cases};
}
const exhaustive=exhaustiveCycleModules(expected);assert.deepEqual(exhaustive,{"modules":13,"cases":851968});console.log(JSON.stringify({exhaustive}));
const root=mkdtempSync(join(tmpdir(),"aether-cycle-")),a=join(root,"a"),b=join(root,"b");
let checks=2;const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};
try{
 const config=cycleConfig({rounds:4,budget:4096});
 const p=runAutonomousCycle(config,a,{maxRounds:2});eq(p.completed,2);
 eq(runAutonomousCycle(config,a,{maxRounds:0}),p);
 const first=readFileSync(join(a,"round-00.json"));
 const full=runAutonomousCycle(config,a),fresh=runAutonomousCycle(config,b);
 eq(full,fresh);eq(full.completed,4);eq(full.totals.growing.solved,4);eq(full.totals.fixed.solved,2);
 eq(first,readFileSync(join(a,"round-00.json")));
 for(let i=0;i<4;i++){const name="round-0"+i+".json";eq(readFileSync(join(a,name)),readFileSync(join(b,name)));}
 assert.throws(()=>runAutonomousCycle({...config,seed:18},a),/manifest mismatch/);checks++;
 const last=join(a,"round-03.json"),record=readRecord(last);record.record.growing.stats.expandedWork++;rmSync(last);publish(last,record);
 assert.throws(()=>runAutonomousCycle(config,a),/accounting/);checks++;
 const gap=join(b,"round-01.json");rmSync(gap);assert.throws(()=>runAutonomousCycle(config,b),/gap/);checks++;
 const limited=macroSearch(objectiveAt(config,0),[],{...config,budget:4,nodeLimit:100});eq(limited.best,null);
 console.log(JSON.stringify({checks,totals:expected.totals,byteIdentical:true,recovery:true}));
}finally{rmSync(root,{recursive:true,force:true});}
