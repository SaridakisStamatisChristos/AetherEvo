import {boundedInt,checkType,checkValue,inputCases,compileTerm,vocabularyInfo} from "./vocabulary-core.mjs";

function taskSpec(name,bits){
  boundedInt(bits,2,4,"bits");const n=1<<bits,gray=x=>x^(x>>>1),next=x=>gray((x+1)%n);
  let inputs,output,oracle;
  switch(name){
    case "repeat-inc3":inputs=["u"];output="u";oracle=([a])=>(a+3)%n;break;
    case "fold-sum":inputs=["vec"];output="u";oracle=([v])=>(v[0]+v[1])%n;break;
    case "gray":inputs=["u"];output="u";oracle=([a])=>gray(a);break;
    case "gray-next":inputs=["u"];output="u";oracle=([a])=>next(a);break;
    case "gray-vector":inputs=["vec"];output="vec";oracle=([v])=>v.map(next);break;
    case "gray-vector-sum":inputs=["vec"];output="u";oracle=([v])=>(next(v[0])+next(v[1]))%n;break;
    case "average":inputs=["u","u"];output="u";oracle=([a,b])=>Math.floor((a+b)/2);break;
    case "average-lanes":inputs=["vec"];output="u";oracle=([v])=>Math.floor((v[0]+v[1])/2);break;
    case "carry":inputs=["u","u"];output="bool";oracle=([a,b])=>a+b>=n;break;
    case "text-palindrome":inputs=["text"];output="bool";oracle=([s])=>s===Array.from(s).reverse().join("");break;
    case "set-overlap":inputs=["set","set"];output="bool";oracle=([a,b])=>Array.from({length:bits},(_,i)=>Math.floor(a/2**i)%2&&Math.floor(b/2**i)%2).some(Boolean);break;
    case "graph-edge-present":inputs=["graph","u","u"];output="bool";oracle=([g,a,b])=>a<2&&b<2&&Math.floor(g/2**(2*a+b))%2===1;break;
    default:throw TypeError("unknown task");
  }
  return {name,bits,inputs,output,table:inputCases(inputs,bits).map(oracle)};
}

function normalizeTask(task){
  if(!task||typeof task.name!=="string"||!/^[a-z][a-z0-9-]{0,47}$/.test(task.name)||!Array.isArray(task.inputs)||task.inputs.length>3||!Array.isArray(task.table))throw TypeError("task contract");
  const bits=boundedInt(task.bits,2,4,"bits"),inputs=task.inputs.map(checkType),output=checkType(task.output),cases=inputCases(inputs,bits);
  if(task.table.length!==cases.length)throw RangeError("truth table length");
  for(const v of task.table)checkValue(output,v,bits);
  return {name:task.name,bits,inputs,output,table:JSON.parse(JSON.stringify(task.table))};
}

function tableKey(values){return JSON.stringify(values);}

function scoreTerm(compiled,task,cases=inputCases(task.inputs,task.bits)){
  if(compiled.type!==task.output)throw TypeError("result type");
  let failures=0,firstCounterexample=null;const values=[];
  for(let i=0;i<cases.length;i++){
    const actual=compiled.execute(cases[i]),expected=task.table[i];values.push(actual);
    if(tableKey(actual)!==tableKey(expected)){failures++;firstCounterexample??={input:cases[i],expected,actual};}
  }
  return {failures,cases:cases.length,firstCounterexample,values};
}

function emptyVocabulary(bits){boundedInt(bits,2,4,"bits");return {schema:1,grammar:"typed-vocabulary-v2",bits,modules:[]};}

function compileVocabulary(library){
  if(!library||library.schema!==1||library.grammar!=="typed-vocabulary-v2"||!Array.isArray(library.modules)||library.modules.length>32)throw TypeError("vocabulary schema");
  const bits=boundedInt(library.bits,2,4,"bits"),registry=new Map(),seen=new Set();
  for(let i=0;i<library.modules.length;i++){
    const m=library.modules[i];
    if(!m||m.id!=="m"+i||!m.task||!m.source||!(m.source.kind==="discovery"&&Number.isSafeInteger(m.source.candidateId)&&m.source.candidateId>=0&&Number.isSafeInteger(m.source.workUnits)&&m.source.workUnits>m.source.candidateId||m.source.kind==="transfer"&&/^m\d+$/.test(m.source.moduleId)&&Number.isSafeInteger(m.source.bits)&&m.source.bits>=2&&m.source.bits<=4))throw TypeError("module identity");
    const task=normalizeTask(m.task);if(task.bits!==bits)throw TypeError("module width");
    const compiled=compileTerm(m.body,task.inputs,bits,registry),score=scoreTerm(compiled,task);
    const depth=1+Math.max(0,...compiled.deps.map(id=>registry.get(id).depth));
    if(depth>8||score.failures!==0||m.cost!==compiled.cost||m.surface!==compiled.surface||m.depth!==depth||tableKey(m.dependencies)!==tableKey(compiled.deps))throw Error("module qualification");
    const key=tableKey([task.inputs,task.output,score.values]);if(seen.has(key))throw Error("duplicate module semantics");seen.add(key);
    registry.set(m.id,{inputs:task.inputs,output:task.output,cost:compiled.cost,depth,fn:compiled.fn,key});
  }
  return registry;
}

function executeVocabulary(tree,inputTypes,bits,args,library=emptyVocabulary(bits)){
  if(library.bits!==bits)throw TypeError("library width");
  return compileTerm(tree,inputTypes,bits,compileVocabulary(library)).execute(args);
}

function analyzeVocabulary(tree,inputTypes,bits,library=emptyVocabulary(bits)){
  if(library.bits!==bits)throw TypeError("library width");
  const {type,cost,surface,nodes,deps}=compileTerm(tree,inputTypes,bits,compileVocabulary(library));
  return {type,cost,surface,nodes,dependencies:deps};
}

function normalizeConstants(raw,bits){
  if(!Array.isArray(raw)||raw.length>32)throw TypeError("additional constants");
  const values=Array.from(raw,c=>{
    if(!Array.isArray(c)||c.length!==2)throw TypeError("typed constant");
    const [type,value]=c;checkValue(type,value,bits);return [type,JSON.parse(JSON.stringify(value))];
  });
  if(new Set(values.map(v=>JSON.stringify(v))).size!==values.length)throw TypeError("duplicate constants");
  return values;
}

function searchVocabulary(rawTask,library=emptyVocabulary(rawTask.bits),options={}){
  const task=normalizeTask(rawTask),bits=task.bits;
  if(library.bits!==bits)throw TypeError("library width");
  const registry=compileVocabulary(library);
  const {budget=12000,maxSurface=5,maxCost=64,maxWork=100000000,ops=null,controls=["map"],constants:rawConstants=[]}=options;
  boundedInt(budget,1,50000,"candidate budget");boundedInt(maxSurface,0,8,"surface bound");boundedInt(maxCost,0,256,"expanded bound");boundedInt(maxWork,1,1000000000,"abstract work bound");
  const info=vocabularyInfo(),all=new Map(info.primitives.map(p=>[p.name,p])),selected=ops??info.primitives.map(p=>p.name);
  if(!Array.isArray(selected)||new Set(selected).size!==selected.length||selected.some(x=>!all.has(x)))throw TypeError("operator selection");
  if(!Array.isArray(controls)||new Set(controls).size!==controls.length||controls.some(x=>!["map","fold","repeat","let"].includes(x)))throw TypeError("control selection");
  const constants=normalizeConstants(rawConstants,bits);
  const baseOps=selected.map(x=>all.get(x)),moduleOps=[...registry].map(([id,m])=>({name:"call",id,inputs:m.inputs,output:m.output}));
  const mapOps=[...registry].filter(([,m])=>tableKey(m.inputs)==='["u"]'&&m.output==="u").map(([id])=>({name:"map-call",id,inputs:["vec"],output:"vec"}));
  const hasVector=task.inputs.includes("vec"),useLane=hasVector&&controls.includes("map")||controls.includes("let"),usePair=controls.includes("repeat")||hasVector&&controls.includes("fold");
  const mkContext=(name,types)=>({name,types,cases:inputCases(types,bits),levels:Array.from({length:maxSurface+1},()=>new Map()),seen:new Map()});
  const root=mkContext("root",task.inputs),lane=useLane?mkContext("lane",["u"]):null,pair=usePair?mkContext("pair",["u","u"]):null,contexts=[...(lane?[lane]:[]),...(pair?[pair]:[]),root];
  const history=[];let best=null,work=0,executed=0,duplicates=0,rejected=0,stop="surface-limit",solved=false,caseEvaluations=0;
  const rank=(a,b)=>a.failures-b.failures||a.cost-b.cost||a.surface-b.surface||a.id-b.id;
  const add=(ctx,k,tree,parents=[])=>{
    if(history.length>=budget){stop="candidate-budget";return false;}
    let c;
    try{c=compileTerm(tree,ctx.types,bits,registry,{maxCost});}
    catch(e){if(!(e instanceof RangeError))throw e;history.push({id:history.length,context:ctx.name,tree,parents,status:"cost-rejected"});rejected++;return true;}
    if(c.surface!==k)throw Error("surface layer invariant");
    const charge=ctx.cases.length*(1+c.cost);
    if(work+charge>maxWork){stop="abstract-work-budget";return false;}
    work+=charge;executed++;caseEvaluations+=ctx.cases.length;
    const values=ctx.cases.map(a=>c.execute(a)),key=tableKey([c.type,values]);
    const entry={id:history.length,context:ctx.name,tree,parents,status:"evaluated",type:c.type,cost:c.cost,surface:k,dependencies:c.deps,failures:null,firstCounterexample:null};
    if(ctx===root&&c.type===task.output){
      let failures=0,firstCounterexample=null;
      for(let i=0;i<values.length;i++)if(tableKey(values[i])!==tableKey(task.table[i])){failures++;firstCounterexample??={input:ctx.cases[i],expected:task.table[i],actual:values[i]};}
      entry.failures=failures;entry.firstCounterexample=firstCounterexample;
      if(best===null||rank(entry,best)<0)best=entry;
      if(failures===0){solved=true;stop="exact-solution";}
    }
    const old=ctx.seen.get(key);
    if(old!==undefined&&old<=c.cost){duplicates++;entry.duplicate=true;}
    else{
      ctx.seen.set(key,c.cost);
      const level=ctx.levels[k];if(!level.has(c.type))level.set(c.type,[]);level.get(c.type).push(entry);
    }
    history.push(entry);return !solved;
  };
  function* partitions(total,n,prefix=[]){
    if(n===0){if(total===0)yield prefix;return;}
    for(let i=0;i<=total;i++)yield* partitions(total-i,n-1,[...prefix,i]);
  }
  function* product(lists,prefix=[]){
    if(!lists.length){yield prefix;return;}
    for(const x of lists[0])yield* product(lists.slice(1),[...prefix,x]);
  }
  function shiftArgs(tree,offset){
    if(tree[0]==="arg")return ["arg",tree[1]+offset];
    if(tree[0]==="const")return tree;
    const start=tree[0]==="call"||tree[0]==="map-call"?2:1;
    return [...tree.slice(0,start),...tree.slice(start).map(t=>shiftArgs(t,offset))];
  }
  function* generate(ctx,k){
    if(k===0){
      for(let i=0;i<ctx.types.length;i++)yield {tree:["arg",i]};
      for(const [type,values] of [["u",[0,1]],["bool",[false,true]],["set",[0]],["text",[""]]])for(const value of values)yield {tree:["const",type,value]};
      for(const [type,value] of constants)yield {tree:["const",type,value]};
      return;
    }
    for(const op of [...baseOps,...moduleOps,...(ctx===root&&controls.includes("map")?mapOps:[])]){
      // A lane context deliberately excludes vector-valued module calls and maps;
      // its scalar lambda grammar is otherwise identical for both baselines.
      if(ctx!==root&&(op.output==="vec"||op.inputs.includes("vec")))continue;
      for(const p of partitions(k-1,op.inputs.length)){
        const lists=op.inputs.map((t,i)=>ctx.levels[p[i]].get(t)??[]);
        for(const args of product(lists)){
          const tree=op.id?[op.name,op.id,...args.map(a=>a.tree)]:[op.name,...args.map(a=>a.tree)];
          yield {tree,parents:args.map(a=>a.id)};
        }
      }
    }
    // Both arms can build an ordinary map over a synthesized scalar lambda.
    if(ctx===root&&lane&&hasVector&&controls.includes("map"))for(let i=0;i<k;i++){
      const vs=ctx.levels[i].get("vec")??[],bs=lane.levels[k-1-i].get("u")??[];
      for(const v of vs)for(const b of bs)yield {tree:["map",v.tree,shiftArgs(b.tree,ctx.types.length)],parents:[v.id,b.id]};
    }
    if(ctx===root&&pair&&controls.includes("repeat"))for(let i=0;i<k;i++){
      const xs=ctx.levels[i].get("u")??[],bs=pair.levels[k-1-i].get("u")??[];
      for(const x of xs)for(const b of bs)for(const count of [2,3])yield {tree:["repeat",count,x.tree,shiftArgs(b.tree,ctx.types.length)],parents:[x.id,b.id]};
    }
    if(ctx===root&&pair&&hasVector&&controls.includes("fold"))for(const p of partitions(k-1,3)){
      const vs=ctx.levels[p[0]].get("vec")??[],xs=ctx.levels[p[1]].get("u")??[],bs=pair.levels[p[2]].get("u")??[];
      for(const v of vs)for(const x of xs)for(const b of bs)yield {tree:["fold",v.tree,x.tree,shiftArgs(b.tree,ctx.types.length)],parents:[v.id,x.id,b.id]};
    }
    if(ctx===root&&lane&&controls.includes("let"))for(let i=0;i<k;i++){
      const xs=ctx.levels[i].get("u")??[],bs=lane.levels[k-1-i].get("u")??[];
      for(const x of xs)for(const b of bs)yield {tree:["let",x.tree,shiftArgs(b.tree,ctx.types.length)],parents:[x.id,b.id]};
    }
  }
  outer:for(let k=0;k<=maxSurface;k++)for(const ctx of contexts)for(const {tree,parents} of generate(ctx,k))if(!add(ctx,k,tree,parents))break outer;
  return {schema:1,domain:"typed-vocabulary-search-v2",task,config:{budget,maxSurface,maxCost,maxWork,ops:selected,controls:controls.slice(),...(constants.length?{constants}:{})},libraryModules:library.modules.length,best,stats:{workUnits:history.length,evaluations:executed,caseEvaluations,expandedWork:work,duplicates,rejected,stop,solved},history};
}

function promoteDiscovery(library,run){
  const registry=compileVocabulary(library),task=normalizeTask(run.task);
  if(task.bits!==library.bits||run.domain!=="typed-vocabulary-search-v2"||!run.best||run.best.failures!==0||!Number.isSafeInteger(run.best.id)||tableKey(run.history?.[run.best.id])!==tableKey(run.best)||run.best.context!=="root")throw Error("verified discovery required");
  const compiled=compileTerm(run.best.tree,task.inputs,task.bits,registry),score=scoreTerm(compiled,task);
  if(score.failures!==0||compiled.cost!==run.best.cost||compiled.surface!==run.best.surface)throw Error("discovery revalidation");
  const key=tableKey([task.inputs,task.output,score.values]);
  const duplicate=[...registry].find(([,m])=>m.key===key);
  if(duplicate)return {library:JSON.parse(JSON.stringify(library)),moduleId:duplicate[0],promoted:false};
  if(library.modules.length>=32)throw RangeError("module capacity");
  const depth=1+Math.max(0,...compiled.deps.map(id=>registry.get(id).depth)),id="m"+library.modules.length;
  const module={id,task,body:JSON.parse(JSON.stringify(run.best.tree)),cost:compiled.cost,surface:compiled.surface,depth,dependencies:compiled.deps,source:{kind:"discovery",task:task.name,candidateId:run.best.id,workUnits:run.stats.workUnits}};
  const next={...library,modules:[...library.modules,module]};compileVocabulary(next);
  return {library:JSON.parse(JSON.stringify(next)),moduleId:id,promoted:true};
}

function transferVocabulary(library,bits){
  compileVocabulary(library);boundedInt(bits,2,4,"destination width");
  let next=emptyVocabulary(bits);const mapping=new Map(),decisions=[];
  function rewrite(t){
    if(t[0]==="arg"||t[0]==="const")return JSON.parse(JSON.stringify(t));
    if(t[0]==="call"||t[0]==="map-call"){
      if(!mapping.has(t[1]))throw Error("dependency not transferred");
      return [t[0],mapping.get(t[1]),...t.slice(2).map(rewrite)];
    }
    if(t[0]==="repeat")return [t[0],t[1],...t.slice(2).map(rewrite)];
    return [t[0],...t.slice(1).map(rewrite)];
  }
  for(const m of library.modules){
    try{
      // Only registered task families have a destination oracle. Custom truth tables never silently widen.
      const source=taskSpec(m.task.name,library.bits);
      if(tableKey(source)!==tableKey(m.task))throw Error("no matching width-transfer oracle");
      const task=taskSpec(m.task.name,bits),body=rewrite(m.body),registry=compileVocabulary(next);
      const c=compileTerm(body,task.inputs,bits,registry),s=scoreTerm(c,task);
      if(s.failures)throw Error("destination counterexample "+tableKey(s.firstCounterexample));
      const key=tableKey([task.inputs,task.output,s.values]),duplicate=[...registry].find(([,v])=>v.key===key);
      let id=duplicate?.[0];
      if(!id){
        id="m"+next.modules.length;
        const depth=1+Math.max(0,...c.deps.map(d=>registry.get(d).depth));
        const module={id,task,body,cost:c.cost,surface:c.surface,depth,dependencies:c.deps,source:{kind:"transfer",bits:library.bits,moduleId:m.id}};
        const proposed={...next,modules:[...next.modules,module]};compileVocabulary(proposed);next=proposed;
      }
      mapping.set(m.id,id);decisions.push({source:m.id,destination:id,accepted:true,cases:s.cases});
    }catch(e){decisions.push({source:m.id,accepted:false,reason:String(e.message)});}
  }
  return {library:next,decisions};
}

export {taskSpec,normalizeTask,normalizeConstants,emptyVocabulary,compileVocabulary,executeVocabulary,analyzeVocabulary,searchVocabulary,promoteDiscovery,transferVocabulary};
