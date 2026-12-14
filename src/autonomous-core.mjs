import {inspectWord,wordEval,symbolicCheck} from "./wide-word.mjs";
function cycleConfig(raw={}){
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).some(k=>!["seed","rounds","budget","maxSurface","maxExpanded","proofBudget","nodeLimit"].includes(k)))throw TypeError("cycle options");
 const int=(x,l,h)=>{if(!Number.isSafeInteger(x)||x<l||x>h)throw RangeError("cycle bound");return x;};
 return {seed:int(raw.seed??17,0,0xffffffff),rounds:int(raw.rounds??8,1,16),budget:int(raw.budget??4096,4,12000),maxSurface:int(raw.maxSurface??3,1,5),maxExpanded:int(raw.maxExpanded??24,1,40),proofBudget:int(raw.proofBudget??32,1,128),nodeLimit:int(raw.nodeLimit??100000,100,200000)};
}

function objectiveAt(config,index){
 const c=cycleConfig(config);
 if(!Number.isInteger(index)||index<0||index>=c.rounds)throw RangeError("round");
 // A seeded reference curriculum, independent of either search arm. Two families alternate.
 const family=index%2,depth=Math.floor(index/2);
 let state=(c.seed^Math.imul(family+1,0x9e3779b9))>>>0;
 const next=n=>{state^=state<<13;state^=state>>>17;state^=state<<5;state>>>=0;return state%n;};
 const a=["arg",0],b=["arg",1];
 let target=family===0?["xor",a,["shr1",a]]:["and",["not",a],b];
 const steps=[];
 for(let i=0;i<depth;i++){
  // Compose one new operator around the previous reference; no learned program is inserted into the oracle.
  const op=["add","xor","or","shl1","shr1"][next(5)];
  target=op==="shl1"||op==="shr1"?[op,target]:[op,target,i%2===0?b:["const","1"]];
  steps.push(op);
 }
 return {id:"round-"+index,index,family,depth,steps,target,cost:inspectWord(target).cost};
}

function proveWidths(tree,target,config){
 const proofs=[];
 for(const w of [8,16,32,64]){
  const p=symbolicCheck(tree,target,w,2,{nodeLimit:config.nodeLimit});proofs.push(p);
  if(p.status!=="proved")break;
 }
 return proofs;
}

function expandMacro(tree,library){
 const byId=new Map(library.map(m=>[m.id,m]));
 function substitute(t,args){return t[0]==="arg"?args[t[1]]:t[0]==="const"?t:[t[0],...t.slice(1).map(x=>substitute(x,args))];}
 function expand(t){
  if(t[0]==="arg"||t[0]==="const")return t;
  if(t[0]==="call"){const m=byId.get(t[1]);if(!m||t.length!==4)throw TypeError("macro call");return substitute(m.body,[expand(t[2]),expand(t[3])]);}
  return [t[0],...t.slice(1).map(expand)];
 }
 const result=expand(tree);inspectWord(result);return result;
}

function macroSearch(objective,library,raw){
 const c=cycleConfig(raw),target=objective.target;inspectWord(target);
 const samples=[[0n,0n],[1n,0n],[0n,1n],[255n,255n],[255n,1n],[1n,255n],[127n,2n],[3n,5n]];
 let s=19;for(let i=0;i<24;i++){s=(Math.imul(s,1664525)+1013904223)>>>0;const a=BigInt(s>>>24);s=(Math.imul(s,1664525)+1013904223)>>>0;samples.push([a,BigInt(s>>>24)]);}
 const expected=samples.map(a=>wordEval(target,8,a)),levels=Array.from({length:c.maxSurface+1},()=>[]),history=[],seen=new Set();
 let best=null,proofAttempts=0,expandedWork=0,sampleCases=0,duplicates=0,rejected=0;
 const dependencies=t=>t[0]==="arg"||t[0]==="const"?[]:t[0]==="call"?[t[1],...t.slice(2).flatMap(dependencies)]:t.slice(1).flatMap(dependencies);
 function consider(term,surface,parents=[]){
  const entry={id:history.length,term,surface,parents};history.push(entry);
  let body,cost;
  try{body=expandMacro(term,library);cost=inspectWord(body).cost;if(cost>c.maxExpanded)throw RangeError("expanded budget");}
  catch(e){if(!(e instanceof RangeError))throw e;entry.status="rejected";rejected++;return;}
  entry.expandedCost=cost;entry.dependencies=[...new Set(dependencies(term))].sort();
  const key=JSON.stringify(body);
  if(seen.has(key)){entry.status="duplicate";duplicates++;return;}
  seen.add(key);
  entry.status="evaluated";entry.body=body;
  const values=samples.map(a=>wordEval(body,8,a));sampleCases+=samples.length;expandedWork+=samples.length*(1+cost);
  entry.sampleMatch=values.every((v,i)=>v===expected[i]);
  if(entry.sampleMatch&&proofAttempts<c.proofBudget){
   proofAttempts++;entry.proofs=proveWidths(body,target,c);
   if(entry.proofs.length===4&&entry.proofs.every(p=>p.status==="proved"))best=entry;
  }
  levels[surface].push(entry);
 }
 const stop=()=>best!==null||history.length>=c.budget;
 outer:for(let k=0;k<=c.maxSurface;k++){
  if(k===0){for(const t of [["arg",0],["arg",1],["const","0"],["const","1"]]){consider(t,k);if(stop())break outer;}continue;}
  // Macro calls are ordered before the base operators, but every attempted candidate costs a unit.
  for(const m of library)for(let i=0;i<k;i++)for(const a of levels[i])for(const b of levels[k-1-i]){consider(["call",m.id,a.term,b.term],k,[a.id,b.id]);if(stop())break outer;}
  for(const op of ["not","shl1","shr1"])for(const a of levels[k-1]){consider([op,a.term],k,[a.id]);if(stop())break outer;}
  for(const op of ["add","sub","xor","and","or"])for(let i=0;i<k;i++)for(const a of levels[i])for(const b of levels[k-1-i]){consider([op,a.term,b.term],k,[a.id,b.id]);if(stop())break outer;}
 }
 return {best,history,stats:{candidates:history.length,evaluated:history.length-duplicates-rejected,duplicates,rejected,sampleCases,expandedWork,proofAttempts,solved:best!==null,stop:best?"proved":history.length>=c.budget?"candidate-budget":"surface-limit"}};
}

function updateKnowledge(library,run,objective,config){
 if(!run.best)return {library,decision:{action:"unsolved"}};
 const b=run.best,body=expandMacro(b.term,library);
 if(JSON.stringify(body)!==JSON.stringify(b.body)||JSON.stringify(run.history[b.id])!==JSON.stringify(b)||inspectWord(body).cost!==b.expandedCost)throw Error("winner provenance");
 const proofs=proveWidths(body,objective.target,config);
 if(proofs.length!==4||proofs.some(p=>p.status!=="proved"))throw Error("promotion proof");
 if(b.expandedCost<2)return {library,decision:{action:"primitive-equivalent",proofs}};
 // Compare exact semantics only when a small signature screen matches. Retain all historical entries in round records.
 const samples=[[0n,0n],[1n,3n],[255n,15n],[123n,77n]];
 const sig=t=>samples.map(a=>String(wordEval(t,8,a))).join(",");
 const equivalent=library.find(m=>{if(sig(m.body)!==sig(body))return false;const p=proveWidths(body,m.body,config);return p.length===4&&p.every(x=>x.status==="proved");});
 if(equivalent&&equivalent.cost<=b.expandedCost)return {library,decision:{action:"equivalent-retained",id:equivalent.id,proofs}};
 const m={id:"m"+objective.index,body,cost:b.expandedCost,source:objective.id,dependencies:b.dependencies,proofs};
 // Keep immutable IDs for lineage, replacement only affects the active vocabulary.
 return {library:[...library.filter(x=>x!==equivalent),m],decision:{action:equivalent?"replace":"promote",id:m.id,replaced:equivalent?.id??null,proofs}};
}

function cycleRound(config,index,library){
 const objective=objectiveAt(config,index);
 const fixed=macroSearch(objective,[],config),growing=macroSearch(objective,library,config);
 const next=updateKnowledge(library,growing,objective,config);
 return {index,objective,fixed,growing,decision:next.decision,library:next.library};
}

function summarizeCycle(config,rounds,library){
 const rows=rounds.map(r=>({index:r.index,objective:r.objective,decision:r.decision.action,dependencies:r.growing.best?.dependencies??[],fixed:r.fixed.stats,growing:r.growing.stats,fixedCost:r.fixed.best?.expandedCost??null,growingCost:r.growing.best?.expandedCost??null}));
 const totals=Object.fromEntries(["fixed","growing"].map(a=>[a,{solved:rows.filter(r=>r[a].solved).length,candidates:rows.reduce((s,r)=>s+r[a].candidates,0),expandedWork:rows.reduce((s,r)=>s+r[a].expandedWork,0),proofAttempts:rows.reduce((s,r)=>s+r[a].proofAttempts,0)}]));
 return {schema:1,config,completed:rows.length,pending:config.rounds-rows.length,rows,totals,library};
}

function autonomousStudy(raw={}){
 const config=cycleConfig(raw),rounds=[];let library=[];
 for(let i=0;i<config.rounds;i++){const r=cycleRound(config,i,library);rounds.push(r);library=r.library;}
 return summarizeCycle(config,rounds,library);
}
export {cycleConfig,objectiveAt,proveWidths,expandMacro,macroSearch,updateKnowledge,cycleRound,summarizeCycle,autonomousStudy};
