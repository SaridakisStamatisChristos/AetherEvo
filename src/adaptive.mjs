import {join} from "node:path";
import {existsSync} from "node:fs";
import {adaptiveConfig,planRound,roundEvidence} from "./adaptive-model.mjs";
import {runCampaign} from "./campaign.mjs";
import {publish,readRecord,acquireCoordinator,digest} from "./campaign-store.mjs";
async function runAdaptive(raw,dir,{workers=2,maxRounds=32,timeoutMs=120000}={}){
  const config=adaptiveConfig(raw);
  if(!Number.isSafeInteger(maxRounds)||maxRounds<0||maxRounds>32)throw new RangeError("maxRounds");
  const release=acquireCoordinator(dir);
  try{
    const manifest={schema:1,engine:"adaptive-v1",config},path=join(dir,"adaptive.json");
    if(!existsSync(path))publish(path,manifest);
    if(JSON.stringify(readRecord(path))!==JSON.stringify(manifest))throw Error("adaptive manifest mismatch");
    const id=digest(JSON.stringify(manifest)),prior=[];
    let executed=0;
    for(let i=0;i<config.rounds;i++){
      const planned=planRound(config,prior),roundDir=join(dir,"round-"+i),decisionPath=join(dir,"decision-"+i+".json"),evidencePath=join(dir,"evidence-"+i+".json");
      const decision={id,planned};
      if(existsSync(decisionPath)&&JSON.stringify(readRecord(decisionPath))!==JSON.stringify(decision))throw Error("adaptive decision mismatch");
      if(existsSync(evidencePath)){
        if(!existsSync(decisionPath))throw Error("missing decision");
        // Verify the underlying immutable campaign checkpoints, not only the cached summary.
        const summary=await runCampaign(planned.plan,roundDir,{workers,maxJobs:0,timeoutMs});
        const expected={id,evidence:roundEvidence(planned,summary)};
        if(JSON.stringify(readRecord(evidencePath))!==JSON.stringify(expected))throw Error("adaptive evidence mismatch");
        prior.push(expected.evidence);continue;
      }
      if(executed>=maxRounds)break;
      if(!existsSync(decisionPath))publish(decisionPath,decision);
      const summary=await runCampaign(planned.plan,roundDir,{workers,timeoutMs});
      const evidence=roundEvidence(planned,summary);
      publish(evidencePath,{id,evidence});prior.push(evidence);executed++;
    }
    return {schema:1,config,completedRounds:prior.length,state:prior.length===config.rounds?"complete":"pending",reservedWorkUnits:config.rounds*config.budget*3,reservedCaseSlots:config.rounds*config.budget*3*2**(2*config.bits),history:prior};
  }finally{release();}
}
export {runAdaptive};
