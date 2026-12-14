import {assertInt,seeded,pick} from "./evolution.mjs";
import {oracle} from "./register.mjs";
const leaves=Object.freeze(["a","b","zero","one"]);
const unary=Object.freeze(["not","shl1","shr1"]);
const binary=Object.freeze(["add","sub","and","or","xor"]);
const inverseOps=Object.freeze(["add","sub","xor"]);

function makeSpace(bits){
  assertInt(bits,2,6,"bits");const size=1<<bits,cases=size*size,mask=size-1;
  const signature=fn=>{let s="";for(let i=0;i<cases;i++)s+=String.fromCharCode(fn(i));return s;};
  const terminals={a:signature(i=>Math.floor(i/size)),b:signature(i=>i%size),zero:signature(()=>0),one:signature(()=>1)};
  const apply=(op,x,y)=>{switch(op){case "add":return (x+y)&mask;case "sub":return (x-y)&mask;case "and":return x&y;case "or":return x|y;case "xor":return x^y;case "not":return (~x)&mask;case "shl1":return (x<<1)&mask;case "shr1":return x>>>1;default:throw new TypeError("opcode");}};
  const combine=(op,x,y)=>signature(i=>apply(op,x.charCodeAt(i),y===undefined?0:y.charCodeAt(i)));
  const target=task=>signature(i=>oracle(task,bits,Math.floor(i/size),i%size));
  const required=(op,left,goal)=>signature(i=>{const l=left.charCodeAt(i),g=goal.charCodeAt(i);switch(op){case "add":return (g-l)&mask;case "sub":return (l-g)&mask;case "xor":return l^g;default:throw new TypeError("noninvertible root");}});
  return {bits,size,cases,terminals,combine,target,required};
}

function randomExpression(rng,ops){
  if(ops===0)return [leaves[pick(rng,leaves.length)]];
  const op=[...unary,...binary][pick(rng,8)];
  if(unary.includes(op))return [op,randomExpression(rng,ops-1)];
  const left=pick(rng,ops);return [op,randomExpression(rng,left),randomExpression(rng,ops-1-left)];
}

function evaluateSyntax(space,tree){
  const [op,l,r]=tree;
  if(leaves.includes(op))return space.terminals[op];
  return space.combine(op,evaluateSyntax(space,l),r?evaluateSyntax(space,r):undefined);
}

function rankCandidate(a,b){return a.failures-b.failures||a.ops-b.ops||a.id-b.id;}

function dominatesCandidate(a,b){return a.failures<=b.failures&&a.ops<=b.ops&&(a.failures<b.failures||a.ops<b.ops);}

function paretoInsert(front,c){
  if(front.some(x=>dominatesCandidate(x,c)||(x.failures===c.failures&&x.ops===c.ops)))return front;
  return [...front.filter(x=>!dominatesCandidate(c,x)),c].sort(rankCandidate);
}

function* enumerateFragments(levels,maxOps){
  for(const name of leaves)yield {tree:[name],op:name,parents:[],ops:0};
  for(let cost=1;cost<=maxOps;cost++){
    for(const x of levels[cost-1])for(const op of unary)yield {op,parents:[x],ops:cost};
    for(let i=0;i<cost;i++){
      const j=cost-1-i;
      for(const x of levels[i])for(const y of levels[j])for(const op of binary){
        if(op!=="sub"&&x.id>y.id)continue;
        yield {op,parents:[x,y],ops:cost};
      }
    }
  }
}

function composeSearch({task="affine",bits=4,seed=1,budget=2048,maxOps=4,strategy="hybrid"}={}){
  assertInt(seed,0,0xffffffff,"seed");assertInt(budget,4,10000,"budget");assertInt(maxOps,1,6,"maxOps");
  if(!["random","enumeration","hybrid"].includes(strategy))throw new RangeError("strategy");
  const space=makeSpace(bits),goal=space.target(task),rng=seeded(seed),history=[],archive=new Map(),levels=Array.from({length:maxOps+1},()=>[]);
  let best=null,front=[],evaluations=0,probes=0,probeHits=0,duplicates=0,firstSolvedAt=null,enumUnits=0,exhausted=false,paretoUnits=0,paretoParents=0;
  const assess=(signature,tree,ops,phase,parents,op,probe=null)=>{
    let failures=0,firstCounterexample=null;
    for(let i=0;i<space.cases;i++)if(signature.charCodeAt(i)!==goal.charCodeAt(i)){
      failures++;if(firstCounterexample===null)firstCounterexample={a:Math.floor(i/space.size),b:i%space.size,expected:goal.charCodeAt(i),actual:signature.charCodeAt(i)};
    }
    const candidate={id:history.length,phase,op,parents:parents.map(x=>x.id),tree,ops,failures,firstCounterexample,probe};
    history.push(candidate);evaluations++;
    if(best===null||rankCandidate(candidate,best)<0)best=candidate;
    if(failures===0&&firstSolvedAt===null)firstSolvedAt=history.length;
    front=paretoInsert(front,candidate);
    const old=archive.get(signature),entry={...candidate,signature};
    if(old)duplicates++;
    if(!old||ops<old.ops){
      archive.set(signature,entry);
      if(phase==="enumeration")levels[ops].push(entry);
    }
    return candidate;
  };
  const emit=(d,phase,probe=null)=>{
    const {op,parents,ops}=d;
    const tree=d.tree??[op,...parents.map(x=>x.tree)];
    const signature=parents.length?space.combine(op,parents[0].signature,parents[1]?.signature):evaluateSyntax(space,tree);
    return assess(signature,tree,ops,phase,parents,op,probe);
  };
  if(strategy==="random"){
    while(history.length<budget){const ops=pick(rng,maxOps+1),tree=randomExpression(rng,ops);emit({tree,op:tree[0],parents:[],ops},"random");}
  }else{
    const iterator=enumerateFragments(levels,maxOps),quota=strategy==="enumeration"?budget:Math.max(4,Math.floor(budget*0.6));
    while(history.length<quota){
      const next=iterator.next();
      if(next.done){exhausted=true;break;}
      emit(next.value,"enumeration");enumUnits++;
    }
    if(strategy==="hybrid"){
      // Snapshot the canonical library. Inverse lookup probes and their successful candidates share one work unit.
      const library=[...archive.values()].sort((a,b)=>a.ops-b.ops||a.id-b.id);
      const probeLimit=Math.max(history.length,Math.floor(budget*0.8));
      for(const left of library){
        if(history.length>=probeLimit||left.ops>=maxOps)break;
        for(const op of inverseOps){
          if(history.length>=probeLimit)break;
          probes++;
          const right=archive.get(space.required(op,left.signature,goal));
          const probe={left:left.id,operator:op,matched:right?.id??null};
          if(right&&left.ops+right.ops+1<=maxOps){
            probeHits++;
            const c=emit({op,parents:[left,right],ops:left.ops+right.ops+1},"inverse",probe);
            if(c.failures!==0)throw Error("inverse composition invariant");
          }else history.push({id:history.length,phase:"inverse-miss",probe});
        }
      }
      while(history.length<budget){
        paretoUnits++;
        const entries=[...archive.values()],eligible=entries.filter(x=>x.ops<maxOps);
        const pool=front.filter(x=>x.ops<maxOps);
        let x;
        if(pool.length&&rng()<0.5){
          paretoParents++;
          const c=pool[pick(rng,pool.length)];x={...c,signature:evaluateSyntax(space,c.tree)};
        }else x=eligible[pick(rng,eligible.length)];
        const partners=entries.filter(y=>x.ops+y.ops+1<=maxOps);
        if(rng()<0.35||!partners.length)emit({op:unary[pick(rng,unary.length)],parents:[x],ops:x.ops+1},"pareto-compose");
        else{const y=partners[pick(rng,partners.length)];emit({op:binary[pick(rng,binary.length)],parents:[x,y],ops:x.ops+y.ops+1},"pareto-compose");}
      }
    }
  }
  return {schema:1,domain:"compositional-v1",config:{task,bits,seed,budget,maxOps,strategy},best,front,stats:{workUnits:history.length,evaluations,probes,probeHits,duplicates,uniqueSemantics:archive.size,enumUnits,paretoUnits,paretoParents,completedEnumeration:exhausted,firstSolvedAt},library:[...archive.values()].map(({signature,...entry})=>entry),history};
}

export {makeSpace,evaluateSyntax,composeSearch,rankCandidate,dominatesCandidate};
