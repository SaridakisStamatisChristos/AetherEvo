import {makeSpace,evaluateSyntax,composeSearch,rankCandidate,dominatesCandidate} from "../src/compositional.mjs";
import {evaluateTree} from "../src/expression.mjs";
import {oracle} from "../src/register.mjs";
import {readFileSync} from "node:fs";
const leaves=Object.freeze(["a","b","zero","one"]);
const unary=Object.freeze(["not","shl1","shr1"]);
const binary=Object.freeze(["add","sub","and","or","xor"]);

function independent(bits,t,a,b){
  const mod=2**bits,[op,l,r]=t;
  if(op==="a")return a;if(op==="b")return b;if(op==="zero")return 0;if(op==="one")return 1;
  const x=independent(bits,l,a,b),y=r?independent(bits,r,a,b):0;
  let v;
  if(op==="add")v=x+y;else if(op==="sub")v=x-y;else if(op==="not")v=mod-1-x;else if(op==="shl1")v=x*2;else if(op==="shr1")v=Math.floor(x/2);
  else{v=0;for(let i=0;i<bits;i++){const u=Math.floor(x/2**i)%2,w=Math.floor(y/2**i)%2;v+=(op==="and"?u*w:op==="or"?Math.max(u,w):op==="xor"?(u+w)%2:(()=>{throw Error(op)})())*2**i;}}
  return ((v%mod)+mod)%mod;
}

function countOps(t){return t.length===1?0:1+t.slice(1).reduce((a,c)=>a+countOps(c),0);}

function qualification(){
  let checks=0,workUnits=0,evaluations=0,probes=0;const results=[];
  const ok=(v,m)=>{checks++;if(!v)throw Error(m);};
  const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m);
  const rejects=(f,m)=>{let hit=false;try{f();}catch{hit=true;}ok(hit,m);};
  rejects(()=>composeSearch({budget:3}),"budget");rejects(()=>composeSearch({maxOps:7}),"ops");rejects(()=>composeSearch({bits:7}),"bits");rejects(()=>composeSearch({strategy:"bad"}),"strategy");
  // For a completed cost-1 enumeration, compare exact semantic coverage with brute-force syntax.
  for(let bits=2;bits<=4;bits++){
    const space=makeSpace(bits),run=composeSearch({bits,maxOps:1,budget:512,strategy:"enumeration"});
    ok(run.stats.completedEnumeration,"complete bounded grammar");
    const brute=new Set(leaves.map(x=>space.terminals[x]));
    for(const x of leaves){
      for(const op of unary)brute.add(space.combine(op,space.terminals[x]));
      for(const y of leaves)for(const op of binary)brute.add(space.combine(op,space.terminals[x],space.terminals[y]));
    }
    eq([...new Set(run.library.map(c=>evaluateSyntax(space,c.tree)))].sort(),[...brute].sort(),"complete semantic coverage");
    const prefix=run.history.filter(c=>c.tree);
    for(const c of prefix)for(let a=0;a<space.size;a++)for(let b=0;b<space.size;b++)eq(evaluateSyntax(space,c.tree).charCodeAt(a*space.size+b),independent(bits,c.tree,a,b),"independent composition");
  }
  for(const task of ["affine","average","xor"])for(let seed=0;seed<4;seed++){
    const opts={task,seed,budget:2048,maxOps:4};
    const runs=["random","enumeration","hybrid"].map(strategy=>composeSearch({...opts,strategy}));
    eq(runs[1].history.slice(0,runs[2].stats.enumUnits),runs[2].history.slice(0,runs[2].stats.enumUnits),"shared enumeration prefix");
    for(const run of runs){
      workUnits+=run.stats.workUnits;evaluations+=run.stats.evaluations;probes+=run.stats.probes;
      eq(run.stats.workUnits,2048,"budget");
      if(run.config.strategy==="hybrid"){ok(run.stats.paretoUnits>=Math.ceil(2048*0.2),"reserved composition");ok(run.stats.paretoParents>0,"Pareto selection exercised");eq(run.stats.enumUnits+run.stats.probes+run.stats.paretoUnits,2048,"phase accounting");}eq(run.stats.evaluations+run.stats.probes-run.stats.probeHits,2048,"accounting");
      eq(run.stats.uniqueSemantics+run.stats.duplicates,run.stats.evaluations,"semantic count");
      const candidates=run.history.filter(c=>c.tree);
      eq(run.best,candidates.slice().sort(rankCandidate)[0],"global best");
      for(const c of candidates){
        eq(countOps(c.tree),c.ops,"cost");
        ok(c.ops<=run.config.maxOps,"cost bound");
        ok(c.parents.every(p=>Number.isSafeInteger(p)&&p<c.id&&p>=0&&run.history[p].tree),"lineage");
        ok(run.front.some(x=>dominatesCandidate(x,c)||(x.failures===c.failures&&x.ops===c.ops)),"front covers");
        if(c.firstCounterexample){const w=c.firstCounterexample;eq(independent(4,c.tree,w.a,w.b),w.actual,"witness");ok(w.expected!==w.actual,"failure");}
      }
      for(const c of run.front)ok(!candidates.some(x=>dominatesCandidate(x,c)),"nondominated");
      let failures=0;for(let a=0;a<16;a++)for(let b=0;b<16;b++)if(independent(4,run.best.tree,a,b)!==oracle(task,4,a,b))failures++;
      eq(failures,run.best.failures,"independent winner");
      for(const c of run.history.filter(x=>x.phase==="inverse"))eq(c.failures,0,"inverse exact");
    }
    results.push({task,seed,...Object.fromEntries(runs.map(r=>[r.config.strategy,{best:r.best,front:r.front,stats:r.stats}]))});
  }
  eq(composeSearch({budget:128}),composeSearch({budget:128}),"determinism");
  return {checks,workUnits,evaluations,probes,results};
}

const result=qualification();
const expected=JSON.parse(readFileSync(new URL("../evidence/compositional.json",import.meta.url),"utf8"));
if(JSON.stringify(result.results)!==JSON.stringify(expected.results))throw Error("compositional evidence regression");
for(const r of result.results)for(const strategy of ["random","enumeration","hybrid"]){const c=r[strategy].best,s=evaluateTree(r.task,4,c.tree);if(s.failures!==c.failures||s.ops!==c.ops)throw Error("expression evaluator mismatch");}
console.log(JSON.stringify({checks:result.checks+1+result.results.length*3,workUnits:result.workUnits,evaluations:result.evaluations,probes:result.probes}));
