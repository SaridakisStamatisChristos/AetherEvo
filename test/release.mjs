import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import * as sdk from "aetherevo";
import {winnerSpec} from "../src/catalog.mjs";
import {executeJob} from "../src/campaign-job.mjs";
import {normalizeJob} from "../src/campaign-model.mjs";
const plan=JSON.parse(readFileSync(new URL("../examples/release-campaign.json",import.meta.url),"utf8"));
const root=mkdtempSync(join(tmpdir(),"aetherevo-release-"));
let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};
const reject=(f,pattern)=>{assert.throws(f,pattern);checks++;};
try{
 const a=join(root,"serial"),b=join(root,"parallel");
 const first=await sdk.runCampaign(plan,a,{workers:1,maxJobs:3});eq(first.completed,3);
 const serial=await sdk.runCampaign(plan,a,{workers:1}),parallel=await sdk.runCampaign(plan,b,{workers:4});
 eq(serial,parallel);eq(serial.completed,8);eq(serial.solved,7);
 const catalog=sdk.loadCatalog(a);eq(catalog.entries.filter(e=>e.qualified).length,7);
 for(const job of plan.jobs)eq(readFileSync(join(a,job.id+".json")),readFileSync(join(b,job.id+".json")));
 const cases={sorting:[[[4,1,-1,1]],[-1,1,1,4]],register:[[3,5],6],expression:[[3,5],14],composition:[[15,13],14],graph:[[4,[2,4,8,0],1],15],stencil:[[[1,0,1]],1/3],feedback:[[4,0,3],{states:[0,1,2,3,3],actions:[1,1,1,0]}]};
 for(const e of catalog.entries){
   if(!e.qualified){reject(()=>sdk.moduleSource(e),/not qualified/);reject(()=>sdk.moduleSource({...e,qualified:true}),/revalidation/);continue;}
   const source=sdk.moduleSource(e),mod=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
   const [args,expected]=cases[e.domain];eq(mod.execute(...args),expected);eq(mod.contract,e.contract);
   if(e.domain==="graph")reject(()=>sdk.moduleSource({...e,contract:{...e.contract,maxVerifiedVertices:16}}),/scope/);
   if(e.domain==="feedback")reject(()=>sdk.moduleSource({...e,contract:{...e.contract,maxVerifiedStates:17}}),/scope/);
 }
 const record=executeJob(normalizeJob(plan.jobs[0]));
 const bad=structuredClone(record);bad.result.best.id=bad.result.history.length;reject(()=>winnerSpec(bad),/absent/);
 const falseBest=structuredClone(record);falseBest.result.history[falseBest.result.best.id].network=[];reject(()=>winnerSpec(falseBest),/absent/);
 reject(()=>sdk.graphVerify(["current"],5),/bound/);
 reject(()=>sdk.applyStencil({weights:[1,4,1],denominator:6},Array(3)),/samples/);
 eq(sdk.renderWorkstation(catalog).includes("Download executable JavaScript"),true);
 eq(sdk.reportMarkdown(catalog).includes("Qualified distinct algorithms: 7"),true);
 console.log(JSON.stringify({checks,completed:serial.completed,solved:serial.solved,qualified:7,domains:catalog.entries.filter(e=>e.qualified).map(e=>e.domain),workUnits:serial.consumedWorkUnits,serialParallelByteIdentical:true}));
}finally{rmSync(root,{recursive:true,force:true});}
