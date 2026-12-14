const ARMS=Object.freeze(["expression-elitist","expression-diverse","composition-hybrid"]);
const TASKS=Object.freeze(["affine","average","xor"]);

function chooseArm(observations){
  if(!Array.isArray(observations))throw new TypeError("observations");
  const counts=Object.fromEntries(ARMS.map(a=>[a,{trials:0,wins:0}]));
  for(const o of observations){
    if(!ARMS.includes(o?.arm)||typeof o.solved!=="boolean")throw new TypeError("observation");
    counts[o.arm].trials++;counts[o.arm].wins+=Number(o.solved);
  }
  const unseen=ARMS.find(a=>!counts[a].trials);
  if(unseen)return {arm:unseen,reason:"initial-exploration",counts};
  // Integer/rational comparison avoids runtime-dependent log/sqrt ties.
  // Exploration bonus 1/(trials+1), score (wins+1)/(trials+1).
  let arm=ARMS[0];
  for(const a of ARMS.slice(1)){
    const x=counts[a],y=counts[arm];
    const lhs=(x.wins+1)*(y.trials+1),rhs=(y.wins+1)*(x.trials+1);
    if(lhs>rhs||(lhs===rhs&&x.trials<y.trials))arm=a;
  }
  // Mandatory periodic exploration limits starvation.
  if(observations.length%5===0){
    arm=ARMS.reduce((a,b)=>counts[b].trials<counts[a].trials?b:a);
    return {arm,reason:"periodic-exploration",counts};
  }
  return {arm,reason:"optimistic-success-rate",counts};
}

function adaptiveConfig(raw={}){
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).some(k=>!["rounds","budget","bits","seed"].includes(k)))throw new TypeError("adaptive config");
  const {rounds=6,budget=1024,bits=4,seed=0}=raw;
  for(const [x,min,max] of [[rounds,1,32],[budget,32,4096],[bits,2,6],[seed,0,0xffffffff-32]])if(!Number.isSafeInteger(x)||x<min||x>max)throw new RangeError("adaptive bounds");
  return {rounds,budget,bits,seed};
}

function planRound(raw,prior){
  const config=adaptiveConfig(raw),round=prior.length;
  if(round>=config.rounds)throw new RangeError("round limit");
  for(let i=0;i<prior.length;i++){
    const r=prior[i];
    if(r?.round!==i||!Array.isArray(r.observations)||r.observations.length!==TASKS.length||r.observations.some((o,j)=>o.task!==TASKS[j]||!ARMS.includes(o.arm)||typeof o.solved!=="boolean"))throw new TypeError("prior evidence");
  }
  const decisions=TASKS.map(task=>{
    const past=prior.map(r=>r.observations.find(o=>o.task===task));
    const decision=chooseArm(past),trial=decision.counts[decision.arm].trials;
    return {task,...decision,seed:config.seed+trial};
  });
  const jobs=decisions.map(({task,arm,seed})=>({
    id:task,domain:arm==="composition-hybrid"?"composition":"expression",
    config:{task,bits:config.bits,budget:config.budget,seed,strategy:arm==="composition-hybrid"?"hybrid":arm==="expression-elitist"?"elitist":"diverse"}
  }));
  return {round,decisions,plan:{schema:1,name:"round-"+round,limits:{workUnits:config.budget*TASKS.length,caseSlots:config.budget*TASKS.length*2**(2*config.bits)},jobs}};
}

function roundEvidence(planned,summary){
  if(summary?.state!=="complete"||summary.rows?.length!==TASKS.length)throw new Error("incomplete round");
  return {round:planned.round,observations:planned.decisions.map((d,i)=>{
    const row=summary.rows[i];
    if(row.id!==d.task||row.status!=="complete"||typeof row.solved!=="boolean")throw new Error("round mismatch");
    return {task:d.task,arm:d.arm,seed:d.seed,solved:row.solved,failures:row.failures,cost:row.cost,workUnits:row.workUnits};
  })};
}

export {ARMS,TASKS,chooseArm,adaptiveConfig,planRound,roundEvidence};
