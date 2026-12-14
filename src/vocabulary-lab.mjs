import {mkdirSync,readdirSync,lstatSync,realpathSync,existsSync} from "node:fs";
import {join,resolve} from "node:path";
import {Worker} from "node:worker_threads";
import {normalizeCurriculum,runVocabularyCurriculum} from "./vocabulary-curriculum.mjs";
import {digest,readRecord} from "./campaign-store.mjs";
import {vocabularyModuleSource,vocabularyReport} from "./vocabulary-export.mjs";
function labError(status,message){const e=Error(message);e.status=status;return e;}
function publicCurriculum(p){return {schema:p.schema,name:p.name,bits:p.bits,tasks:p.tasks,options:p.options,initialLibrary:p.initialLibrary};}
function serviceCurriculum(raw){
 const p=normalizeCurriculum(raw);
 if(p.tasks.length>8||p.options.budget>12000||p.options.maxWork>20000000||p.initialLibrary.modules.length+p.tasks.length>32)throw RangeError("vocabulary service limits");
 return p;
}
function vocabularyRoute(method,path){
 if(method==="GET"&&path==="/vocabulary")return {action:"vocabulary-home"};
 if(path==="/api/v1/curricula")return method==="GET"?{action:"vocabulary-list"}:method==="POST"?{action:"vocabulary-create"}:null;
 const m=/^\/api\/v1\/curricula\/([a-f0-9]{64})(?:\/(start|pause|library|report|module\/(m\d{1,2})|candidate\/(\d{1,2})\/(fixed|growing)\/(\d{1,5})))?$/.exec(path);
 if(!m)return null;
 const [,id,sub,module,index,arm,candidate]=m;
 if(!sub&&method==="GET")return {action:"vocabulary-detail",id};
 if(["start","pause"].includes(sub)&&method==="POST")return {action:"vocabulary-"+sub,id};
 if(["library","report"].includes(sub)&&method==="GET")return {action:"vocabulary-"+sub,id};
 if(module&&method==="GET")return {action:"vocabulary-module",id,module};
 if(candidate&&method==="GET")return {action:"vocabulary-candidate",id,index:Number(index),arm,candidate:Number(candidate)};
 return null;
}
function runStage(raw,dir){
 return new Promise((resolve,reject)=>{
  const w=new Worker(new URL("./vocabulary-lab-worker.mjs",import.meta.url),{workerData:{raw,dir},resourceLimits:{maxOldGenerationSizeMb:384,maxYoungGenerationSizeMb:32,stackSizeMb:4}});
  let message=null,error=null;
  w.on("message",m=>{message=m;});w.on("error",e=>{error=e;});
  w.on("exit",code=>{if(code===0&&message?.ok)resolve(message.summary);else reject(error??Error(message?.error??("worker exit "+code)));});
 });
}
function createVocabularyController(root,{otherActive=()=>false,runner=runStage}={}){
 mkdirSync(root,{recursive:true});root=realpathSync(resolve(root));
 const items=new Map(),unreadable=[];let active=null,closing=false;
 function directory(id){
  if(!/^[a-f0-9]{64}$/.test(id))throw labError(404,"curriculum not found");
  const dir=join(root,id);
  if(existsSync(dir)&&(!lstatSync(dir).isDirectory()||realpathSync(dir)!==dir))throw labError(409,"unsafe curriculum directory");
  return dir;
 }
 function recover(id){
  const dir=directory(id),manifest=readRecord(join(dir,"manifest.json")),raw=publicCurriculum(manifest.plan),plan=serviceCurriculum(raw);
  if(manifest.schema!==1||manifest.id!==id||digest(JSON.stringify(plan))!==id||JSON.stringify(manifest.plan)!==JSON.stringify(plan))throw Error("curriculum identity");
  const summary=runVocabularyCurriculum(raw,dir,{maxStages:0});
  return {id,dir,raw,summary,phase:summary.state==="complete"?"complete":"ready",error:null,pause:false,promise:null};
 }
 const dirs=readdirSync(root,{withFileTypes:true}).filter(x=>/^[a-f0-9]{64}$/.test(x.name));
 if(dirs.length>32)throw Error("curriculum directory cap");
 for(const d of dirs){try{if(!d.isDirectory())throw Error("directory");items.set(d.name,recover(d.name));}catch{unreadable.push(d.name);}}
 function get(id){const c=items.get(id);if(!c)throw labError(404,"curriculum not found");return c;}
 function snapshot(c){
  const {library,...summary}=c.summary;
  return structuredClone({id:c.id,name:summary.name,bits:summary.bits,phase:c.phase,summary,modules:library.modules.map(({id,task,body,cost,surface,depth,dependencies,source})=>({id,task:task.name,inputs:task.inputs,output:task.output,cases:task.table.length,body,cost,surface,depth,dependencies,source})),error:c.error});
 }
 function create(raw){
  if(closing)throw labError(503,"service closing");
  let plan;try{plan=serviceCurriculum(raw);}catch(e){throw labError(400,e.message);}
  const id=digest(JSON.stringify(plan));
  if(items.has(id))return {created:false,curriculum:snapshot(get(id))};
  if(unreadable.includes(id)||items.size+unreadable.length>=32)throw labError(409,"curriculum storage unavailable");
  const dir=directory(id);
  const summary=runVocabularyCurriculum(publicCurriculum(plan),dir,{maxStages:0});
  const c={id,dir,raw:publicCurriculum(plan),summary,phase:summary.state==="complete"?"complete":"ready",error:null,pause:false,promise:null};
  items.set(id,c);return {created:true,curriculum:snapshot(c)};
 }
 function start(id){
  if(closing)throw labError(503,"service closing");
  const c=get(id);
  if(c.phase==="complete")return snapshot(c);
  if(active||otherActive())throw labError(409,"another research execution is active");
  active=id;c.phase="running";c.error=null;c.pause=false;
  c.promise=(async()=>{
   try{
    while(c.summary.pending&&!c.pause){
     const n=c.summary.completed;
     c.summary=await runner(c.raw,c.dir);
     if(c.summary.completed!==n+1)throw Error("stage progress invariant");
    }
    c.phase=c.summary.state==="complete"?"complete":"paused";
   }catch(e){
    // If the worker published a stage but failed before returning, recover the committed prefix.
    // A surviving stale lock remains a manual-recovery condition; never remove it here.
    try{c.summary=runVocabularyCurriculum(c.raw,c.dir,{maxStages:0});}catch{}
    c.phase=c.summary.state==="complete"?"complete":"failed";c.error=String(e?.message??e).slice(0,500);
   }
   finally{active=null;c.pause=false;}
  })();
  return snapshot(c);
 }
 function pause(id){const c=get(id);if(active===id){c.pause=true;c.phase="pausing";}return snapshot(c);}
 function idle(id){const c=get(id);if(active===id)throw labError(409,"pause curriculum before exporting");return c;}
 function candidate(id,index,arm,n){
  const c=idle(id);if(!Number.isSafeInteger(index)||index<0||index>=c.summary.completed||!["fixed","growing"].includes(arm)||!Number.isSafeInteger(n)||n<0)throw labError(404,"candidate not found");
  const stage=readRecord(join(c.dir,"stage-"+String(index).padStart(2,"0")+".json"));
  const value=stage[arm]?.history?.[n];
  if(value?.id!==n)throw labError(404,"candidate not found");
  return value;
 }
 let closed;
 function close(){if(!closed){closing=true;closed=(async()=>{if(active){const c=get(active);pause(active);await c.promise;}})();}return closed;}
 return {create,start,pause,detail:id=>snapshot(get(id)),list:()=>[...items.values()].map(snapshot),active:()=>active,unreadable:()=>unreadable.length,library:id=>structuredClone(idle(id).summary.library),report:id=>vocabularyReport(idle(id).summary),module:(id,m)=>{const l=idle(id).summary.library;if(!l.modules.some(x=>x.id===m))throw labError(404,"module not found");return vocabularyModuleSource(l,m);},candidate,wait:async id=>{await get(id).promise;return snapshot(get(id));},close};
}
export {vocabularyRoute,createVocabularyController,serviceCurriculum};
