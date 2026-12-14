import {boundedInt} from "./vocabulary-core.mjs";
import {taskSpec,emptyVocabulary,searchVocabulary,promoteDiscovery,transferVocabulary} from "./vocabulary.mjs";
function runVocabularyStudy({bitsList=[2,3,4],budget=12000,maxWork=100000000,retainHistory=false}={}){
  if(!Array.isArray(bitsList)||bitsList.length<1||bitsList.length>3||new Set(bitsList).size!==bitsList.length)throw TypeError("width list");
  bitsList.forEach(bits=>boundedInt(bits,2,4,"bits"));boundedInt(budget,1,50000,"budget");
  const ops=["add","sub","xor","shr1","shl1","and","or","not","pair","first","second","sum","get"];
  const chain=["gray","gray-next","gray-vector","gray-vector-sum"];
  const rows=[],libraries=[],history=[];
  for(const bits of bitsList){
    let library=emptyVocabulary(bits);
    for(const name of chain){
      const task=taskSpec(name,bits),fixed=searchVocabulary(task,emptyVocabulary(bits),{budget,maxSurface:5,maxWork,ops}),growing=searchVocabulary(task,library,{budget,maxSurface:5,maxWork,ops});
      const pack=r=>({stats:r.stats,best:r.best});
      const decision=growing.stats.solved?promoteDiscovery(library,growing):null;
      if(decision)library=decision.library;
      rows.push({bits,task:name,fixed:pack(fixed),growing:pack(growing),promoted:decision?.promoted??false,moduleId:decision?.moduleId??null});
      if(retainHistory)history.push({bits,task:name,fixed,growing});
    }
    libraries.push(library);
  }
  const transfer=[];
  for(const lib of libraries)for(const bits of bitsList)if(bits!==lib.bits){
    const t=transferVocabulary(lib,bits);
    transfer.push({from:lib.bits,to:bits,decisions:t.decisions,modules:t.library.modules.length});
  }
  const controls=[];
  for(const bits of bitsList){
    for(const [name,opts] of [["repeat-inc3",{ops:["add"],controls:["repeat"]}],["fold-sum",{ops:["add"],controls:["fold"]}],["text-palindrome",{ops:["text-reverse","text-eq"],controls:[]}],["set-overlap",{ops:["intersection","set-size","eq","bool-not"],controls:[]}],["carry",{ops:["add","lt"],controls:[]}],["graph-edge-present",{ops:["graph-edge"],controls:[]}] ]){
      const r=searchVocabulary(taskSpec(name,bits),emptyVocabulary(bits),{budget:Math.min(budget,4096),maxWork,maxSurface:4,...opts});
      controls.push({bits,task:name,best:r.best,stats:r.stats});if(retainHistory)history.push({bits,task:name,run:r});
    }
  }
  const totals=Object.fromEntries(["fixed","growing"].map(arm=>[arm,{solved:rows.filter(r=>r[arm].stats.solved).length,workUnits:rows.reduce((s,r)=>s+r[arm].stats.workUnits,0),caseEvaluations:rows.reduce((s,r)=>s+r[arm].stats.caseEvaluations,0),expandedWork:rows.reduce((s,r)=>s+r[arm].stats.expandedWork,0)}]));
  return {schema:1,config:{bitsList,budget,maxWork},rows,libraries,transfer,controls,totals,...(retainHistory?{history}:{})};
}
export {runVocabularyStudy};
