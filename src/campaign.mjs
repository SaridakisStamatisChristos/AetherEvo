import {Worker} from "node:worker_threads";
import {integer,normalizePlan,summarizeCampaign} from "./campaign-model.mjs";
import {openCampaign,readCompleted,publishJob,acquireCoordinator} from "./campaign-store.mjs";
function runWorker(job,timeoutMs){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL("./campaign-worker.mjs",import.meta.url),{workerData:job,resourceLimits:{maxOldGenerationSizeMb:256,maxYoungGenerationSizeMb:32,stackSizeMb:4}});
    let done=false,message=null;
    const finish=(error,value)=>{
      if(done)return;done=true;clearTimeout(timer);
      if(error)reject(error);else resolve(value);
    };
    const timer=setTimeout(()=>{
      if(done)return;
      done=true;clearTimeout(timer);
      worker.terminate().then(()=>reject(Error("worker timeout: "+job.id)),reject);
    },timeoutMs);
    worker.on("message",m=>{message=m;});
    worker.on("error",e=>finish(e));
    worker.on("exit",code=>{
      if(done)return;
      if(code!==0||!message?.ok)finish(Error(message?.error??("worker exit "+code)));
      else finish(null,message.record);
    });
  });
}
async function runCampaign(raw,dir,{workers=2,maxJobs=256,timeoutMs=120000}={}){
  const plan=normalizePlan(raw);
  integer(workers,1,8,"workers");integer(maxJobs,0,256,"maxJobs");integer(timeoutMs,1,600000,"timeoutMs");
  const release=acquireCoordinator(dir);
  try{
    const manifest=openCampaign(dir,plan),existing=readCompleted(dir,manifest);
    summarizeCampaign(plan,existing);
    const completed=new Set(existing.map(r=>r.job.id));
    const pending=plan.jobs.filter(j=>!completed.has(j.id)).slice(0,maxJobs);
    for(let i=0;i<pending.length;i+=workers){
      const batch=pending.slice(i,i+workers);
      const outcomes=await Promise.allSettled(batch.map(j=>runWorker(j,timeoutMs)));
      const failures=[];
      for(let k=0;k<outcomes.length;k++){
        const outcome=outcomes[k];
        if(outcome.status==="fulfilled"){
          const record=outcome.value;
          if(JSON.stringify(record.job)!==JSON.stringify(batch[k]))throw Error("worker job mismatch");
          summarizeCampaign(plan,[record]);publishJob(dir,manifest,record);
        }else failures.push(batch[k].id+": "+String(outcome.reason?.message??outcome.reason));
      }
      if(failures.length)throw Error("campaign incomplete; resume after reviewing failures: "+failures.join("; "));
    }
    return summarizeCampaign(plan,readCompleted(dir,manifest));
  }finally{release();}
}
export {runWorker,runCampaign};
