import {normalizeJob,summarizeCampaign} from "./campaign-model.mjs";
import {evaluate} from "./core.mjs";
import {evaluateProgram} from "./register.mjs";
import {evaluateTree} from "./expression.mjs";
import {graphVerify,graphTreeCost} from "./graph.mjs";
import {feedbackEvaluate,verifyFeedback} from "./feedback.mjs";
import {stencilValidate,stencilContract,stencilCheck,verifyPolynomials} from "./stencil.mjs";

function winnerSpec(record){
  const job=normalizeJob({id:record.job.id,domain:record.job.domain,config:record.job.config});
  if(JSON.stringify(job)!==JSON.stringify(record.job)||record.schema!==1)throw Error("noncanonical record");
  const {domain,config}=job,b=record.result?.best;
  if(!b||!record.summary||!Array.isArray(record.result.history))throw Error("missing result");
  verifyWinnerHistory(record);
  let program,contract,verification,cost,failures;
  if(domain==="sorting"){
    program=b.network;contract={width:config.width};
    const s=evaluate(config.width,program);failures=s.failures;cost=s.comparators;
    verification={kind:"zero-one-principle",cases:s.cases,failures};
  }else if(domain==="register"){
    program=b.genome;contract={bits:config.bits,task:config.task};
    const s=evaluateProgram(config.task,config.bits,program);failures=s.failures;cost=s.instructions;
    verification={kind:"exhaustive-input-pairs",cases:s.cases,failures};
  }else if(domain==="expression"||domain==="composition"){
    program=domain==="expression"?b.genome:b.tree;contract={bits:config.bits,task:config.task};
    const s=evaluateTree(config.task,config.bits,program);failures=s.failures;cost=s.ops;
    verification={kind:"exhaustive-input-pairs",cases:s.cases,failures};
  }else if(domain==="feedback"){
    program=b.policy;contract={trainingStates:config.n,maxVerifiedStates:16};
    const s=feedbackEvaluate(program,config.n);failures=s.failures;cost=s.cost;
    verification={...verifyFeedback(program),trainingFailures:failures};
  }else if(domain==="graph"){
    program=b.tree;contract={trainingVertices:config.n,maxVerifiedVertices:4};
    const training=graphVerify(program,config.n);failures=training.transitionFailures;cost=graphTreeCost(program);
    const holdout=[1,2,3,4].map(n=>graphVerify(program,n));
    verification={kind:"exhaustive-loopless-directed-graphs",cases:holdout.reduce((s,x)=>s+x.cases,0),failures:holdout.reduce((s,x)=>s+x.transitionFailures,0),closureFailures:holdout.reduce((s,x)=>s+x.closureFailures,0),trainingFailures:failures};
  }else{
    program={weights:b.weights,denominator:b.denominator};contract={task:config.task,nodes:[-1,0,1],normalized:config.task==="quadrature"};
    cost=stencilValidate(program);const {degrees}=stencilContract(config.task);
    failures=degrees.filter(d=>!stencilCheck(config.task,program,d).pass).length;
    const s=verifyPolynomials(config.task,program);
    verification={kind:"exact-moments-and-polynomials",cases:s.cases,failures:s.failures,momentFailures:failures};
  }
  if(record.summary.failures!==failures||record.summary.cost!==cost||record.summary.solved!==(failures===0)||record.summary.workUnits!==record.result.history.length)throw Error("winner or summary mismatch");
  const qualified=failures===0&&verification.failures===0&&(verification.closureFailures??0)===0;
  return {domain,contract,program:JSON.parse(JSON.stringify(program)),cost,qualified,verification};
}

function lineage(record){
  const history=record.result.history,rows=[];
  for(let i=0;i<history.length;i++){
    const c=history[i];
    if(c?.id!==i)throw Error("history identity");
    const parents=c.parents??[];
    if(!Array.isArray(parents)||parents.some(p=>!Number.isSafeInteger(p)||p<0||p>=i))throw Error("invalid lineage");
    const failures=c.score?.failures??c.failures??(c.solved===true?0:null);
    if(failures!==null&&(!Number.isSafeInteger(failures)||failures<0))throw Error("invalid score");
    rows.push({id:i,parents:parents.slice(),operation:c.operation??c.phase??(record.job.domain==="stencil"?"moment-check":"enumeration"),failures,cost:c.score?.comparators??c.score?.instructions??c.score?.ops??c.score?.cost??c.ops??c.cost??null,program:c.network??c.genome??c.tree??c.policy??(c.weights?{weights:c.weights,denominator:c.denominator}:null)});
  }
  return rows;
}

function buildCatalog(plan,records){
  const summary=summarizeCampaign(plan,records),entries=[],runs=[];
  for(const job of plan.jobs){
    const r=records.find(x=>x.job.id===job.id);
    if(!r)continue;
    const spec=winnerSpec(r),nodes=lineage(r);
    const key=JSON.stringify({domain:spec.domain==="composition"?"expression":spec.domain,contract:spec.contract,program:spec.program});
    let entry=entries.find(x=>x.key===key);
    if(!entry){entry={id:"algorithm-"+String(entries.length+1).padStart(3,"0"),key,...spec,sources:[]};entries.push(entry);}
    entry.sources.push({jobId:job.id,domain:job.domain,seed:job.config.seed??null,strategy:job.config.strategy??job.config.method??"enumeration"});
    runs.push({jobId:job.id,entryId:entry.id,summary:r.summary,config:job.config,bestId:r.result.best.id??(job.domain==="stencil"?(r.summary.solved?nodes.length-1:0):null),nodes});
  }
  return {schema:1,name:plan.name,summary,entries:entries.map(({key,...x})=>x),runs};
}

function exportRuntime(spec,...args){
  // This is a standalone executable interpreter with no filesystem or network access.
  const int=(x,lo,hi)=>{if(!Number.isSafeInteger(x)||x<lo||x>hi)throw new RangeError("integer input");};
  const finiteVector=(x,n)=>{if(!Array.isArray(x)||x.length!==n||!Array.from(x).every(Number.isFinite))throw new TypeError("finite vector");};
  const {domain,contract,program}=spec;
  const bitop=(op,x,y,mask)=>{switch(op){case "add":return (x+y)&mask;case "sub":return (x-y)&mask;case "and":return x&y;case "or":return x|y;case "xor":return x^y;case "not":return (~x)&mask;case "shl1":return (x<<1)&mask;case "shr1":return x>>>1;default:throw new TypeError("opcode");}};
  if(domain==="sorting"){
    const input=args[0];finiteVector(input,contract.width);const out=input.slice();
    for(const [i,j] of program)if(out[i]>out[j])[out[i],out[j]]=[out[j],out[i]];
    return out;
  }
  if(domain==="register"||domain==="expression"||domain==="composition"){
    const [a,b]=args,mask=(1<<contract.bits)-1;int(a,0,mask);int(b,0,mask);
    if(domain==="register"){
      const r=[a,b,0,0];for(const [op,d,s,t] of program)r[d]=bitop(op,r[s],r[t],mask);return r[2];
    }
    function run(t){const [op,x,y]=t;if(op==="a")return a;if(op==="b")return b;if(op==="zero")return 0;if(op==="one")return 1;return bitop(op,run(x),y?run(y):0,mask);}
    return run(program);
  }
  if(domain==="graph"){
    const [n,rows,source]=args;int(n,1,contract.maxVerifiedVertices);
    const mask=(1<<n)-1;int(source,0,mask);if(!Array.isArray(rows)||rows.length!==n)throw new TypeError("adjacency");
    for(let i=0;i<n;i++){int(rows[i],0,mask);if(rows[i]&(1<<i))throw new RangeError("self loop");}
    function run(t,set){const [op,l,r]=t;if(op==="current")return set;if(op==="empty")return 0;if(op==="all")return mask;
      const x=run(l,set);if(op==="neighbors"){let out=0;for(let i=0;i<n;i++)if(x&(1<<i))out|=rows[i];return out;}
      const y=run(r,set);switch(op){case "union":return x|y;case "intersection":return x&y;case "difference":return x&~y;case "xor":return x^y;default:throw new TypeError("opcode");}}
    let set=source;for(let i=0;i<=n;i++){const next=run(program,set);if((next&set)!==set)throw Error("non-extensive");if(next===set)return set;set=next;}throw Error("iteration bound");
  }
  if(domain==="feedback"){
    const [n,start,target]=args;int(n,2,contract.maxVerifiedStates);int(start,0,n-1);int(target,0,n-1);
    let state=start;const states=[state],actions=[];
    for(let i=0;i<n;i++){const e=target-state,u=program.actions[e<program.thresholds[0]?0:e<program.thresholds[1]?1:2];actions.push(u);state=Math.max(0,Math.min(n-1,state+u));states.push(state);}
    return {states,actions};
  }
  if(domain==="stencil"){const samples=args[0];finiteVector(samples,3);return program.weights.reduce((s,w,i)=>s+w*samples[i],0)/program.denominator;}
  throw new TypeError("domain");
}

function verifyWinnerHistory(record){
  const h=record.result.history,b=record.result.best,job=record.job;
  if(h.length<1||h.length>job.config.budget)throw Error("history budget");
  if(job.domain==="stencil"){
    const match=c=>JSON.stringify(c.weights)===JSON.stringify(b.weights)&&c.denominator===b.denominator&&c.cost===b.cost;
    if(b.failures===0){const last=h.at(-1);if(!match(last)||last.solved!==true)throw Error("winner absent from history");}
    else if(!match(h[0])||h[0].solved!==false)throw Error("fallback absent from history");
  }else if(!Number.isSafeInteger(b.id)||b.id<0||b.id>=h.length||JSON.stringify(h[b.id])!==JSON.stringify(b))throw Error("winner absent from history");
}

function verifyExportSpec(spec){
  const {domain,contract:c,program:p}=spec;
  const shape=(obj,keys)=>{if(!obj||typeof obj!=="object"||Array.isArray(obj)||Object.keys(obj).length!==keys.length||keys.some(k=>!Object.hasOwn(obj,k)))throw TypeError("export contract");};
  const int=(x,lo,hi)=>{if(!Number.isSafeInteger(x)||x<lo||x>hi)throw RangeError("export bounds");};
  if(domain==="sorting"){shape(c,["width"]);int(c.width,2,10);return evaluate(c.width,p).failures===0;}
  if(["register","expression","composition"].includes(domain)){
    shape(c,["bits","task"]);int(c.bits,2,6);
    return (domain==="register"?evaluateProgram(c.task,c.bits,p):evaluateTree(c.task,c.bits,p)).failures===0;
  }
  if(domain==="graph"){
    shape(c,["trainingVertices","maxVerifiedVertices"]);int(c.trainingVertices,1,3);
    if(c.maxVerifiedVertices!==4)throw RangeError("graph export scope");
    return [1,2,3,4].every(n=>{const v=graphVerify(p,n);return v.transitionFailures===0&&v.closureFailures===0;});
  }
  if(domain==="feedback"){
    shape(c,["trainingStates","maxVerifiedStates"]);int(c.trainingStates,2,8);
    if(c.maxVerifiedStates!==16)throw RangeError("feedback export scope");
    shape(p,["thresholds","actions"]);return verifyFeedback(p).failures===0;
  }
  if(domain==="stencil"){
    shape(c,["task","nodes","normalized"]);shape(p,["weights","denominator"]);
    if(JSON.stringify(c.nodes)!=="[-1,0,1]"||c.normalized!==(c.task==="quadrature"))throw TypeError("stencil contract");
    stencilValidate(p);
    return stencilContract(c.task).degrees.every(d=>stencilCheck(c.task,p,d).pass)&&verifyPolynomials(c.task,p).failures===0;
  }
  throw TypeError("unknown export domain");
}

function moduleSource(entry){
  // Only accept a catalog entry with its original verification; callers cannot supply arbitrary code.
  if(entry?.qualified!==true)throw Error("algorithm is not qualified");
  const safe=JSON.stringify({domain:entry.domain,contract:entry.contract,program:entry.program});
  if(!verifyExportSpec(JSON.parse(safe)))throw Error("algorithm failed export revalidation");
  return "// AetherEvo standalone algorithm; use only the declared contract.\nconst spec="+safe+";\n"+exportRuntime.toString()+"\nexport const contract=Object.freeze(JSON.parse(JSON.stringify(spec.contract)));\nexport function execute(...args){return exportRuntime(spec,...args);}\n";
}

function reportMarkdown(catalog){
  const lines=["# AetherEvo campaign: "+catalog.name,"","Completed jobs: "+catalog.summary.completed+"/"+(catalog.summary.completed+catalog.summary.pending),"","Qualified distinct algorithms: "+catalog.entries.filter(e=>e.qualified).length,"","| Algorithm | Domain | Cost | Revalidated cases | Failures | Qualified |","|---|---|---:|---:|---:|---|"];
  for(const e of catalog.entries)lines.push("| "+[e.id,e.domain,e.cost,e.verification.cases,e.verification.failures,e.qualified?"yes":"no"].join(" | ")+" |");
  for(const e of catalog.entries){
    lines.push("","## "+e.id,"","Contract: `"+JSON.stringify(e.contract)+"`","","Sources: "+e.sources.map(s=>s.jobId).join(", "),"","Verification: `"+JSON.stringify(e.verification)+"`","","```json",JSON.stringify(e.program,null,2),"```");
  }
  lines.push("","Scope: qualification is limited to the declared domain. Operator counts are domain-specific, not timing or cross-domain complexity comparisons. No novelty claim. Unsolved runs are retained.","");
  return lines.join("\n");
}

function mergeCatalogs(catalogs){
  if(!Array.isArray(catalogs)||catalogs.length===0||catalogs.length>16)throw new RangeError("catalog count");
  if(catalogs.length===1)return catalogs[0];
  const ids=new Set(),entries=[],runs=[],campaigns=[];
  const summary={completed:0,pending:0,solved:0,consumedWorkUnits:0};
  for(let i=0;i<catalogs.length;i++){
    const c=catalogs[i];
    if(typeof c.campaignId!=="string"||!/^[a-f0-9]{64}$/.test(c.campaignId)||ids.has(c.campaignId))throw new Error("duplicate or invalid campaign identity");
    ids.add(c.campaignId);
    const prefix="c"+(i+1)+"-"+c.name+"/",mapping=new Map();
    campaigns.push({id:c.campaignId,name:c.name,prefix,summary:c.summary});
    for(const k of Object.keys(summary))summary[k]+=c.summary[k];
    for(const e of c.entries){
      const key=JSON.stringify({domain:e.domain==="composition"?"expression":e.domain,contract:e.contract,program:e.program});
      let target=entries.find(x=>x.key===key);
      if(!target){target={...e,key,id:"algorithm-"+String(entries.length+1).padStart(3,"0"),sources:[]};entries.push(target);}
      if(target.qualified!==e.qualified||JSON.stringify(target.verification)!==JSON.stringify(e.verification))throw Error("conflicting verification");
      target.sources.push(...e.sources.map(s=>({...s,jobId:prefix+s.jobId,campaignId:c.campaignId})));
      mapping.set(e.id,target.id);
    }
    for(const r of c.runs){
      if(!mapping.has(r.entryId))throw Error("orphaned experiment");
      runs.push({...r,jobId:prefix+r.jobId,entryId:mapping.get(r.entryId),campaignId:c.campaignId});
    }
  }
  return {schema:1,name:"research-collection",summary:{...summary,state:summary.pending?"pending":"complete"},campaigns,entries:entries.map(({key,...e})=>e),runs};
}

export {winnerSpec,lineage,buildCatalog,mergeCatalogs,exportRuntime,moduleSource,reportMarkdown};
