import {mkdirSync,readdirSync,lstatSync,realpathSync,existsSync} from "node:fs";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {normalizePlan,summarizeCampaign} from "./campaign-model.mjs";
import {digest,readRecord,readCompleted,openCampaign,acquireCoordinator} from "./campaign-store.mjs";
import {runCampaign} from "./campaign.mjs";
import {controlOptions,publicPlan,checkServicePlan,controlState} from "./lab-model.mjs";
const MAX_CAMPAIGNS=64;
function labError(status,message){const error=Error(message);error.status=status;return error;}
function createController(root,{runner=runCampaign,otherActive=()=>false}={}){
  mkdirSync(root,{recursive:true});root=realpathSync(resolve(root));
  const unlock=acquireCoordinator(root),campaigns=new Map(),unreadable=[];
  let active=null,closing=false;
  const began=performance.now();
  function dirFor(id){
    if(!/^[a-f0-9]{64}$/.test(id))throw labError(404,"campaign not found");
    const dir=join(root,id);
    if(existsSync(dir)&&(!lstatSync(dir).isDirectory()||realpathSync(dir)!==dir))throw labError(409,"unsafe campaign directory");
    return dir;
  }
  function recover(id){
    const dir=dirFor(id),manifest=readRecord(join(dir,"manifest.json")),plan=checkServicePlan(normalizePlan(publicPlan(manifest.plan)));
    if(manifest.schema!==1||manifest.id!==id||digest(JSON.stringify(plan))!==id||JSON.stringify(plan)!==JSON.stringify(manifest.plan))throw Error("manifest identity");
    const summary=summarizeCampaign(plan,readCompleted(dir,manifest));
    return {id,dir,plan,summary,phase:controlState(summary,"ready"),error:null,options:null,elapsedMs:0,activeJobs:[],pauseRequested:false,promise:null};
  }
  try{
    const dirs=readdirSync(root,{withFileTypes:true}).filter(x=>/^[a-f0-9]{64}$/.test(x.name));
    if(dirs.length>MAX_CAMPAIGNS)throw Error("campaign directory limit");
    for(const entry of dirs){
      try{if(!entry.isDirectory())throw Error("not a campaign directory");campaigns.set(entry.name,recover(entry.name));}
      catch{unreadable.push(entry.name);}
    }
  }catch(e){unlock();throw e;}
  function get(id){const c=campaigns.get(id);if(!c)throw labError(404,"campaign not found");return c;}
  function snapshot(c){
    return {id:c.id,name:c.plan.name,phase:c.phase,summary:structuredClone(c.summary),activeJobs:c.activeJobs.slice(),options:c.options?{...c.options}:null,elapsedMs:Math.round(c.elapsedMs),error:c.error};
  }
  function create(raw){
    if(closing)throw labError(503,"service closing");
    let plan;
    try{plan=checkServicePlan(normalizePlan(raw));}catch(e){throw labError(400,e.message);}
    const id=digest(JSON.stringify(plan));
    if(campaigns.has(id))return {created:false,campaign:snapshot(get(id))};
    if(unreadable.includes(id))throw labError(409,"unreadable campaign requires manual review");
    if(campaigns.size+unreadable.length>=MAX_CAMPAIGNS)throw labError(409,"campaign capacity reached");
    const dir=dirFor(id);
    // A prior interrupted create can be recovered only if its manifest matches.
    const release=acquireCoordinator(dir);
    try{openCampaign(dir,plan);const c=recover(id);campaigns.set(id,c);return {created:true,campaign:snapshot(c)};}
    finally{release();}
  }
  function start(id,raw){
    if(closing)throw labError(503,"service closing");
    const c=get(id);let options;try{options=controlOptions(raw);}catch(e){throw labError(400,e.message);}
    if(c.phase==="complete")return snapshot(c);
    if(active||otherActive())throw labError(409,"another campaign is active");
    c.options=options;c.phase="running";c.error=null;c.pauseRequested=false;active=id;
    const started=performance.now();
    c.promise=(async()=>{
      try{
        while(c.summary.pending>0&&!c.pauseRequested){
          c.activeJobs=c.summary.rows.filter(r=>r.status==="pending").slice(0,options.workers).map(r=>r.id);
          const previous=c.summary.completed;
          c.summary=await runner(publicPlan(c.plan),c.dir,{...options,maxJobs:options.workers});
          if(c.summary.completed<=previous)throw Error("no campaign progress");
          c.activeJobs=[];
        }
        c.phase=controlState(c.summary,"paused");
      }catch(e){
        // Successful sibling jobs may have been published before a batch failure.
        try{c.summary=recover(id).summary;}catch{}
        c.phase="failed";c.error=String(e?.message??e).slice(0,500);
      }finally{c.elapsedMs+=performance.now()-started;c.activeJobs=[];active=null;c.pauseRequested=false;}
    })();
    return snapshot(c);
  }
  function pause(id){
    const c=get(id);
    if(active===id){c.pauseRequested=true;c.phase="pausing";}
    return snapshot(c);
  }
  function status(){
    const mem=process.memoryUsage(),cpu=process.cpuUsage();
    return {schema:1,activeCampaign:active,campaigns:campaigns.size,unreadableCampaigns:unreadable.length,uptimeMs:Math.round(performance.now()-began),rssBytes:mem.rss,heapUsedBytes:mem.heapUsed,cpuUserMicros:cpu.user,cpuSystemMicros:cpu.system,limits:{campaigns:MAX_CAMPAIGNS,workers:8,jobsPerCampaign:64,workUnits:131072,caseSlots:50000000}};
  }
  async function close(){
    if(closing)return;
    closing=true;
    if(active){const c=get(active);pause(active);await c.promise;}
    unlock();
  }
  return {create,start,pause,status,list:()=>[...campaigns.values()].sort((a,b)=>a.id.localeCompare(b.id)).map(snapshot),detail:id=>snapshot(get(id)),directory:id=>get(id).dir,wait:async id=>{await get(id).promise;return snapshot(get(id));},close};
}
export {createController,labError};
