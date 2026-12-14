import {assertInt} from "./evolution.mjs";

function graphTreeCost(tree,depth=0){
  if(depth>6||!Array.isArray(tree))throw new TypeError("graph tree");
  const op=tree[0];
  const arity=["current","empty","all"].includes(op)?0:op==="neighbors"?1:["union","intersection","difference","xor"].includes(op)?2:-1;
  if(arity<0||tree.length!==arity+1)throw new TypeError("graph opcode or arity");
  return arity===0?0:1+tree.slice(1).reduce((n,t)=>n+graphTreeCost(t,depth+1),0);
}

function graphValidate(n,rows,set){
  assertInt(n,1,16,"vertices");const mask=(1<<n)-1;
  if(!Array.isArray(rows)||rows.length!==n)throw new TypeError("adjacency");
  for(let i=0;i<n;i++){assertInt(rows[i],0,mask,"adjacency row");if(rows[i]&(1<<i))throw new RangeError("self loops excluded");}
  assertInt(set,0,mask,"vertex set");return mask;
}

function graphInterpret(tree,rows,set,mask){
  const [op,l,r]=tree;
  if(op==="current")return set;if(op==="empty")return 0;if(op==="all")return mask;
  const x=graphInterpret(l,rows,set,mask);
  if(op==="neighbors"){let out=0;for(let i=0;i<rows.length;i++)if(x&(1<<i))out|=rows[i];return out;}
  const y=graphInterpret(r,rows,set,mask);
  switch(op){case "union":return x|y;case "intersection":return x&y;case "difference":return x&~y;case "xor":return x^y;default:throw new TypeError("graph op");}
}

function graphExecute(tree,n,rows,set){
  if(graphTreeCost(tree)>6)throw new RangeError("operator cap");
  const mask=graphValidate(n,rows,set);return graphInterpret(tree,rows,set,mask);
}

function* graphCases(n){
  assertInt(n,1,4,"exhaustive vertex bound");
  const edges=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(i!==j)edges.push([i,j]);
  for(let code=0;code<2**edges.length;code++){
    const rows=Array(n).fill(0);
    for(let k=0;k<edges.length;k++)if(code&(1<<k)){const [i,j]=edges[k];rows[i]|=1<<j;}
    for(let set=0;set<1<<n;set++)yield {rows,set,code};
  }
}

function graphOracle(n,rows,set,closure=false){
  graphValidate(n,rows,set);
  const visited=Array.from({length:n},(_,i)=>Boolean(set&(1<<i)));
  const queue=[];for(let i=0;i<n;i++)if(visited[i])queue.push(i);
  const initial=queue.length;
  for(let p=0;p<(closure?queue.length:initial);p++){
    const i=queue[p];for(let j=0;j<n;j++)if((rows[i]&(1<<j))&&!visited[j]){visited[j]=true;queue.push(j);}
  }
  return visited.reduce((out,v,i)=>v?out+2**i:out,0);
}

function graphClosure(tree,n,rows,source){
  if(graphTreeCost(tree)>6)throw new RangeError("operator cap");
  const mask=graphValidate(n,rows,source);let set=source;
  for(let step=0;step<=n;step++){
    const next=graphInterpret(tree,rows,set,mask);
    if((next&set)!==set)throw new Error("non-extensive transition");
    if(next===set)return {set,steps:step+1};
    set=next;
  }
  throw new Error("fixed point bound");
}

function graphVerify(tree,n){
  assertInt(n,1,4,"exhaustive vertex bound");
  if(graphTreeCost(tree)>6)throw new RangeError("operator cap");
  let cases=0,transitionFailures=0,closureFailures=0,firstCounterexample=null;
  const mask=(1<<n)-1;
  for(const {rows,set,code} of graphCases(n)){
    cases++;const expected=graphOracle(n,rows,set),actual=graphInterpret(tree,rows,set,mask);
    if(actual!==expected){transitionFailures++;if(!firstCounterexample)firstCounterexample={code,rows,set,expected,actual};}
    try{if(graphClosure(tree,n,rows,set).set!==graphOracle(n,rows,set,true))closureFailures++;}catch{closureFailures++;}
  }
  return {n,cases,transitionFailures,closureFailures,firstCounterexample};
}

function synthesizeGraph({n=3,budget=512,maxOps=3}={}){
  assertInt(n,1,3,"training vertices");assertInt(budget,3,10000,"budget");assertInt(maxOps,1,6,"maxOps");
  const cases=[...graphCases(n)],mask=(1<<n)-1,goal=cases.map(({rows,set})=>graphOracle(n,rows,set));
  const history=[],archive=new Map(),levels=Array.from({length:maxOps+1},()=>[]);
  let best=null,firstSolvedAt=null,exhausted=false;
  const emit=(op,parents,ops)=>{
    const tree=[op,...parents.map(x=>x.tree)];
    const values=cases.map(({rows,set})=>graphInterpret(tree,rows,set,mask)),sig=String.fromCharCode(...values);
    let failures=0;for(let i=0;i<values.length;i++)if(values[i]!==goal[i])failures++;
    const c={id:history.length,tree,ops,failures,parents:parents.map(x=>x.id)};
    history.push(c);
    if(!best||failures<best.failures||(failures===best.failures&&ops<best.ops))best=c;
    if(failures===0&&firstSolvedAt===null)firstSolvedAt=history.length;
    if(!archive.has(sig)){archive.set(sig,c);levels[ops].push(c);}
  };
  function* generate(){
    for(const op of ["current","empty","all"])yield [op,[],0];
    for(let k=1;k<=maxOps;k++){
      for(const x of levels[k-1])yield ["neighbors",[x],k];
      for(let i=0;i<k;i++)for(const x of levels[i])for(const y of levels[k-1-i])for(const op of ["union","intersection","difference","xor"]){
        if(op!=="difference"&&x.id>y.id)continue;yield [op,[x,y],k];
      }
    }
  }
  const iterator=generate();
  while(history.length<budget){const next=iterator.next();if(next.done){exhausted=true;break;}emit(...next.value);}
  return {schema:1,domain:"graph-transition-v1",config:{n,budget,maxOps},best,stats:{evaluations:history.length,cases:cases.length,uniqueSemantics:archive.size,firstSolvedAt,completedEnumeration:exhausted},history};
}

export {graphTreeCost,graphExecute,graphCases,graphOracle,graphClosure,graphVerify,synthesizeGraph};
