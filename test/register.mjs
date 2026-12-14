import {seeded} from "../src/evolution.mjs";
import {executeProgram,oracle,evaluateProgram,referenceProgram,registerDomain,searchPrograms} from "../src/register.mjs";

function independent(bits,program,a,b){
  const mod=2**bits, r=[a,b,0,0];
  for(const [op,d,s,t] of program){
    const x=r[s],y=r[t];
    let v;
    if(op==="add")v=x+y;
    else if(op==="sub")v=x-y;
    else if(op==="shl1")v=2*x;
    else if(op==="shr1")v=Math.floor(x/2);
    else {
      v=0;
      for(let k=0;k<bits;k++){
        const u=Math.floor(x/2**k)%2,w=Math.floor(y/2**k)%2;
        const bit=op==="and"?u*w:op==="or"?Math.max(u,w):op==="xor"?(u+w)%2:1-u;
        v+=bit*2**k;
      }
    }
    r[d]=((v%mod)+mod)%mod;
  }
  return r[2];
}

function qualify(){
  let checks=0, evaluations=0;const results=[];
  const ok=(v,m)=>{checks++;if(!v)throw Error(m);};
  const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m);
  const reject=(f,m)=>{let hit=false;try{f();}catch{hit=true;}ok(hit,m);};
  for(let bits=2;bits<=6;bits++)for(const task of ["affine","average","xor"]){
    const p=referenceProgram(task);eq(evaluateProgram(task,bits,p).failures,0,"reference");
    for(let a=0;a<2**bits;a++)for(let b=0;b<2**bits;b++)eq(executeProgram(bits,p,a,b),independent(bits,p,a,b),"independent reference");
  }
  reject(()=>executeProgram(4,[["bogus",2,0,1]],0,0),"bad opcode");
  reject(()=>executeProgram(4,[["add",4,0,1]],0,0),"bad destination");
  reject(()=>executeProgram(4,[],16,0),"bad input");
  reject(()=>evaluateProgram("unknown",4,[]),"bad task");
  reject(()=>searchPrograms({maxLength:0}),"bad length");
  reject(()=>searchPrograms({crossoverRate:NaN}),"bad rate");
  const rng=seeded(9981),domain=registerDomain({bits:4,maxLength:12});
  for(let i=0;i<256;i++){
    const p=domain.random(rng);
    for(let a=0;a<16;a++)for(let b=0;b<16;b++)eq(executeProgram(4,p,a,b),independent(4,p,a,b),"differential execution");
  }
  for(const task of ["affine","average","xor"])for(let seed=0;seed<8;seed++){
    const options={task,bits:4,maxLength:8,seed,budget:1024,population:32};
    const a=searchPrograms(options),b=searchPrograms({...options,strategy:"random"});
    evaluations+=a.history.length+b.history.length;
    eq(a,searchPrograms(options),"determinism");
    eq(a.history.slice(0,32),b.history.slice(0,32),"matched initialization");
    for(const run of [a,b]){
      eq(run.history.length,1024,"budget");
      for(const c of run.history){
        ok(c.genome.length<=8,"bound");
        ok(c.parents.every(p=>Number.isSafeInteger(p)&&p>=0&&p<c.id),"lineage");
        ok(c.score.failures>=run.best.score.failures,"global best failures");
        if(c.score.failures===run.best.score.failures)ok(c.score.instructions>=run.best.score.instructions,"global best cost");
        if(c.score.firstCounterexample){
          const w=c.score.firstCounterexample;
          eq(independent(4,c.genome,w.a,w.b),w.actual,"witness actual");
          ok(w.actual!==w.expected,"witness mismatch");
        }
      }
      if(run.best.score.failures===0)for(let x=0;x<16;x++)for(let y=0;y<16;y++)eq(independent(4,run.best.genome,x,y),oracle(task,4,x,y),"independent discovered solution");
    }
    results.push({task,seed,evolution:{score:a.best.score,genome:a.best.genome},random:{score:b.best.score,genome:b.best.genome}});
  }
  return {checks,evaluations,results};
}

console.log(JSON.stringify(qualify(),null,2));
