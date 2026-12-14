import {inputCases} from "./vocabulary-core.mjs";
import {searchVocabulary,emptyVocabulary,promoteDiscovery} from "./vocabulary.mjs";
function structureSearchStudy(){
  const rows=[];
  const targets=[
    {name:"queue-second",inputs:["seq"],output:"u",ops:["seq-front","seq-dequeue"],oracle:([v])=>v[1]??0},
    {name:"heap-second-minimum",inputs:["heap"],output:"u",ops:["heap-pop","heap-min"],oracle:([h])=>h.slice().sort((a,b)=>a-b)[1]??0},
    {name:"tree-inorder-sum",inputs:["tree"],output:"u",ops:["tree-inorder","seq-sum"],oracle:([t],bits)=>t.reduce((s,v)=>s+(v??0),0)%(1<<bits)},
    {name:"dictionary-default-one",inputs:["dict","u"],output:"u",ops:["dict-get","dict-has","if-u"],oracle:([d,k])=>k<2&&d[k]!==null?d[k]:1},
    {name:"matrix-row-sums",inputs:["mat"],output:"vec",ops:["mat-vec"],constants:[["vec",[1,1]]],oracle:([m],bits)=>[(m[0]+m[1])%(1<<bits),(m[2]+m[3])%(1<<bits)]}
  ];
  for(const bits of [2,3,4])for(const t of targets){
    let cases;try{cases=inputCases(t.inputs,bits);}catch(e){if(!(e instanceof RangeError))throw e;rows.push({bits,task:t.name,status:"input-cap"});continue;}
    const task={name:t.name,bits,inputs:t.inputs,output:t.output,table:cases.map(x=>t.oracle(x,bits))};
    const run=searchVocabulary(task,emptyVocabulary(bits),{budget:4096,maxSurface:4,ops:t.ops,controls:[],constants:t.constants??[]});
    const p=run.stats.solved?promoteDiscovery(emptyVocabulary(bits),run):null;
    rows.push({bits,task:t.name,status:run.stats.solved?"solved":"unsolved",cases:cases.length,workUnits:run.stats.workUnits,best:run.best,qualified:p?.promoted??false});
  }
  return {rows,solved:rows.filter(r=>r.status==="solved").length,excluded:rows.filter(r=>r.status==="input-cap").length};
}
export {structureSearchStudy};
