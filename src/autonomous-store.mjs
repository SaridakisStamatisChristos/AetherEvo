import {existsSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {digest,publish,readRecord,acquireCoordinator} from "./campaign-store.mjs";
import {cycleConfig,objectiveAt,expandMacro,updateKnowledge,cycleRound,summarizeCycle,proveWidths} from "./autonomous-core.mjs";
import {inspectWord} from "./wide-word.mjs";
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function checkRun(run,library,objective,c){
 if(!run||!Array.isArray(run.history)||run.history.length<1||run.history.length>c.budget||run.stats?.candidates!==run.history.length)throw Error("round search history");
 const stats={evaluated:0,duplicates:0,rejected:0,sampleCases:0,expandedWork:0,proofAttempts:0};
 for(const [i,e] of run.history.entries()){
  if(e?.id!==i||!Number.isInteger(e.surface)||e.surface<0||e.surface>c.maxSurface||!Array.isArray(e.parents)||Array.from(e.parents).some(p=>!Number.isInteger(p)||p<0||p>=i))throw Error("round lineage");
  if(e.status==="rejected"){stats.rejected++;continue;}
  if(e.status==="duplicate"){stats.duplicates++;continue;}
  if(e.status!=="evaluated"||typeof e.sampleMatch!=="boolean")throw Error("round candidate status");
  const body=expandMacro(e.term,library),cost=inspectWord(body).cost;
  if(!equal(body,e.body)||cost!==e.expandedCost||cost>c.maxExpanded)throw Error("round expanded cost");
  stats.evaluated++;stats.sampleCases+=32;stats.expandedWork+=32*(1+cost);
  if(e.proofs){if(!e.sampleMatch||!Array.isArray(e.proofs)||!e.proofs.length||e.proofs.length>4)throw Error("round proof metadata");stats.proofAttempts++;}
 }
 for(const k of Object.keys(stats))if(stats[k]!==run.stats[k])throw Error("round accounting: "+k);
 if(stats.proofAttempts>c.proofBudget||run.stats.solved!==Boolean(run.best))throw Error("round proof budget");
 const proved=run.history.filter(e=>e.proofs?.length===4&&e.proofs.every(p=>p.status==="proved"));
 if(proved.length!==(run.best?1:0)||run.best&&!equal(proved[0],run.best))throw Error("round proof outcome");
 if(run.best){
  const b=run.best;if(!Number.isInteger(b.id)||!equal(run.history[b.id],b)||b.id!==run.history.length-1||b.status!=="evaluated")throw Error("round winner");
  const proof=proveWidths(b.body,objective.target,c);if(proof.length!==4||proof.some(p=>p.status!=="proved")||!equal(proof,b.proofs))throw Error("round winner proof");
 }
}
function verifyRound(record,config,index,library){
 if(record.index!==index||!equal(record.objective,objectiveAt(config,index)))throw Error("round objective");
 checkRun(record.fixed,[],record.objective,config);checkRun(record.growing,library,record.objective,config);
 const next=updateKnowledge(library,record.growing,record.objective,config);
 if(!equal(next.library,record.library)||!equal(next.decision,record.decision))throw Error("round knowledge transition");
 return next.library;
}
function runAutonomousCycle(raw,dir,{maxRounds=16}={}){
 const config=cycleConfig(raw);
 if(!Number.isSafeInteger(maxRounds)||maxRounds<0||maxRounds>16)throw RangeError("max rounds");
 const release=acquireCoordinator(dir);
 try{
  const manifest={schema:1,engine:"autonomous-cycle-v1",config},id=digest(JSON.stringify(manifest)),identity={...manifest,id},path=join(dir,"manifest.json");
  if(!existsSync(path))publish(path,identity);
  if(!equal(readRecord(path),identity))throw Error("cycle manifest mismatch");
  let library=[],previous=id,executed=0;const rounds=[];
  const files=new Set(readdirSync(dir).filter(x=>/^round-\d\d\.json$/.test(x)));
  for(let i=0;i<config.rounds;i++){
   const name="round-"+String(i).padStart(2,"0")+".json",file=join(dir,name);
   let record;
   if(files.has(name)){
    const envelope=readRecord(file);
    if(envelope.id!==id||envelope.previous!==previous||envelope.index!==i)throw Error("cycle chain mismatch");
    record=envelope.record;files.delete(name);
   }else{
    if(files.size)throw Error("cycle checkpoint gap");
    if(executed>=maxRounds)break;
    record=cycleRound(config,i,library);executed++;
    verifyRound(record,config,i,library);
    publish(file,{id,index:i,previous,record});
   }
   library=verifyRound(record,config,i,library);
   previous=digest(JSON.stringify({id,index:i,previous,record}));
   rounds.push(record);
  }
  if(files.size)throw Error("unexpected cycle checkpoint");
  return summarizeCycle(config,rounds,library);
 }finally{release();}
}
export {runAutonomousCycle,verifyRound};
