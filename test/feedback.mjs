import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validatePolicy,feedbackAction,feedbackTrace,feedbackEvaluate,synthesizeFeedback,verifyFeedback} from "../src/feedback.mjs";
import {normalizePlan} from "../src/campaign-model.mjs";
import {executeJob} from "../src/campaign-job.mjs";
import {buildCatalog,exportRuntime,moduleSource} from "../src/catalog.mjs";
function feedbackTests(){
  let checks=0;const eq=(a,b)=>{checks++;if(JSON.stringify(a)!==JSON.stringify(b))throw Error("feedback test");};const rejects=fn=>{let hit=false;try{fn()}catch{hit=true}eq(hit,true);};
  const run=synthesizeFeedback(),policy=run.best.policy;
  eq(run.best.score.failures,0);eq(run.stats.bankSize,972);eq(verifyFeedback(policy).failures,0);
  eq(synthesizeFeedback(),run);
  for(let n=2;n<=16;n++){
    eq(feedbackEvaluate(policy,n).failures,0);
    for(let s=0;s<n;s++)for(let t=0;t<n;t++){
      const trace=feedbackTrace(policy,n,s,t);
      eq(trace.states[n],t);eq(trace.states.indexOf(t),Math.abs(s-t));
    }
  }
  eq(feedbackEvaluate({thresholds:[0,1],actions:[0,0,0]},4).failures,12);
  eq(synthesizeFeedback({budget:1}).best.score.failures>0,true);
  rejects(()=>validatePolicy({thresholds:[0,0],actions:[-1,0,1]}));rejects(()=>feedbackTrace(policy,17,0,0));rejects(()=>feedbackTrace(policy,4,0,4));rejects(()=>synthesizeFeedback({budget:0}));
  return {checks,best:run.best,stats:run.stats,verification:verifyFeedback(policy)};
}
const evidence=feedbackTests();
assert.deepEqual(evidence,JSON.parse(readFileSync(new URL("../evidence/feedback.json",import.meta.url),"utf8")).result);
const plan=normalizePlan({schema:1,name:"feedback-test",limits:{workUnits:1024,caseSlots:100000},jobs:[{id:"feedback",domain:"feedback",config:{budget:1024}}]});
const record=executeJob(plan.jobs[0]),catalog=buildCatalog(plan,[record]),entry=catalog.entries[0];
assert.equal(entry.qualified,true);
const mod=await import("data:text/javascript;base64,"+Buffer.from(moduleSource(entry)).toString("base64"));
for(let n=2;n<=16;n++)for(let s=0;s<n;s++)for(let t=0;t<n;t++){
 const expected=feedbackTrace(entry.program,n,s,t);
 assert.deepEqual(exportRuntime(entry,n,s,t),expected);
 assert.deepEqual(mod.execute(n,s,t),expected);
}
console.log(JSON.stringify({checks:evidence.checks,standalone:true,verification:evidence.verification}));
