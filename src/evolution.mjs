function assertInt(x,lo,hi,name){if(!Number.isSafeInteger(x)||x<lo||x>hi)throw new RangeError(name);}

function seeded(seed){
  assertInt(seed,0,0xffffffff,"seed");
  let s=seed>>>0;
  return ()=>{
    s=(s+0x6d2b79f5)>>>0;
    let z=Math.imul(s^(s>>>15),s|1);
    z^=z+Math.imul(z^(z>>>7),z|61);
    return ((z^(z>>>14))>>>0)/4294967296;
  };
}

function pick(rng,n){return Math.floor(rng()*n);}

function sequenceOperators(makeGene,maxLength){
  assertInt(maxLength,1,256,"maxLength");
  return {
    random(rng){return Array.from({length:pick(rng,maxLength+1)},()=>makeGene(rng));},
    mutate(genome,rng){
      const result=genome.map(p=>p.slice()), actions=[];
      if(result.length<maxLength)actions.push("insert");
      if(result.length>0)actions.push("delete","replace");
      const op=actions[pick(rng,actions.length)];
      if(op==="insert")result.splice(pick(rng,result.length+1),0,makeGene(rng));
      else if(op==="delete")result.splice(pick(rng,result.length),1);
      else if(op==="replace")result[pick(rng,result.length)]=makeGene(rng);
      return result;
    },
    crossover(a,b,rng){return a.slice(0,pick(rng,a.length+1)).concat(b.slice(pick(rng,b.length+1))).slice(0,maxLength).map(p=>p.slice());}
  };
}

function evolve(domain,{seed=1,budget=512,population=16,strategy="evolution",crossoverRate=0.35}={}){
  assertInt(seed,0,0xffffffff,"seed");assertInt(budget,1,10000,"budget");assertInt(population,1,budget,"population");
  if(!["evolution","random"].includes(strategy))throw new RangeError("strategy");
  if(!Number.isFinite(crossoverRate)||crossoverRate<0||crossoverRate>1)throw new RangeError("crossoverRate");
  const rng=seeded(seed),history=[],pool=[];
  const rank=(a,b)=>a.score.failures-b.score.failures||domain.cost(a.score)-domain.cost(b.score)||a.id-b.id;
  const tournament=()=>{const a=pool[pick(rng,pool.length)],b=pool[pick(rng,pool.length)];return rank(a,b)<=0?a:b;};
  for(let id=0;id<budget;id++){
    let genome,parents=[],operation="random";
    if(id<population||strategy==="random")genome=domain.random(rng);
    else{
      const a=tournament();parents=[a.id];genome=a.genome;
      if(rng()<crossoverRate){const b=tournament();parents.push(b.id);genome=domain.crossover(genome,b.genome,rng);operation="crossover+mutation";}
      else operation="mutation";
      genome=domain.mutate(genome,rng);
    }
    const score=domain.evaluate(genome);
    assertInt(score.failures,0,Number.MAX_SAFE_INTEGER,"failures");
    assertInt(domain.cost(score),0,Number.MAX_SAFE_INTEGER,"cost");
    const candidate={id,parents,operation,genome,score};
    history.push(candidate);pool.push(candidate);pool.sort(rank);
    if(pool.length>population)pool.pop();
  }
  return {schema:1,domain:domain.id,config:{seed,budget,population,strategy,crossoverRate},best:pool[0],history};
}

export {assertInt,seeded,pick,sequenceOperators,evolve};
