import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import * as sdk from "aetherevo";
import {compileVocabulary} from "../src/vocabulary.mjs";
const result=sdk.runVocabularyStudy();
assert.deepEqual(result,JSON.parse(readFileSync(new URL("../evidence/vocabulary-study.json",import.meta.url),"utf8")));
let checks=1;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++;},reject=f=>{assert.throws(f);checks++;};
for(const l of result.libraries){
  compileVocabulary(l);
  for(const m of l.modules){
    const p=sdk.analyzeVocabulary(m.body,m.task.inputs,l.bits,{...l,modules:l.modules.slice(0,Number(m.id.slice(1)))});
    eq(p.cost,m.cost);eq(p.dependencies,m.dependencies);
    const call=["call",m.id,...m.task.inputs.map((_,i)=>["arg",i])];
    eq(sdk.analyzeVocabulary(call,m.task.inputs,l.bits,l).cost,m.cost+1);
  }
}
const lib=result.libraries.find(l=>l.bits===3);
eq(lib.modules.length,4);eq(lib.modules.map(m=>m.depth),[1,2,3,4]);
for(let a=0;a<8;a++)for(let b=0;b<8;b++){
 const next=x=>{x=(x+1)%8;return x^(x>>>1);};
 eq(sdk.executeVocabulary(["call","m3",["arg",0]],["vec"],3,[[a,b]],lib),(next(a)+next(b))%8);
}
const bad=structuredClone(lib);bad.modules[0].cost++;reject(()=>compileVocabulary(bad));
const cyclic=structuredClone(lib);cyclic.modules[0].body=["call","m0",["arg",0]];reject(()=>compileVocabulary(cyclic));
const wrong=structuredClone(lib);wrong.modules[0].task.table[0]=1;reject(()=>compileVocabulary(wrong));
const forged=structuredClone(lib);forged.modules[1].dependencies=[];reject(()=>compileVocabulary(forged));
const forward=structuredClone(lib);forward.modules[0].body=["call","m1",["arg",0]];reject(()=>compileVocabulary(forward));
reject(()=>sdk.executeVocabulary(["call","m0",["arg",0]],["vec"],3,[[0,1]],lib));
reject(()=>sdk.executeVocabulary(["call","m0",["arg",0]],["u"],4,[0],lib));
const task=sdk.taskSpec("gray",3),run=sdk.searchVocabulary(task,sdk.emptyVocabulary(3),{budget:1});
reject(()=>sdk.promoteDiscovery(sdk.emptyVocabulary(3),run));
const solved=sdk.searchVocabulary(task,sdk.emptyVocabulary(3),{budget:3000,ops:["xor","shr1"]});
eq(solved.stats.solved,true);
const promoted=sdk.promoteDiscovery(sdk.emptyVocabulary(3),solved);
eq(sdk.promoteDiscovery(promoted.library,solved).promoted,false);
const falseWinner=structuredClone(solved);falseWinner.best.id=-1;reject(()=>sdk.promoteDiscovery(sdk.emptyVocabulary(3),falseWinner));
const capped=sdk.searchVocabulary(task,sdk.emptyVocabulary(3),{budget:100,maxWork:8});
eq(capped.stats.expandedWork<=8,true);eq(capped.stats.workUnits<=100,true);
for(const c of result.controls.filter(c=>c.task==="repeat-inc3"||c.task==="fold-sum"))eq(c.stats.solved,true);
const dir=mkdtempSync(join(tmpdir(),"aetherevo-vocab-"));
try{
 const path=join(dir,"vocabulary.json");sdk.saveVocabulary(path,lib);eq(sdk.loadVocabulary(path),lib);
 reject(()=>sdk.saveVocabulary(path,lib));
 const outer=JSON.parse(readFileSync(path,"utf8"));outer.payload+=" ";writeFileSync(path,JSON.stringify(outer));reject(()=>sdk.loadVocabulary(path));
}finally{rmSync(dir,{recursive:true,force:true});}
console.log(JSON.stringify({checks,totals:result.totals,controls:result.controls.filter(c=>c.stats.solved).length,transfer:result.transfer.flatMap(t=>t.decisions).filter(d=>d.accepted).length}));
