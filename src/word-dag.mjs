import {width,word,inspectWord,wordEval,symbolicCheck,WORD_OPS} from "./wide-word.mjs";
import {inventionStudy} from "./invention.mjs";
function buildWordDag(tree,arity=2){
 const {cost}=inspectWord(tree,arity),nodes=[],seen=new Map();
 function visit(t){
  const key=JSON.stringify(t);if(seen.has(key))return seen.get(key);
  const [op,...a]=t,entry=op==="arg"||op==="const"?{op,value:a[0]}:{op,inputs:a.map(visit)};
  const id=nodes.length;nodes.push(entry);seen.set(key,id);return id;
 }
 const root=visit(tree),sharedCost=nodes.filter(n=>n.inputs).length;
 return {schema:1,arity,nodes,root,treeCost:cost,sharedCost};
}

function expandWordDag(dag){
 if(!dag||dag.schema!==1||!Number.isInteger(dag.arity)||dag.arity<1||dag.arity>3||!Array.isArray(dag.nodes)||dag.nodes.length<1||dag.nodes.length>127||dag.root!==dag.nodes.length-1)throw TypeError("DAG shape");
 const trees=[],costs=[],depths=[],sizes=[],reached=new Set();
 for(const [id,n] of dag.nodes.entries()){
  if(!n||typeof n.op!=="string")throw TypeError("DAG node");
  let tree,cost=0,depth=0,size=1;
  if(n.op==="arg"||n.op==="const")tree=[n.op,n.value];
  else{
   if(!Object.hasOwn(WORD_OPS,n.op)||!Array.isArray(n.inputs)||n.inputs.length!==WORD_OPS[n.op]||Array.from(n.inputs).some(i=>!Number.isInteger(i)||i<0||i>=id))throw TypeError("DAG dependency");
   cost=1+n.inputs.reduce((s,i)=>s+costs[i],0);depth=1+Math.max(...n.inputs.map(i=>depths[i]));size=1+n.inputs.reduce((s,i)=>s+sizes[i],0);
   if(cost>127||size>127||depth>12)throw RangeError("DAG expanded bound");
   tree=[n.op,...n.inputs.map(i=>trees[i])];
  }
  inspectWord(tree,dag.arity);trees.push(tree);costs.push(cost);depths.push(depth);sizes.push(size);
 }
 function mark(i){if(reached.has(i))return;reached.add(i);for(const j of dag.nodes[i].inputs??[])mark(j);}
 mark(dag.root);
 if(reached.size!==dag.nodes.length||costs[dag.root]!==dag.treeCost||dag.nodes.filter(n=>n.inputs).length!==dag.sharedCost)throw Error("DAG accounting");
 return trees[dag.root];
}

function executeWordDag(dag,w,args){
 width(w);expandWordDag(dag);
 if(!Array.isArray(args)||args.length!==dag.arity)throw TypeError("arguments");
 args.forEach(a=>word(a,w));
 const values=[];
 for(const n of dag.nodes){
  if(n.op==="arg")values.push(args[n.value]);
  else if(n.op==="const")values.push(wordEval(["const",n.value],w,[0n]));
  else values.push(wordEval([n.op,...n.inputs.map((_,i)=>["arg",i])],w,n.inputs.map(i=>values[i])));
 }
 return values[dag.root];
}

function qualifyWordDag(tree,w,arity=2){
 const dag=buildWordDag(tree,arity),expanded=expandWordDag(dag);
 if(JSON.stringify(tree)!==JSON.stringify(expanded))throw Error("DAG reconstruction");
 return {dag,proof:symbolicCheck(tree,expanded,w,arity)};
}

function multiWidthStudy(){
 const study=inventionStudy(),rows=[];
 for(const r of study.rows){
  if(!r.best){rows.push({id:r.id,status:"unsolved",proofs:[]});continue;}
  const proofs=[8,16,32,64].map(w=>symbolicCheck(r.best.tree,r.target,w));
  rows.push({id:r.id,status:proofs.every(p=>p.status==="proved")?"all-widths":"width-limited",proofs});
 }
 const a=["arg",0],b=["arg",1],fragment=["add",["xor",a,b],["shl1",["and",a,b]]],tree=["add",["add",fragment,fragment],fragment];
 const qualified=qualifyWordDag(tree,64);let checks=0;
 for(const w of [8,16,32,64]){
  const m=(1n<<BigInt(w))-1n;
  for(let i=0;i<64;i++){const args=[BigInt(i)&m,(m-BigInt(i))&m];if(executeWordDag(qualified.dag,w,args)!==wordEval(tree,w,args))throw Error("DAG execution");checks++;}
 }
 return {rows,allWidths:rows.filter(r=>r.status==="all-widths").length,proofs:rows.flatMap(r=>r.proofs).filter(p=>p.status==="proved").length,dag:qualified,checks};
}
export {buildWordDag,expandWordDag,executeWordDag,qualifyWordDag,multiWidthStudy};
