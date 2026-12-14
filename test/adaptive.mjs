import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {stencilContract,stencilCheck,synthesizeStencil,applyStencil,verifyPolynomials} from "../src/stencil.mjs";
import {ARMS,chooseArm,adaptiveConfig,planRound,roundEvidence} from "../src/adaptive-model.mjs";
import {runAdaptive} from "../src/adaptive.mjs";
import {normalizeJob,normalizePlan,summarizeCampaign} from "../src/campaign-model.mjs";
import {executeJob} from "../src/campaign-job.mjs";
function pureTests(){
  let checks=0;const ok=(v,m)=>{checks++;if(!v)throw Error(m);};
  const rejects=(fn,m)=>{let hit=false;try{fn();}catch{hit=true;}ok(hit,m);};
  const results=[];
  for(const task of ["quadrature","derivative"]){
    const runs=["cegis","fixed","full"].map(method=>synthesizeStencil({task,method}));
    for(const r of runs){
      ok(r.best.failures===0,"solution");ok(r.stats.firstSolvedAt!==null,"first");
      ok(r.stats.checks<=r.stats.evaluations*stencilContract(task).degrees.length,"check bound");
      for(const c of r.history){
        ok(c.tests.length>0,"tests");
        ok(c.witness===null?c.solved:!c.solved,"witness");
        if(c.witness)ok(!stencilCheck(task,c,c.witness.degree).pass,"valid counterexample");
      }
      const verification=verifyPolynomials(task,r.best);ok(verification.failures===0,"polynomials");
      results.push({task,method:r.config.method,best:r.best,stats:r.stats,verification});
    }
    ok(JSON.stringify(runs[0].best)===JSON.stringify(runs[1].best)&&JSON.stringify(runs[0].best)===JSON.stringify(runs[2].best),"same winner");
    ok(runs[0].stats.checks<=runs[2].stats.checks,"full comparison");
    ok(synthesizeStencil({task,budget:1}).best.failures>0,"bounded failure");
  }
  rejects(()=>synthesizeStencil({budget:0}),"budget");
  rejects(()=>synthesizeStencil({method:"bad"}),"method");
  rejects(()=>applyStencil({weights:[1,2,3],denominator:0},[1,2,3]),"zero denominator");
  const q=results[0].best;
  ok(applyStencil(q,[1,0,1])===1/3,"quadratic average");
  ok(applyStencil(q,[1,0,1])!==1/5,"quartic counterexample");
  ok(chooseArm([]).arm===ARMS[0],"initial");
  const prior=[];const decisions=[];
  for(let i=0;i<8;i++){
    const planned=planRound({rounds:8},prior);
    const rows=planned.decisions.map(d=>({id:d.task,status:"complete",solved:d.arm==="composition-hybrid",failures:d.arm==="composition-hybrid"?0:1,cost:2,workUnits:1024}));
    const ev=roundEvidence(planned,{state:"complete",rows});prior.push(ev);decisions.push(planned.decisions.map(d=>d.arm));
  }
  ok(decisions.slice(0,3).every((a,i)=>a.every(x=>x===ARMS[i])),"initial arm coverage");
  ok(decisions[3].every(x=>x==="composition-hybrid"),"evidence selection");
  ok(decisions[5].every(x=>x!=="composition-hybrid"),"forced exploration");
  rejects(()=>planRound({rounds:1},prior),"round cap");
  rejects(()=>adaptiveConfig({seed:0xffffffff}),"seed overflow");
  rejects(()=>roundEvidence({},{state:"pending"}),"incomplete");
  return {checks,results,syntheticPlannerDecisions:decisions};
}
function realStudy(){
 const config=adaptiveConfig({rounds:6,budget:2048}),prior=[],rounds=[];
 for(let i=0;i<config.rounds;i++){
   const planned=planRound(config,prior);
   const p=normalizePlan(planned.plan);
   const records=p.jobs.map(executeJob),summary=summarizeCampaign(p,records),evidence=roundEvidence(planned,summary);
   rounds.push({planned,evidence});prior.push(evidence);
 }
 return {config,rounds,observations:prior.flatMap(r=>r.observations).length,solved:prior.flatMap(r=>r.observations).filter(o=>o.solved).length,workUnits:prior.flatMap(r=>r.observations).reduce((s,o)=>s+o.workUnits,0)};
}
const study=realStudy();
assert.deepEqual(study,JSON.parse(readFileSync(new URL('../evidence/adaptive-study.json',import.meta.url),'utf8')).result);
const evidence=pureTests();
assert.deepEqual(evidence,JSON.parse(readFileSync(new URL("../evidence/stencil.json",import.meta.url),"utf8")).result);
const job=normalizeJob({id:"quadrature",domain:"stencil",config:{task:"quadrature",budget:4096}});
const record=executeJob(job);assert.equal(record.summary.solved,true);
assert.equal(record.summary.workUnits,record.result.stats.evaluations);
const root=mkdtempSync(join(tmpdir(),"aetherevo-adaptive-"));
try{
  const config={rounds:4,budget:128};
  const a=join(root,"a"),b=join(root,"b");
  assert.equal((await runAdaptive(config,a,{maxRounds:2,workers:1})).completedRounds,2);
  const first=readFileSync(join(a,"decision-0.json"));
  const resumed=await runAdaptive(config,a,{workers:2});
  const fresh=await runAdaptive(config,b,{workers:3});
  assert.deepEqual(resumed,fresh);assert.equal(resumed.state,"complete");
  assert.deepEqual(readFileSync(join(a,"decision-0.json")),first);
  await assert.rejects(runAdaptive({...config,rounds:5},a),/manifest mismatch/);
  const path=join(a,"evidence-0.json"),corrupt=JSON.parse(readFileSync(path,"utf8"));corrupt.payload+=" ";
  writeFileSync(path,JSON.stringify(corrupt));
  await assert.rejects(runAdaptive(config,a),/checksum/);
  console.log(JSON.stringify({checks:evidence.checks+9,adaptive:resumed}));
}finally{rmSync(root,{recursive:true,force:true});}
