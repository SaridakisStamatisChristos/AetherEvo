import {existsSync} from "node:fs";
import {join} from "node:path";
import {boundedInt,vocabularyInfo,compileTerm,inputCases} from "./vocabulary-core.mjs";
import {taskSpec,normalizeTask,normalizeConstants,emptyVocabulary,compileVocabulary,analyzeVocabulary,searchVocabulary,promoteDiscovery} from "./vocabulary.mjs";
import {acquireCoordinator,digest,publish,readRecord} from "./campaign-store.mjs";

function normalizeCurriculum(raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).some(k=>!["schema","name","bits","tasks","options","initialLibrary"].includes(k)))throw TypeError("curriculum");
  if(raw.schema!==1||typeof raw.name!=="string"||!/^[a-z][a-z0-9-]{0,47}$/.test(raw.name))throw TypeError("curriculum identity");
  const bits=boundedInt(raw.bits,2,4,"bits");
  if(!Array.isArray(raw.tasks)||raw.tasks.length<1||raw.tasks.length>16)throw RangeError("task count");
  const tasks=Array.from(raw.tasks,t=>normalizeTask(typeof t==="string"?taskSpec(t,bits):t));
  if(tasks.some(t=>t.bits!==bits)||new Set(tasks.map(t=>t.name)).size!==tasks.length)throw TypeError("task width or duplicate");
  const o=raw.options??{};
  if(!o||typeof o!=="object"||Array.isArray(o)||Object.keys(o).some(k=>!["budget","maxSurface","maxCost","maxWork","ops","controls","constants"].includes(k)))throw TypeError("curriculum options");
  const all=vocabularyInfo().primitives.map(p=>p.name),ops=o.ops??all,controls=o.controls??["map"];
  if(!Array.isArray(ops)||new Set(ops).size!==ops.length||ops.some(x=>!all.includes(x)))throw TypeError("operators");
  if(!Array.isArray(controls)||new Set(controls).size!==controls.length||controls.some(x=>!["map","fold","repeat","let"].includes(x)))throw TypeError("controls");
  const constants=normalizeConstants(o.constants??[],bits);
  const options={budget:boundedInt(o.budget??12000,1,16000,"budget"),maxSurface:boundedInt(o.maxSurface??5,0,8,"surface"),maxCost:boundedInt(o.maxCost??64,0,256,"expanded cost"),maxWork:boundedInt(o.maxWork??100000000,1,1000000000,"abstract work"),ops:ops.slice(),controls:controls.slice(),...(constants.length?{constants}:{})};
  const initialLibrary=JSON.parse(JSON.stringify(raw.initialLibrary??emptyVocabulary(bits)));
  if(initialLibrary.bits!==bits)throw TypeError("initial library width");
  compileVocabulary(initialLibrary);
  return {schema:1,engine:"vocabulary-curriculum-v1",name:raw.name,bits,tasks,options,initialLibrary};
}

function stageSummary(task,index,fixed,growing,promotion){
  return {index,task:task.name,fixed:fixed.stats,growing:growing.stats,fixedBest:fixed.best,growingBest:growing.best,promoted:promotion?.promoted??false,moduleId:promotion?.moduleId??null};
}

function curriculumSummary(plan,rows,library){
  return {schema:1,name:plan.name,bits:plan.bits,state:rows.length===plan.tasks.length?"complete":"pending",completed:rows.length,pending:plan.tasks.length-rows.length,rows,library,totals:Object.fromEntries(["fixed","growing"].map(arm=>[arm,{solved:rows.filter(r=>r[arm].solved).length,workUnits:rows.reduce((s,r)=>s+r[arm].workUnits,0),expandedWork:rows.reduce((s,r)=>s+r[arm].expandedWork,0)}]))};
}

function validateStage(run,task,options,library){
  if(!run||run.schema!==1||run.domain!=="typed-vocabulary-search-v2"||JSON.stringify(run.task)!==JSON.stringify(task)||JSON.stringify(run.config)!==JSON.stringify(options)||run.libraryModules!==library.modules.length||!Array.isArray(run.history)||run.history.length!==run.stats?.workUnits||run.history.length>options.budget||!Number.isSafeInteger(run.stats.expandedWork)||run.stats.expandedWork<0||run.stats.expandedWork>options.maxWork||typeof run.stats.solved!=="boolean")throw Error("stage identity");
  if(run.stats.solved!==(run.best?.failures===0))throw Error("stage solved mismatch");
  for(let i=0;i<run.history.length;i++){
    const c=run.history[i];
    if(c?.id!==i||!Array.isArray(c.parents)||c.parents.some(p=>!Number.isSafeInteger(p)||p<0||p>=i))throw Error("stage lineage");
  }
  if(run.best){
    if(!Number.isSafeInteger(run.best.id)||run.best.context!=="root"||JSON.stringify(run.best)!==JSON.stringify(run.history[run.best.id]))throw Error("stage winner");
    const {type,cost,surface}=analyzeVocabulary(run.best.tree,task.inputs,task.bits,library);
    if(type!==task.output||cost!==run.best.cost||surface!==run.best.surface)throw Error("stage winner metadata");
    // score through the compiled interpreter once; use exact finite input order.
    const registry=compileVocabulary(library),term=compileTerm(run.best.tree,task.inputs,task.bits,registry),inputs=inputCases(task.inputs,task.bits);
    const failures=inputs.reduce((s,args,i)=>s+Number(JSON.stringify(term.execute(args))!==JSON.stringify(task.table[i])),0);
    if(failures!==run.best.failures)throw Error("stage winner score");
  }
}

function runVocabularyCurriculum(raw,dir,{maxStages=16}={}){
  const plan=normalizeCurriculum(raw);
  boundedInt(maxStages,0,16,"max stages");
  const unlock=acquireCoordinator(dir);
  try{
    const id=digest(JSON.stringify(plan)),manifest={schema:1,id,plan},path=join(dir,"manifest.json");
    if(!existsSync(path))publish(path,manifest);
    if(JSON.stringify(readRecord(path))!==JSON.stringify(manifest))throw Error("curriculum manifest mismatch");
    let library=plan.initialLibrary,executed=0;
    const rows=[];
    for(let i=0;i<plan.tasks.length;i++){
      const task=plan.tasks[i],file=join(dir,"stage-"+String(i).padStart(2,"0")+".json"),prior=digest(JSON.stringify(library)),cold=emptyVocabulary(plan.bits);
      let stage;
      if(existsSync(file)){
        stage=readRecord(file);
        if(stage?.id!==id||stage.index!==i||stage.prior!==prior)throw Error("curriculum checkpoint identity");
      }else{
        if(executed>=maxStages)break;
        const fixed=searchVocabulary(task,cold,plan.options),growing=searchVocabulary(task,library,plan.options);
        stage={id,index:i,prior,fixed,growing};
        // Only publish after validating both results and the resulting vocabulary.
        executed++;
      }
      validateStage(stage.fixed,task,plan.options,cold);
      validateStage(stage.growing,task,plan.options,library);
      const promotion=stage.growing.stats.solved?promoteDiscovery(library,stage.growing):null;
      if(promotion)library=promotion.library;
      const next=digest(JSON.stringify(library)),summary=stageSummary(task,i,stage.fixed,stage.growing,promotion);
      if(existsSync(file)){
        if(stage.next!==next||JSON.stringify(stage.summary)!==JSON.stringify(summary))throw Error("curriculum checkpoint summary");
      }else publish(file,{...stage,next,summary});
      rows.push(summary);
    }
    return curriculumSummary(plan,rows,library);
  }finally{unlock();}
}

export {normalizeCurriculum,runVocabularyCurriculum};
