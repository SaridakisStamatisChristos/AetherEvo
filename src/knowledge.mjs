import {assertInt} from "./evolution.mjs";
import {oracle} from "./register.mjs";
import {inspect,evaluateTree} from "./expression.mjs";
import {makeSpace,evaluateSyntax} from "./compositional.mjs";

function libraryFromRun(run){
  if(run?.domain!=="compositional-v1"||!Array.isArray(run.library)||run.config?.strategy!=="enumeration")throw new TypeError("enumeration run required");
  const {bits,budget,maxOps,task,seed}=run.config;
  const fragments=run.library.map(x=>({sourceId:x.id,tree:JSON.parse(JSON.stringify(x.tree)),ops:x.ops})).sort((a,b)=>a.sourceId-b.sourceId);
  const library={schema:1,grammar:"unsigned-expression-v1",source:{bits,budget,maxOps,task,seed,workUnits:run.stats.workUnits},fragments};
  validateLibrary(library);return library;
}

function validateLibrary(library){
  if(!library||library.schema!==1||library.grammar!=="unsigned-expression-v1"||!library.source||!Array.isArray(library.fragments))throw new TypeError("library schema");
  const {bits,budget,maxOps,task,seed,workUnits}=library.source;
  assertInt(bits,2,6,"source bits");assertInt(budget,4,10000,"source budget");assertInt(maxOps,1,6,"source maxOps");assertInt(seed,0,0xffffffff,"source seed");assertInt(workUnits,4,budget,"source work");
  oracle(task,bits,0,0);
  assertInt(library.fragments.length,4,workUnits,"fragment count");
  let previous=-1;const space=makeSpace(bits),seen=new Set();
  for(const entry of library.fragments){
    if(!entry||typeof entry!=="object")throw new TypeError("fragment");
    assertInt(entry.sourceId,previous+1,workUnits-1,"source ID");previous=entry.sourceId;
    const cost=inspect(entry.tree,6,127).ops;
    if(cost!==entry.ops||cost>maxOps)throw new RangeError("fragment cost");
    const signature=evaluateSyntax(space,entry.tree);
    if(seen.has(signature))throw new TypeError("duplicate source semantics");
    seen.add(signature);
  }
  for(const name of ["a","b","zero","one"])if(!seen.has(space.terminals[name]))throw new TypeError("missing terminal");
  return {sourceChecks:library.fragments.length};
}

function transferSearch(library,{task="average",bits=4,budget=2048,maxOps=4}={}){
  const validation=validateLibrary(library);
  assertInt(bits,2,6,"bits");assertInt(budget,4,10000,"budget");assertInt(maxOps,1,6,"maxOps");
  const space=makeSpace(bits),goal=space.target(task),archive=new Map(),history=[];
  let best=null,firstSolvedAt=null,imports=0,probes=0,hits=0,discarded=0,unique=0;
  const compare=(a,b)=>a.failures-b.failures||a.ops-b.ops||a.id-b.id;
  const assess=(tree,ops,sig,details)=>{
    let failures=0,firstCounterexample=null;
    for(let i=0;i<sig.length;i++)if(sig.charCodeAt(i)!==goal.charCodeAt(i)){
      failures++;if(firstCounterexample===null)firstCounterexample={a:Math.floor(i/space.size),b:i%space.size,expected:goal.charCodeAt(i),actual:sig.charCodeAt(i)};
    }
    const candidate={id:history.length,tree,ops,failures,firstCounterexample,...details};history.push(candidate);
    if(best===null||compare(candidate,best)<0)best=candidate;
    if(failures===0&&firstSolvedAt===null)firstSolvedAt=history.length;
    return candidate;
  };
  for(const fragment of library.fragments){
    if(history.length>=budget)break;
    imports++;
    if(fragment.ops>maxOps){discarded++;history.push({id:history.length,phase:"import-rejected",sourceId:fragment.sourceId});continue;}
    const sig=evaluateSyntax(space,fragment.tree),c=assess(fragment.tree,fragment.ops,sig,{phase:"import",sourceId:fragment.sourceId,parents:[]});
    const old=archive.get(sig);if(!old||c.ops<old.ops)archive.set(sig,{...c,signature:sig});
  }
  unique=archive.size;
  const entries=[...archive.values()].sort((a,b)=>a.ops-b.ops||a.id-b.id);
  for(const left of entries){
    if(history.length>=budget||left.ops>=maxOps)break;
    for(const op of ["add","sub","xor"]){
      if(history.length>=budget)break;
      probes++;
      const right=archive.get(space.required(op,left.signature,goal));
      if(right&&left.ops+right.ops+1<=maxOps){
        hits++;
        const tree=[op,left.tree,right.tree],sig=space.combine(op,left.signature,right.signature);
        const c=assess(tree,left.ops+right.ops+1,sig,{phase:"inverse",operator:op,parents:[left.id,right.id]});
        if(c.failures)throw Error("inverse invariant");
      }else history.push({id:history.length,phase:"miss",operator:op,parents:[left.id],matched:right?.id??null});
    }
  }
  return {schema:1,domain:"transfer-v1",config:{task,bits,budget,maxOps},source:library.source,best,stats:{sourceChecks:validation.sourceChecks,sourceWorkUnits:library.source.workUnits,workUnits:history.length,imports,discarded,probes,hits,uniqueSemantics:unique,firstSolvedAt},history};
}

function validateAcrossWidths(tree,task,widths=[2,3,4,5,6]){
  inspect(tree);if(!Array.isArray(widths)||widths.length===0||widths.length>5||new Set(widths).size!==widths.length)throw new TypeError("width list");
  return widths.map(bits=>({bits,...evaluateTree(task,bits,tree)}));
}

export {libraryFromRun,validateLibrary,transferSearch,validateAcrossWidths};
