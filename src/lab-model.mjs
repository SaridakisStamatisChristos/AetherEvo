function controlOptions(raw={}){
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).some(k=>!["workers","timeoutMs"].includes(k)))throw TypeError("control options");
  const {workers=2,timeoutMs=120000}=raw;
  if(!Number.isSafeInteger(workers)||workers<1||workers>8||!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>600000)throw RangeError("control bounds");
  return {workers,timeoutMs};
}

function publicPlan(plan){
  return {schema:plan.schema,name:plan.name,limits:plan.limits,jobs:plan.jobs.map(({id,domain,config})=>({id,domain,config}))};
}

function checkServicePlan(plan){
  if(plan.jobs.length>64||plan.reserved.workUnits>131072||plan.reserved.caseSlots>50000000)throw RangeError("service plan reservation exceeds limit");
  return plan;
}

function controlState(summary,phase){
  if(summary.state==="complete")return "complete";
  if(!["ready","running","pausing","paused","failed"].includes(phase))throw Error("phase");
  return phase;
}

function routeRequest(method,path){
  if(method==="GET"&&path==="/")return {action:"home"};
  if(method==="GET"&&path==="/api/v1/status")return {action:"status"};
  if(method==="GET"&&path==="/api/v1/campaigns")return {action:"list"};
  if(method==="POST"&&path==="/api/v1/campaigns")return {action:"create"};
  const match=/^\/api\/v1\/campaigns\/([a-f0-9]{64})(?:\/(start|pause|workstation))?$/.exec(path);
  if(!match)return null;
  const [,id,sub]=match;
  if(!sub&&method==="GET")return {action:"detail",id};
  if(sub==="workstation"&&method==="GET")return {action:sub,id};
  if(["start","pause"].includes(sub)&&method==="POST")return {action:sub,id};
  return null;
}

export {controlOptions,publicPlan,checkServicePlan,controlState,routeRequest};
