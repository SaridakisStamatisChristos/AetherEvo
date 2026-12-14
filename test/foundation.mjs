import { execute, evaluate, referenceNetwork, rank, search } from '../src/core.mjs';

import {readFileSync} from "node:fs";
const historical=JSON.parse(readFileSync(new URL("../evidence/foundation.json",import.meta.url),"utf8")).results;

function qualification() {
  let checks=0;
  const eq=(a,b,msg)=>{checks++;if(JSON.stringify(a)!==JSON.stringify(b))throw Error(msg);};
  const ok=(v,msg)=>{checks++;if(!v)throw Error(msg);};
  const rejects=(f,msg)=>{let hit=false;try{f()}catch{hit=true}ok(hit,msg);};
  for(let n=2;n<=10;n++){
    const net=referenceNetwork(n);
    eq(evaluate(n,net).failures,0,"reference");
    eq(net.length,n*(n-1)/2,"reference cost");
    const result=evaluate(n,[]);
    eq(result.cases,2**n,"case count");
    eq(result.failures,2**n-(n+1),"empty network failure count");
    const input=Array.from({length:n},(_,i)=>(i*19%7)-3);
    eq(execute(n,net,input),input.slice().sort((a,b)=>a-b),"sort reference");
  }
  rejects(()=>evaluate(4,[[2,1]]),"reverse comparator");
  rejects(()=>evaluate(4,[[0,4]]),"out of range");
  rejects(()=>execute(3,[],[1,NaN,2]),"NaN");
  rejects(()=>execute(3,[],Array(3)),"sparse input");
  rejects(()=>search({budget:0}),"budget");
  rejects(()=>search({strategy:"bad"}),"strategy");
  rejects(()=>search({population:5,budget:4}),"population");
  const results=[];
  for(let seed=0;seed<12;seed++){
    const options={width:4,seed,budget:512,population:16,maxLength:12};
    const a=search(options), b=search({...options,strategy:"random"});
    eq(a,search(options),"determinism");
    eq(a.history.length,b.history.length,"equal budget");
    eq(a.history.slice(0,16),b.history.slice(0,16),"shared initialization");
    for(const run of [a,b]){
      const best=run.history.slice().sort(rank)[0];
      eq(run.best,best,"global best");
      for(const c of run.history){
        ok(c.parents.every(p=>Number.isInteger(p)&&p>=0&&p<c.id),"acyclic parents");
        ok(c.network.length<=run.config.maxLength,"size budget");
        eq(evaluate(4,c.network),c.score,"recompute score");
        if(c.score.firstCounterexample!==null){
          const out=execute(4,c.network,c.score.firstCounterexample);
          ok(out.some((v,i)=>i>0&&out[i-1]>v),"counterexample witness");
        }
      }
    }
    results.push({seed,evolution:{failures:a.best.score.failures,comparators:a.best.score.comparators},random:{failures:b.best.score.failures,comparators:b.best.score.comparators}});
  }
  eq(results,historical,"historical sorting experiment regression");
  return {checks,results};
}

console.log(JSON.stringify(qualification(),null,2));
