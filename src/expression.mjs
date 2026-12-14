import {assertInt,seeded,pick} from "./evolution.mjs";
import {oracle} from "./register.mjs";
const TERMINALS=Object.freeze(["a","b","zero","one"]);
const UNARY=Object.freeze(["not","shl1","shr1"]);
const BINARY=Object.freeze(["add","sub","and","or","xor"]);

function arity(op){if(TERMINALS.includes(op))return 0;if(UNARY.includes(op))return 1;if(BINARY.includes(op))return 2;throw new TypeError("unknown opcode");}

function inspect(tree,maxDepth=6,maxNodes=127){
  assertInt(maxDepth,0,6,"maxDepth");assertInt(maxNodes,1,127,"maxNodes");
  let nodes=0,depth=0,ops=0;
  function visit(t,d){
    if(d>maxDepth||++nodes>maxNodes)throw new RangeError("tree bounds");
    if(!Array.isArray(t)||typeof t[0]!=="string")throw new TypeError("tree node");
    const n=arity(t[0]);
    if(t.length!==n+1)throw new TypeError("arity");
    depth=Math.max(depth,d);if(n)ops++;
    for(let i=1;i<=n;i++)visit(t[i],d+1);
  }
  visit(tree,0);return {nodes,depth,ops};
}

function applyOp(op,x,y,mask){
  switch(op){
    case "not":return (~x)&mask;
    case "shl1":return (x<<1)&mask;
    case "shr1":return x>>>1;
    case "add":return (x+y)&mask;
    case "sub":return (x-y)&mask;
    case "and":return x&y;
    case "or":return x|y;
    case "xor":return x^y;
    default:throw new TypeError("operator");
  }
}

function makeInputs(bits){
  assertInt(bits,2,6,"bits");
  const size=1<<bits,n=size*size,a=new Uint8Array(n),b=new Uint8Array(n),zero=new Uint8Array(n),one=new Uint8Array(n).fill(1);
  for(let i=0;i<n;i++){a[i]=Math.floor(i/size);b[i]=i%size;}
  return {a,b,zero,one,n,mask:size-1,size};
}

function vector(tree,inputs){
  const [op,l,r]=tree;
  if(TERMINALS.includes(op))return inputs[op];
  const x=vector(l,inputs),y=r?vector(r,inputs):null,result=new Uint8Array(inputs.n);
  for(let i=0;i<result.length;i++)result[i]=applyOp(op,x[i],y?y[i]:0,inputs.mask);
  return result;
}

function makeEvaluator(task,bits,maxDepth,maxNodes){
  const inputs=makeInputs(bits),expected=Uint8Array.from(inputs.a,(a,i)=>oracle(task,bits,a,inputs.b[i]));
  const pop=new Uint8Array(1<<bits);for(let i=1;i<pop.length;i++)pop[i]=pop[i>>>1]+(i&1);
  return tree=>{
    const {nodes,ops}=inspect(tree,maxDepth,maxNodes),actual=vector(tree,inputs);
    let failures=0,bitErrors=0,firstCounterexample=null;
    for(let i=0;i<actual.length;i++){const diff=actual[i]^expected[i];bitErrors+=pop[diff];if(diff){failures++;if(!firstCounterexample)firstCounterexample={a:inputs.a[i],b:inputs.b[i],expected:expected[i],actual:actual[i]};}}
    // Each character encodes one exact output, not a hash. String length is at most 4096.
    return {failures,bitErrors,ops,nodes,cases:inputs.n,firstCounterexample,signature:String.fromCharCode(...actual)};
  };
}

function evaluateTree(task,bits,tree){const {signature,...score}=makeEvaluator(task,bits,6,127)(tree);return score;}

function executeTree(bits,tree,a,b){
  inspect(tree);assertInt(bits,2,6,"bits");const mask=(1<<bits)-1;
  assertInt(a,0,mask,"a");assertInt(b,0,mask,"b");
  function run(t){const [op,x,y]=t;if(op==="a")return a;if(op==="b")return b;if(op==="zero")return 0;if(op==="one")return 1;return applyOp(op,run(x),y?run(y):0,mask);}
  return run(tree);
}

function randomTree(rng,depth){
  if(depth===0||rng()<0.3)return [TERMINALS[pick(rng,TERMINALS.length)]];
  const ops=[...UNARY,...BINARY],op=ops[pick(rng,ops.length)],children=[];
  for(let i=0;i<arity(op);i++)children.push(randomTree(rng,depth-1));
  return [op,...children];
}

function locations(tree){
  const out=[];function visit(t,path){out.push({node:t,path});for(let i=1;i<t.length;i++)visit(t[i],[...path,i]);}visit(tree,[]);return out;
}

function replace(tree,path,node){
  if(!path.length)return node;
  const [i,...rest]=path;return tree.map((x,j)=>i===j?replace(x,rest,node):x);
}

function boundedTree(rng,maxDepth,maxNodes){
  for(let i=0;i<16;i++){const t=randomTree(rng,pick(rng,maxDepth+1));try{inspect(t,maxDepth,maxNodes);return t;}catch(e){if(!(e instanceof RangeError))throw e;}}
  return [TERMINALS[pick(rng,TERMINALS.length)]];
}

function mutateTree(tree,rng,maxDepth,maxNodes){
  const sites=locations(tree);
  for(let i=0;i<12;i++){
    const site=sites[pick(rng,sites.length)],remaining=maxDepth-site.path.length,mode=pick(rng,3);
    let newNode;
    if(mode===0)newNode=randomTree(rng,pick(rng,Math.min(3,remaining)+1));
    else if(mode===1&&site.node.length>1)newNode=site.node[1+pick(rng,site.node.length-1)];
    else {const ops=site.node.length===1?TERMINALS:site.node.length===2?UNARY:BINARY;newNode=[ops[pick(rng,ops.length)],...site.node.slice(1)];}
    const result=replace(tree,site.path,newNode);
    try{inspect(result,maxDepth,maxNodes);return result;}catch(e){if(!(e instanceof RangeError))throw e;}
  }
  return tree;
}

function crossoverTree(a,b,rng,maxDepth,maxNodes){
  const as=locations(a),bs=locations(b);
  for(let i=0;i<12;i++){const site=as[pick(rng,as.length)],donor=bs[pick(rng,bs.length)],result=replace(a,site.path,donor.node);
    try{inspect(result,maxDepth,maxNodes);return result;}catch(e){if(!(e instanceof RangeError))throw e;}
  }
  return a;
}

function rank(a,b){return a.score.failures-b.score.failures||a.score.ops-b.score.ops||a.score.nodes-b.score.nodes||a.id-b.id;}

function gradient(a,b){return a.score.bitErrors-b.score.bitErrors||rank(a,b);}

function dominates(a,b){return a.score.failures<=b.score.failures&&a.score.ops<=b.score.ops&&(a.score.failures<b.score.failures||a.score.ops<b.score.ops);}

function updateFront(front,c){
  if(front.some(x=>dominates(x,c)||(x.score.failures===c.score.failures&&x.score.ops===c.score.ops&&rank(x,c)<=0)))return front;
  return [...front.filter(x=>!dominates(c,x)&&!(x.score.failures===c.score.failures&&x.score.ops===c.score.ops)),c].sort(rank);
}

function searchTrees({task="affine",bits=4,seed=1,budget=1024,population=32,maxDepth=4,maxNodes=31,strategy="diverse"}={}){
  assertInt(seed,0,0xffffffff,"seed");assertInt(budget,1,10000,"budget");assertInt(population,1,budget,"population");assertInt(maxDepth,1,6,"maxDepth");assertInt(maxNodes,1,127,"maxNodes");
  if(!["random","elitist","diverse"].includes(strategy))throw new RangeError("strategy");
  const evaluate=makeEvaluator(task,bits,maxDepth,maxNodes),rng=seeded(seed),history=[],pool=[],semantic=new Map();
  let best=null,front=[],lastImprovement=0,immigrants=0,duplicates=0;
  const choose=()=>{
    if(strategy!=="diverse"){const a=pool[pick(rng,pool.length)],b=pool[pick(rng,pool.length)];return rank(a,b)<=0?a:b;}
    // Sampled-case tournament: filter four contestants on two cases, then use bit-error gradient.
    let cs=Array.from({length:4},()=>pool[pick(rng,pool.length)]);
    for(let j=0;j<2&&cs.length>1;j++){
      const i=pick(rng,cs[0].score.cases);
      const error=c=>c.signature.charCodeAt(i)^oracle(task,bits,Math.floor(i/(1<<bits)),i%(1<<bits));
      const min=Math.min(...cs.map(c=>error(c)===0?0:1));
      cs=cs.filter(c=>(error(c)===0?0:1)===min);
    }
    return cs.sort(gradient)[0];
  };
  for(let id=0;id<budget;id++){
    let genome,parents=[],operation="random";
    const stagnation=id-lastImprovement;
    if(id<population||strategy==="random")genome=boundedTree(rng,maxDepth,maxNodes);
    else if(strategy==="diverse"&&rng()<(stagnation>=population*4?0.35:0.1)){
      genome=boundedTree(rng,maxDepth,maxNodes);operation="immigrant";immigrants++;
    }else{
      const a=choose();genome=a.genome;parents=[a.id];operation="mutation";
      if(rng()<0.35){const b=choose();parents.push(b.id);genome=crossoverTree(genome,b.genome,rng,maxDepth,maxNodes);operation="crossover+mutation";}
      genome=mutateTree(genome,rng,maxDepth,maxNodes);
      if(strategy==="diverse"&&stagnation>=population*4){genome=mutateTree(genome,rng,maxDepth,maxNodes);operation+="+mutation";}
    }
    const {signature,...score}=evaluate(genome),c={id,parents,operation,genome,score},entry={...c,signature};
    history.push(c);
    if(!best||rank(c,best)<0){best=c;lastImprovement=id;}
    front=updateFront(front,c);
    if(semantic.has(signature))duplicates++;else semantic.set(signature,id);
    if(strategy==="diverse"){
      const same=pool.findIndex(x=>x.signature===signature);
      if(same<0)pool.push(entry);else if(rank(entry,pool[same])<0)pool[same]=entry;
      // Preserve best-by-exact-error candidate and fill remaining slots by bit-error gradient.
      pool.sort(gradient);
      if(pool.length>population){
        const champion=pool.reduce((a,b)=>rank(a,b)<=0?a:b);
        const drop=pool[pool.length-1].id===champion.id?pool.length-2:pool.length-1;
        pool.splice(drop,1);
      }
    }else{pool.push(entry);pool.sort(rank);if(pool.length>population)pool.pop();}
  }
  return {schema:1,domain:"expression-v1",config:{task,bits,seed,budget,population,maxDepth,maxNodes,strategy},best,front,stats:{uniqueSemantics:semantic.size,duplicates,immigrants},history};
}

export {inspect,makeEvaluator,evaluateTree,executeTree,boundedTree,mutateTree,crossoverTree,rank,dominates,searchTrees};
