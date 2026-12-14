function integer(x,min,max,name){if(!Number.isSafeInteger(x)||x<min||x>max)throw new RangeError(name);return x;}

function objectShape(o,allowed,name){
  if(!o||typeof o!=="object"||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)))throw new TypeError(name);
}

function choice(x,allowed,name){if(!allowed.includes(x))throw new RangeError(name);return x;}

function normalizeJob(raw){
  objectShape(raw,["id","domain","config"],"job");
  if(typeof raw.id!=="string"||!/^[a-z][a-z0-9-]{0,47}$/.test(raw.id)||/^(manifest|con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(raw.id))throw new TypeError("job ID");
  const domain=choice(raw.domain,["sorting","register","expression","composition","graph","stencil","feedback"],"domain"),c=raw.config??{};
  const budget=integer(c.budget??512,domain==="graph"?3:domain==="composition"?4:1,4096,"budget");
  let config,upper;
  if(domain==="feedback"){
    objectShape(c,["n","budget"],"feedback config");
    const n=integer(c.n??4,2,8,"feedback states");config={n,budget};upper=budget*n*n;
  }else if(domain==="stencil"){
    objectShape(c,["task","budget","method"],"stencil config");
    const task=choice(c.task??"quadrature",["quadrature","derivative"],"stencil task");
    config={task,budget,method:choice(c.method??"cegis",["cegis","fixed","full"],"stencil method")};
    upper=(budget+1)*(task==="quadrature"?4:3);
  }else if(domain==="graph"){
    objectShape(c,["n","budget","maxOps"],"graph config");
    const n=integer(c.n??3,1,3,"training vertices"),maxOps=integer(c.maxOps??3,1,6,"maxOps");
    config={n,budget,maxOps};upper=budget*2**(n*n);
  }else if(domain==="sorting"){
    objectShape(c,["width","seed","budget","population","maxLength","strategy"],"sorting config");
    const width=integer(c.width??4,2,10,"width");
    config={width,seed:integer(c.seed??1,0,0xffffffff,"seed"),budget,population:integer(c.population??Math.min(16,budget),1,budget,"population"),maxLength:integer(c.maxLength??12,1,64,"maxLength"),strategy:choice(c.strategy??"evolution",["random","evolution"],"strategy")};
    upper=budget*2**width;
  }else{
    const task=choice(c.task??"affine",["affine","average","xor"],"task"),bits=integer(c.bits??4,2,6,"bits"),seed=integer(c.seed??1,0,0xffffffff,"seed");
    upper=budget*2**(2*bits);
    if(domain==="register"){
      objectShape(c,["task","bits","seed","budget","population","maxLength","strategy"],"register config");
      config={task,bits,seed,budget,population:integer(c.population??Math.min(32,budget),1,budget,"population"),maxLength:integer(c.maxLength??8,1,32,"maxLength"),strategy:choice(c.strategy??"evolution",["random","evolution"],"strategy")};
    }else if(domain==="expression"){
      objectShape(c,["task","bits","seed","budget","population","maxDepth","maxNodes","strategy"],"expression config");
      config={task,bits,seed,budget,population:integer(c.population??Math.min(32,budget),1,budget,"population"),maxDepth:integer(c.maxDepth??4,1,6,"maxDepth"),maxNodes:integer(c.maxNodes??31,1,127,"maxNodes"),strategy:choice(c.strategy??"elitist",["random","elitist","diverse"],"strategy")};
    }else{
      objectShape(c,["task","bits","seed","budget","maxOps","strategy"],"composition config");
      config={task,bits,seed,budget,maxOps:integer(c.maxOps??4,1,6,"maxOps"),strategy:choice(c.strategy??"hybrid",["random","enumeration","hybrid"],"strategy")};
    }
  }
  return {id:raw.id,domain,config,reservation:{workUnits:budget,caseSlots:upper}};
}

function normalizePlan(raw){
  objectShape(raw,["schema","name","limits","jobs"],"plan");
  if(raw.schema!==1||typeof raw.name!=="string"||!/^[a-z][a-z0-9-]{0,47}$/.test(raw.name))throw new TypeError("plan identity");
  objectShape(raw.limits,["workUnits","caseSlots"],"limits");
  const limits={workUnits:integer(raw.limits.workUnits,1,1048576,"work cap"),caseSlots:integer(raw.limits.caseSlots,1,1000000000,"case-slot cap")};
  if(!Array.isArray(raw.jobs)||raw.jobs.length<1||raw.jobs.length>256)throw new RangeError("job count");
  const jobs=Array.from(raw.jobs,normalizeJob),ids=new Set(jobs.map(x=>x.id));
  if(ids.size!==jobs.length)throw new TypeError("duplicate job ID");
  const reserved=jobs.reduce((a,j)=>({workUnits:a.workUnits+j.reservation.workUnits,caseSlots:a.caseSlots+j.reservation.caseSlots}),{workUnits:0,caseSlots:0});
  if(reserved.workUnits>limits.workUnits||reserved.caseSlots>limits.caseSlots)throw new RangeError("campaign budget exceeded");
  return {schema:1,engine:"aetherevo-campaign-v1",name:raw.name,limits,reserved,jobs};
}

function summarizeCampaign(plan,records){
  if(!Array.isArray(records)||records.length>plan.jobs.length)throw new TypeError("records");
  const byId=new Map();
  for(const record of records){
    const job=plan.jobs.find(j=>j.id===record?.job?.id);
    if(!job||JSON.stringify(job)!==JSON.stringify(record.job)||byId.has(job.id))throw new Error("record job mismatch");
    if(record.schema!==1||!record.summary||!record.result)throw new Error("record schema");
    integer(record.summary.workUnits,1,job.reservation.workUnits,"record work");
    integer(record.summary.failures,0,job.reservation.caseSlots,"record failures");
    integer(record.summary.cost,0,256,"record cost");
    if(record.summary.solved!==(record.summary.failures===0))throw new Error("record solved mismatch");
    byId.set(job.id,record);
  }
  const rows=plan.jobs.map(j=>{const r=byId.get(j.id);return r?{id:j.id,domain:j.domain,status:"complete",...r.summary}:{id:j.id,domain:j.domain,status:"pending"};});
  return {schema:1,name:plan.name,state:byId.size===plan.jobs.length?"complete":"pending",completed:byId.size,pending:plan.jobs.length-byId.size,solved:rows.filter(r=>r.solved===true).length,consumedWorkUnits:rows.reduce((s,r)=>s+(r.workUnits??0),0),reserved:plan.reserved,rows};
}

export {integer,normalizeJob,normalizePlan,summarizeCampaign};
