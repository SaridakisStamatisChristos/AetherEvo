import {width,word,inspectWord,wordEval,symbolicCheck} from "./wide-word.mjs";
function wideSequence(bits,program,input,{fuel=4096}={}){
 width(bits);if(!Array.isArray(input)||input.length>256||!Number.isInteger(fuel)||fuel<1||fuel>100000)throw RangeError("sequence bounds");
 input.forEach(x=>word(x,bits));let remaining=fuel;
 const tick=()=>{if(--remaining<0)throw RangeError("sequence fuel exhausted");};
 // Recursion is structural on a strictly shorter tail, never arbitrary self-calls.
 function walk(p,depth){
  if(depth>12||!Array.isArray(p))throw TypeError("sequence program");
  const [op,...a]=p;
  if(op==="input"&&a.length===0)return;
  if(["map","filter"].includes(op)&&a.length===2){walk(a[0],depth+1);inspectWord(a[1],1);return;}
  if(op==="concat"&&a.length===2){walk(a[0],depth+1);walk(a[1],depth+1);return;}
  if(op==="reverse"&&a.length===1){walk(a[0],depth+1);return;}
  throw TypeError("sequence operation");
 }
 if(!Array.isArray(program)||program.length!==4||program[0]!=="recurse-fold")throw TypeError("fold contract");
 walk(program[1],0);word(BigInt(program[2]),bits);inspectWord(program[3],2);
 function execute(p){tick();const [op,a,b]=p;if(op==="input")return input.slice();const x=execute(a);
 if(op==="concat"){const r=x.concat(execute(b));if(r.length>256)throw RangeError("sequence capacity");return r;}
 if(op==="reverse")return x.reverse();
 if(op==="map")return x.map(v=>{tick();return wordEval(b,bits,[v]);});
 if(op==="filter")return x.filter(v=>{tick();return wordEval(b,bits,[v])!==0n;});
 throw TypeError("sequence operation");}
 const values=execute(program[1]);
 function fold(i){tick();if(i===values.length)return BigInt(program[2]);return wordEval(program[3],bits,[values[i],fold(i+1)]);}
 return {value:fold(0),fuelUsed:fuel-remaining,length:values.length};
}

function extractAbstractions(tree,arity=2){
 inspectWord(tree,arity);
 const counts=new Map();
 function visit(t){if(t[0]==="arg"||t[0]==="const")return;const key=JSON.stringify(t),old=counts.get(key);counts.set(key,{tree:t,count:(old?.count??0)+1});for(const x of t.slice(1))visit(x);}
 visit(tree);
 return [...counts.values()].filter(x=>x.count>=2).map(x=>{
 const indices=[...new Set((function args(t){return t[0]==="arg"?[t[1]]:t[0]==="const"?[]:t.slice(1).flatMap(args);})(x.tree))].sort((a,b)=>a-b);
 function rename(t){return t[0]==="arg"?["arg",indices.indexOf(t[1])]:t[0]==="const"?t:[t[0],...t.slice(1).map(rename)];}
 const cost=inspectWord(x.tree,arity).cost;
 return {body:rename(x.tree),parameters:indices,occurrences:x.count,expandedCost:cost,estimatedSavedNodes:(x.count-1)*cost-x.count};
 }).filter(x=>x.parameters.length&&x.estimatedSavedNodes>0).sort((a,b)=>b.estimatedSavedNodes-a.estimatedSavedNodes||JSON.stringify(a.body).localeCompare(JSON.stringify(b.body)));
}

function pruneAbstractions(entries,w,{arity=2,nodeLimit=100000}={}){
 const retained=[],decisions=[];
 for(const e of entries){
  inspectWord(e.body,arity);
  let duplicate=null;
  for(const r of retained){const proof=symbolicCheck(e.body,r.body,w,arity,{nodeLimit});if(proof.status==="proved"){duplicate=r;break;}}
  if(!duplicate){retained.push(e);decisions.push({id:e.id,action:"retain"});}
  else if(inspectWord(e.body,arity).cost<inspectWord(duplicate.body,arity).cost){
   retained.splice(retained.indexOf(duplicate),1,e);decisions.push({id:e.id,action:"replace",replaced:duplicate.id});
  }else decisions.push({id:e.id,action:"prune",equivalentTo:duplicate.id});
 }
 return {retained,decisions};
}

function inventObjectives({seed=17,count=12}={}){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(count)||count<1||count>32)throw RangeError("objective limits");
 let state=seed>>>0;const rand=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%n;};
 const unary=["not","shl1","shr1"],binary=["add","sub","xor","and","or"],terms=[["arg",0],["arg",1],["const","0"],["const","1"]];
 function gen(depth){if(!depth||rand(4)===0)return terms[rand(terms.length)];if(rand(3)===0)return [unary[rand(unary.length)],gen(depth-1)];return [binary[rand(binary.length)],gen(depth-1),gen(depth-1)];}
 const objectives=[],seen=new Set();
 for(let i=0;i<count*20&&objectives.length<count;i++){
 const target=gen(3),key=JSON.stringify(target);if(inspectWord(target).cost<2||seen.has(key))continue;seen.add(key);objectives.push({id:"generated-"+objectives.length,target,arity:2,seed});}
 return objectives;
}

function discoverEquivalent(target,w,{budget=4096,maxCost=3,nodeLimit=100000}={}){
 width(w);inspectWord(target);
 if(!Number.isInteger(budget)||budget<1||budget>20000||!Number.isInteger(maxCost)||maxCost<0||maxCost>5)throw RangeError("search bounds");
 // Sample signatures are a filter only: no signature-based pruning of syntactically distinct candidates.
 const m=(1n<<BigInt(w))-1n,inputs=[[0n,0n],[1n,0n],[0n,1n],[m,m],[m,1n],[1n,m],[m>>1n,2n],[3n,5n]];
 let s=19n;for(let i=0;i<16;i++){s=(s*6364136223846793005n+1n)&m;const a=s;s=(s*6364136223846793005n+1n)&m;inputs.push([a,s]);}
 const expected=inputs.map(a=>wordEval(target,w,a)),levels=Array.from({length:maxCost+1},()=>[]),history=[];
 let best=null,proofAttempts=0;
 function consider(tree,cost){
 const signature=inputs.map(a=>wordEval(tree,w,a)),matches=signature.every((v,i)=>v===expected[i]);
 let proof=null;if(matches){proof=symbolicCheck(tree,target,w,2,{nodeLimit});proofAttempts++;}
 const c={id:history.length,tree,cost,sampleMatch:matches,proof};history.push(c);levels[cost].push(tree);
 if(proof?.status==="proved")best=c;
 }
 outer:for(let cost=0;cost<=maxCost;cost++){
  if(cost===0){for(const t of [["arg",0],["arg",1],["const","0"],["const","1"]]){consider(t,cost);if(best||history.length>=budget)break outer;}continue;}
  for(const op of ["not","shl1","shr1"])for(const t of levels[cost-1]){consider([op,t],cost);if(best||history.length>=budget)break outer;}
  for(const op of ["add","sub","xor","and","or"])for(let i=0;i<cost;i++)for(const a of levels[i])for(const b of levels[cost-1-i]){consider([op,a,b],cost);if(best||history.length>=budget)break outer;}
 }
 return {target,width:w,config:{budget,maxCost,nodeLimit},best,proofAttempts,history};
}

function inventionStudy(){
 const a=["arg",0],b=["arg",1],x=["add",["xor",a,b],["shl1",["and",a,b]]];
 const generated=inventObjectives(),objectives=[{id:"carry-decomposition",target:x},...generated];
 const rows=objectives.map(o=>{const r=discoverEquivalent(o.target,8);return {id:o.id,target:o.target,best:r.best,work:r.history.length,proofAttempts:r.proofAttempts};});
 const abstracts=extractAbstractions(["add",["add",x,x],x]);
 const pruned=pruneAbstractions([{id:"a",body:x},{id:"b",body:["add",a,b]},{id:"c",body:["xor",a,b]}],64);
 let checks=0;for(const w of [8,16,32,64])for(const n of [0,1,7,64,256]){const v=Array.from({length:n},(_,i)=>BigInt(i));const r=wideSequence(w,["recurse-fold",["map",["input"],["add",a,["const","1"]]],"0",["add",a,b]],v);const expected=v.reduce((s,x)=>s+((x+1n)&((1n<<BigInt(w))-1n)),0n)&((1n<<BigInt(w))-1n);if(r.value!==expected)throw Error("sequence");checks++;}
 if(!abstracts.length||pruned.retained.length!==2)throw Error("abstraction study");
 return {rows,abstracts,pruned,sequenceChecks:checks};
}
export {wideSequence,extractAbstractions,pruneAbstractions,inventObjectives,discoverEquivalent,inventionStudy};
