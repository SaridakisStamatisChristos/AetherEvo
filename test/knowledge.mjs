import {assertInt} from "../src/evolution.mjs";
import {composeSearch,makeSpace,evaluateSyntax} from "../src/compositional.mjs";
import {inspect,executeTree} from "../src/expression.mjs";
import {libraryFromRun,validateLibrary,transferSearch,validateAcrossWidths} from "../src/knowledge.mjs";
import {graphTreeCost,graphExecute,graphVerify,graphClosure,synthesizeGraph} from "../src/graph.mjs";
import {encodeLibrary,decodeLibrary,saveLibrary,loadLibrary} from "../src/library-io.mjs";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import assert from "node:assert/strict";
function qualification(){
  let checks=0;const ok=(v,m)=>{checks++;if(!v)throw Error(m);};
  const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m);
  const reject=(f,m)=>{let hit=false;try{f();}catch{hit=true;}ok(hit,m);};
  const source=composeSearch({task:"xor",bits:3,budget:1228,maxOps:4,strategy:"enumeration",seed:0});
  const lib=libraryFromRun(source),wire=JSON.stringify(lib),loaded=JSON.parse(wire);
  eq(loaded,lib,"round trip");
  reject(()=>validateLibrary({...lib,schema:2}),"schema");
  reject(()=>validateLibrary({...lib,fragments:[...lib.fragments,{...lib.fragments[0],sourceId:lib.source.workUnits}]}),"bad id");
  const bad=JSON.parse(wire);bad.fragments[0].tree=["bad"];reject(()=>validateLibrary(bad),"invalid AST");
  const badCost=JSON.parse(wire);badCost.fragments[0].ops=1;reject(()=>validateLibrary(badCost),"invalid cost");
  const missing=JSON.parse(wire);missing.fragments.shift();reject(()=>validateLibrary(missing),"missing terminal");
  const results=[];
  for(const bits of [4,5])for(const task of ["affine","average"]){
    const warm=transferSearch(loaded,{task,bits,budget:2048,maxOps:4}),cold=composeSearch({task,bits,budget:2048,maxOps:4,strategy:"hybrid",seed:0});
    eq(warm.stats.imports+warm.stats.probes,warm.stats.workUnits,"budget accounting");
    ok(warm.stats.workUnits<=2048,"budget cap");
    const candidates=warm.history.filter(c=>c.tree);
    for(const c of candidates){
      ok(c.parents.every(p=>p<c.id&&p>=0&&warm.history[p].tree),"parent lineage");
      eq(inspect(c.tree).ops,c.ops,"tree cost");
      if(c.firstCounterexample){const w=c.firstCounterexample;eq(executeTree(bits,c.tree,w.a,w.b),w.actual,"counterexample");ok(w.actual!==w.expected,"witness");}
    }
    const verification=validateAcrossWidths(warm.best.tree,task);
    eq(verification.find(x=>x.bits===bits).failures,warm.best.failures,"independent evaluator");
    results.push({task,bits,warm:{best:warm.best,stats:warm.stats,verification},cold:{best:cold.best,stats:cold.stats}});
  }
  eq(transferSearch(lib,{budget:128}),transferSearch(loaded,{budget:128}),"determinism");
  // A 2-bit equivalence need not lift: (a<<1)<<1 is zero at 2 bits but not at 3.
  const t=["shl1",["shl1",["a"]]];
  eq(evaluateSyntax(makeSpace(2),t),makeSpace(2).terminals.zero,"narrow equality");
  ok(evaluateSyntax(makeSpace(3),t)!==makeSpace(3).terminals.zero,"wider inequality");
  const graph=synthesizeGraph();
  ok(graph.best.failures===0,"graph discovery");eq(graph.best.ops,2,"graph cost");
  for(const c of graph.history){eq(graphTreeCost(c.tree),c.ops,"graph cost");ok(c.parents.every(p=>p>=0&&p<c.id),"graph lineage");}
  const graphVerification=[1,2,3,4].map(n=>graphVerify(graph.best.tree,n));
  for(const x of graphVerification){eq(x.transitionFailures,0,"graph transition");eq(x.closureFailures,0,"graph closure");}
  const negative=graphVerify(["current"],3);ok(negative.transitionFailures>0&&negative.closureFailures>0,"negative graph baseline");
  reject(()=>graphExecute(["bad"],2,[2,0],1),"graph invalid op");
  reject(()=>graphClosure(["empty"],2,[2,0],1),"nonextensive");
  reject(()=>graphExecute(["current"],2,[1,0],1),"self loop");
  eq(graphClosure(graph.best.tree,16,Array.from({length:16},(_,i)=>i<15?1<<(i+1):0),1).set,65535,"long path");
  return {checks,source:{config:source.config,stats:source.stats,fragments:lib.fragments.length},results,graph:{best:graph.best,stats:graph.stats,verification:graphVerification,negative}};
}

const result=qualification();
const expected=JSON.parse(readFileSync(new URL("../evidence/knowledge.json",import.meta.url),"utf8"));
assert.deepEqual(result,expected.result);
const lib=libraryFromRun(composeSearch({task:"xor",bits:3,budget:128,strategy:"enumeration"}));
assert.deepEqual(decodeLibrary(encodeLibrary(lib)),lib);
const corrupted=JSON.parse(encodeLibrary(lib));corrupted.payload+=" ";
assert.throws(()=>decodeLibrary(JSON.stringify(corrupted)),/checksum/);
const dir=mkdtempSync(join(tmpdir(),"aetherevo-"));
try{
  const path=join(dir,"library.json");saveLibrary(path,lib);
  assert.deepEqual(loadLibrary(path),lib);
  assert.throws(()=>saveLibrary(path,lib),{code:"EEXIST"});
}finally{rmSync(dir,{recursive:true,force:true});}
console.log(JSON.stringify({checks:result.checks+5,graphCases:result.graph.verification.reduce((n,x)=>n+x.cases,0)}));
