import {seeded} from "../src/evolution.mjs";
import {oracle} from "../src/register.mjs";
import {inspect,makeEvaluator,evaluateTree,executeTree,boundedTree,mutateTree,crossoverTree,rank,dominates,searchTrees} from "../src/expression.mjs";
import {readFileSync} from "node:fs";
function independent(bits,t,a,b){
  const mod=1n<<BigInt(bits),mask=mod-1n,[op,l,r]=t;
  if(op==="a")return BigInt(a);if(op==="b")return BigInt(b);if(op==="one")return 1n;if(op==="zero")return 0n;
  const x=independent(bits,l,a,b),y=r?independent(bits,r,a,b):0n;
  switch(op){case "add":return (x+y)&mask;case "sub":return (x-y)&mask;case "and":return x&y;case "or":return x|y;case "xor":return x^y;case "not":return (~x)&mask;case "shl1":return (x*2n)&mask;case "shr1":return x/2n;default:throw Error(op);}
}

function qualification(){
  let checks=0,evaluations=0,caseEvaluations=0;const results=[];
  const ok=(v,m)=>{checks++;if(!v)throw Error(m);};
  const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m);
  const rejects=(f,m)=>{let hit=false;try{f();}catch{hit=true;}ok(hit,m);};
  const refs={affine:["add",["add",["shl1",["a"]],["a"]],["b"]],average:["add",["and",["a"],["b"]],["shr1",["xor",["a"],["b"]]]],xor:["xor",["a"],["b"]]};
  for(const task of Object.keys(refs))for(let bits=2;bits<=6;bits++){
    eq(evaluateTree(task,bits,refs[task]).failures,0,"reference");
    for(let a=0;a<2**bits;a++)for(let b=0;b<2**bits;b++)eq(executeTree(bits,refs[task],a,b),Number(independent(bits,refs[task],a,b)),"reference scalar");
  }
  rejects(()=>inspect(["add",["a"]]),"arity");rejects(()=>inspect(["bogus"]),"opcode");
  const cycle=["not"];cycle.push(cycle);rejects(()=>inspect(cycle),"cycle");
  rejects(()=>inspect(["not",["a"]],0),"depth");rejects(()=>inspect(["not",["a"]],3,1),"size");
  rejects(()=>executeTree(4,["a"],16,0),"input");
  rejects(()=>searchTrees({population:0}),"population");
  rejects(()=>searchTrees({strategy:"bogus"}),"strategy");
  const rng=seeded(993),ev=makeEvaluator("affine",4,4,31);
  for(let i=0;i<128;i++){
    const t=boundedTree(rng,4,31),u=mutateTree(t,rng,4,31),v=crossoverTree(t,u,rng,4,31);
    inspect(u,4,31);inspect(v,4,31);
    for(const tree of [t,u,v]){
      const score=ev(tree);for(let a=0;a<16;a++)for(let b=0;b<16;b++){
        const expected=Number(independent(4,tree,a,b));eq(score.signature.charCodeAt(a*16+b),expected,"independent vector");eq(executeTree(4,tree,a,b),expected,"independent scalar");
      }
    }
  }
  for(const task of Object.keys(refs))for(let seed=0;seed<8;seed++){
    const opts={task,seed,budget:1024,population:32};
    const runs=["random","elitist","diverse"].map(strategy=>searchTrees({...opts,strategy}));
    eq(runs[0].history.slice(0,32),runs[1].history.slice(0,32),"matched init");
    eq(runs[0].history.slice(0,32),runs[2].history.slice(0,32),"matched init");
    for(const run of runs){
      evaluations+=run.history.length;caseEvaluations+=run.history.length*256;
      eq(run.history.length,1024,"budget");eq(run.best,run.history.slice().sort(rank)[0],"global best");
      eq(run.stats.uniqueSemantics+run.stats.duplicates,run.history.length,"semantic count");
      for(const c of run.history){
        inspect(c.genome,4,31);ok(c.parents.every(p=>Number.isSafeInteger(p)&&p>=0&&p<c.id),"lineage");
        ok(run.front.some(x=>dominates(x,c)||(x.score.failures===c.score.failures&&x.score.ops===c.score.ops)),"front covers");
      }
      for(const x of run.front)ok(!run.history.some(c=>dominates(c,x)),"front exact");
      let failures=0,bitErrors=0;
      for(let a=0;a<16;a++)for(let b=0;b<16;b++){const actual=Number(independent(4,run.best.genome,a,b)),expected=oracle(task,4,a,b);if(actual!==expected)failures++;let d=actual^expected;while(d){bitErrors+=d&1;d>>>=1;}}
      eq(run.best.score.failures,failures,"winner independent correctness");eq(run.best.score.bitErrors,bitErrors,"winner independent gradient");
    }
    results.push({task,seed,...Object.fromEntries(runs.map(r=>[r.config.strategy,{best:r.best,front:r.front,stats:r.stats}]))});
  }
  eq(searchTrees({budget:64,population:8,seed:123}),searchTrees({budget:64,population:8,seed:123}),"determinism");
  return {checks,evaluations,caseEvaluations,results};
}

const result=qualification();
const expected=JSON.parse(readFileSync(new URL("../evidence/expression.json",import.meta.url),"utf8"));
if(JSON.stringify(result.results)!==JSON.stringify(expected.results))throw Error("expression evidence regression");
console.log(JSON.stringify({checks:result.checks+1,evaluations:result.evaluations,caseEvaluations:result.caseEvaluations}));
