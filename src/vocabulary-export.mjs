import {standaloneRuntimeSource} from "./vocabulary-core.mjs";
import {compileVocabulary} from "./vocabulary.mjs";
function vocabularyModuleSource(library,id){
  compileVocabulary(library);
  const target=library.modules.find(m=>m.id===id);
  if(!target)throw RangeError("unknown module");
  const needed=new Set();
  function visit(m){if(needed.has(m.id))return;needed.add(m.id);for(const d of m.dependencies)visit(library.modules.find(x=>x.id===d));}
  visit(target);
  const definitions=library.modules.filter(m=>needed.has(m.id)).map(m=>({id:m.id,inputs:m.task.inputs,output:m.task.output,body:m.body,cost:m.cost}));
  const contract={schema:1,grammar:library.grammar,id:target.id,task:target.task.name,bits:library.bits,inputs:target.task.inputs,output:target.task.output,cost:target.cost,verifiedCases:target.task.table.length,dependencies:definitions.filter(m=>m.id!==id).map(m=>m.id)};
  return "// AetherEvo verified finite module; no runtime dependencies.\n"+standaloneRuntimeSource()+"const definitions="+JSON.stringify(definitions)+";\nconst metadata="+JSON.stringify(contract)+";\n"+String.raw`
const registry=new Map();
for(const d of definitions){
  const c=compileTerm(d.body,d.inputs,metadata.bits,registry);
  if(c.type!==d.output||c.cost!==d.cost)throw Error("embedded contract mismatch");
  registry.set(d.id,{inputs:d.inputs,output:d.output,cost:c.cost,fn:c.fn,term:c});
}
export const contract=Object.freeze({...metadata,inputs:Object.freeze(metadata.inputs.slice()),dependencies:Object.freeze(metadata.dependencies.slice())});
export function execute(...args){return registry.get(metadata.id).term.execute(args);}
`;
}
function vocabularyReport(summary){
 const lines=["# Recursive vocabulary: "+summary.name,"","Width: "+summary.bits+" bits","Completed: "+summary.completed+"/"+(summary.completed+summary.pending),"","| Task | Fixed solved | Growing solved | Fixed candidates | Growing candidates | Module |","|---|---|---|---:|---:|---|"];
 for(const r of summary.rows)lines.push("| "+[r.task,r.fixed.solved?"yes":"no",r.growing.solved?"yes":"no",r.fixed.workUnits,r.growing.workUnits,r.moduleId??"—"].join(" | ")+" |");
 lines.push("","## Qualified modules","");
 for(const m of summary.library.modules)lines.push("### "+m.id+" — "+m.task.name,"","Type: "+m.task.inputs.join(", ")+" → "+m.task.output+"; expanded cost: "+m.cost+"; depth: "+m.depth+"; verified cases: "+m.task.table.length,"","Dependencies: "+(m.dependencies.join(", ")||"none"),"","```json",JSON.stringify(m.body,null,2),"```","");
 lines.push("Scope: exact finite truth-table qualification, not universal correctness or elapsed-time superiority. Failed searches remain in immutable stage records.","");
 return lines.join("\n");
}
export {vocabularyModuleSource,vocabularyReport};
