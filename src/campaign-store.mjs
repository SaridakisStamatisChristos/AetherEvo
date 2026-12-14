import {createHash,randomUUID} from "node:crypto";
import {mkdirSync,openSync,closeSync,writeFileSync,readFileSync,fsyncSync,linkSync,unlinkSync,fstatSync,existsSync} from "node:fs";
import {join} from "node:path";
const MAX_BYTES=64*1024*1024;
function digest(text){return createHash("sha256").update(text,"utf8").digest("hex");}
function envelope(value){
  const payload=JSON.stringify(value);
  return JSON.stringify({schema:1,sha256:digest(payload),payload})+"\n";
}
function readRecord(path){
  const fd=openSync(path,"r");
  try{
    const stat=fstatSync(fd);
    if(!stat.isFile()||stat.size>MAX_BYTES)throw Error("record size");
    const data=readFileSync(fd,"utf8");
    if(Buffer.byteLength(data)>MAX_BYTES)throw Error("record size");
    const e=JSON.parse(data);
    if(e?.schema!==1||typeof e.payload!=="string"||e.sha256!==digest(e.payload))throw Error("record checksum");
    return JSON.parse(e.payload);
  }finally{closeSync(fd);}
}
// Hard-link publication is atomic and refuses to replace an existing immutable record.
// A process killed before publication may leave only an unreferenced temporary file.
function publish(path,value){
  const text=envelope(value);
  if(Buffer.byteLength(text)>MAX_BYTES)throw Error("record size");
  const temp=path+".tmp-"+randomUUID();
  const fd=openSync(temp,"wx");
  try{
    try{writeFileSync(fd,text,"utf8");fsyncSync(fd);}finally{closeSync(fd);}
    linkSync(temp,path);
  }finally{unlinkSync(temp);}
}
function openCampaign(dir,plan){
  mkdirSync(dir,{recursive:true});
  const file=join(dir,"manifest.json"),id=digest(JSON.stringify(plan)),manifest={schema:1,id,plan};
  if(!existsSync(file)){try{publish(file,manifest);}catch(e){if(e.code!=="EEXIST")throw e;}}
  const saved=readRecord(file);
  if(JSON.stringify(saved)!==JSON.stringify(manifest))throw Error("campaign manifest mismatch");
  return manifest;
}
function readCompleted(dir,manifest){
  const records=[];
  for(const job of manifest.plan.jobs){
    const path=join(dir,job.id+".json");
    if(!existsSync(path))continue;
    const saved=readRecord(path);
    if(saved.campaignId!==manifest.id||JSON.stringify(saved.record?.job)!==JSON.stringify(job))throw Error("checkpoint identity mismatch");
    records.push(saved.record);
  }
  return records;
}
function publishJob(dir,manifest,record){
  const path=join(dir,record.job.id+".json"),value={campaignId:manifest.id,record};
  try{publish(path,value);}catch(e){
    if(e.code!=="EEXIST")throw e;
    if(JSON.stringify(readRecord(path))!==JSON.stringify(value))throw Error("conflicting immutable record");
  }
}
function acquireCoordinator(dir){
  mkdirSync(dir,{recursive:true});
  const lock=join(dir,"coordinator.lock");
  const fd=openSync(lock,"wx");
  try{writeFileSync(fd,JSON.stringify({pid:process.pid,started:new Date().toISOString()}));fsyncSync(fd);}
  catch(e){closeSync(fd);unlinkSync(lock);throw e;}
  closeSync(fd);
  return ()=>unlinkSync(lock);
}
export {digest,readRecord,publish,openCampaign,readCompleted,publishJob,acquireCoordinator};
