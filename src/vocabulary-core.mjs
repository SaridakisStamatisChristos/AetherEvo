const TYPES=Object.freeze(["u","bool","vec","mat","set","text","graph","seq","heap","tree","dict"]);
const SIGNATURES=Object.freeze({
  "add": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "sub": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "mul": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "div": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "mod": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "pow": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "sqrt": [
    [
      "u"
    ],
    "u"
  ],
  "min": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "max": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "not": [
    [
      "u"
    ],
    "u"
  ],
  "and": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "or": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "xor": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "nand": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "nor": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "xnor": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "shl1": [
    [
      "u"
    ],
    "u"
  ],
  "shr1": [
    [
      "u"
    ],
    "u"
  ],
  "shl": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "shr": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "rol": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "ror": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "popcount": [
    [
      "u"
    ],
    "u"
  ],
  "eq": [
    [
      "u",
      "u"
    ],
    "bool"
  ],
  "lt": [
    [
      "u",
      "u"
    ],
    "bool"
  ],
  "le": [
    [
      "u",
      "u"
    ],
    "bool"
  ],
  "bool-not": [
    [
      "bool"
    ],
    "bool"
  ],
  "bool-and": [
    [
      "bool",
      "bool"
    ],
    "bool"
  ],
  "bool-or": [
    [
      "bool",
      "bool"
    ],
    "bool"
  ],
  "implies": [
    [
      "bool",
      "bool"
    ],
    "bool"
  ],
  "pair": [
    [
      "u",
      "u"
    ],
    "vec"
  ],
  "first": [
    [
      "vec"
    ],
    "u"
  ],
  "second": [
    [
      "vec"
    ],
    "u"
  ],
  "get": [
    [
      "vec",
      "u"
    ],
    "u"
  ],
  "put": [
    [
      "vec",
      "u",
      "u"
    ],
    "vec"
  ],
  "swap": [
    [
      "vec"
    ],
    "vec"
  ],
  "vec-add": [
    [
      "vec",
      "vec"
    ],
    "vec"
  ],
  "vec-sub": [
    [
      "vec",
      "vec"
    ],
    "vec"
  ],
  "vec-min": [
    [
      "vec"
    ],
    "u"
  ],
  "vec-max": [
    [
      "vec"
    ],
    "u"
  ],
  "sum": [
    [
      "vec"
    ],
    "u"
  ],
  "dot": [
    [
      "vec",
      "vec"
    ],
    "u"
  ],
  "mat-vec": [
    [
      "mat",
      "vec"
    ],
    "vec"
  ],
  "mat-transpose": [
    [
      "mat"
    ],
    "mat"
  ],
  "union": [
    [
      "set",
      "set"
    ],
    "set"
  ],
  "intersection": [
    [
      "set",
      "set"
    ],
    "set"
  ],
  "difference": [
    [
      "set",
      "set"
    ],
    "set"
  ],
  "set-xor": [
    [
      "set",
      "set"
    ],
    "set"
  ],
  "set-size": [
    [
      "set"
    ],
    "u"
  ],
  "contains": [
    [
      "set",
      "u"
    ],
    "bool"
  ],
  "set-insert": [
    [
      "set",
      "u"
    ],
    "set"
  ],
  "text-length": [
    [
      "text"
    ],
    "u"
  ],
  "text-cat": [
    [
      "text",
      "text"
    ],
    "text"
  ],
  "text-reverse": [
    [
      "text"
    ],
    "text"
  ],
  "text-prefix": [
    [
      "text",
      "text"
    ],
    "bool"
  ],
  "text-eq": [
    [
      "text",
      "text"
    ],
    "bool"
  ],
  "text-at": [
    [
      "text",
      "u"
    ],
    "u"
  ],
  "graph-neighbors": [
    [
      "graph",
      "set"
    ],
    "set"
  ],
  "graph-edge": [
    [
      "graph",
      "u",
      "u"
    ],
    "bool"
  ],
  "if-u": [
    [
      "bool",
      "u",
      "u"
    ],
    "u"
  ],
  "if-bool": [
    [
      "bool",
      "bool",
      "bool"
    ],
    "bool"
  ],
  "if-vec": [
    [
      "bool",
      "vec",
      "vec"
    ],
    "vec"
  ],
  "if-mat": [
    [
      "bool",
      "mat",
      "mat"
    ],
    "mat"
  ],
  "if-set": [
    [
      "bool",
      "set",
      "set"
    ],
    "set"
  ],
  "if-text": [
    [
      "bool",
      "text",
      "text"
    ],
    "text"
  ],
  "if-graph": [
    [
      "bool",
      "graph",
      "graph"
    ],
    "graph"
  ],
  "seq-empty": [
    [
      "seq"
    ],
    "bool"
  ],
  "seq-size": [
    [
      "seq"
    ],
    "u"
  ],
  "seq-push": [
    [
      "seq",
      "u"
    ],
    "seq"
  ],
  "seq-pop": [
    [
      "seq"
    ],
    "seq"
  ],
  "seq-dequeue": [
    [
      "seq"
    ],
    "seq"
  ],
  "seq-front": [
    [
      "seq"
    ],
    "u"
  ],
  "seq-back": [
    [
      "seq"
    ],
    "u"
  ],
  "seq-get": [
    [
      "seq",
      "u"
    ],
    "u"
  ],
  "seq-put": [
    [
      "seq",
      "u",
      "u"
    ],
    "seq"
  ],
  "seq-reverse": [
    [
      "seq"
    ],
    "seq"
  ],
  "seq-sum": [
    [
      "seq"
    ],
    "u"
  ],
  "seq-min": [
    [
      "seq"
    ],
    "u"
  ],
  "seq-max": [
    [
      "seq"
    ],
    "u"
  ],
  "seq-mean": [
    [
      "seq"
    ],
    "u"
  ],
  "seq-variance": [
    [
      "seq"
    ],
    "u"
  ],
  "seq-count": [
    [
      "seq",
      "u"
    ],
    "u"
  ],
  "seq-scan": [
    [
      "seq"
    ],
    "seq"
  ],
  "heap-push": [
    [
      "heap",
      "u"
    ],
    "heap"
  ],
  "heap-pop": [
    [
      "heap"
    ],
    "heap"
  ],
  "heap-min": [
    [
      "heap"
    ],
    "u"
  ],
  "heap-size": [
    [
      "heap"
    ],
    "u"
  ],
  "heap-empty": [
    [
      "heap"
    ],
    "bool"
  ],
  "tree-root": [
    [
      "tree"
    ],
    "u"
  ],
  "tree-left": [
    [
      "tree"
    ],
    "u"
  ],
  "tree-right": [
    [
      "tree"
    ],
    "u"
  ],
  "tree-size": [
    [
      "tree"
    ],
    "u"
  ],
  "tree-contains": [
    [
      "tree",
      "u"
    ],
    "bool"
  ],
  "tree-set-root": [
    [
      "tree",
      "u"
    ],
    "tree"
  ],
  "tree-set-left": [
    [
      "tree",
      "u"
    ],
    "tree"
  ],
  "tree-set-right": [
    [
      "tree",
      "u"
    ],
    "tree"
  ],
  "tree-inorder": [
    [
      "tree"
    ],
    "seq"
  ],
  "dict-get": [
    [
      "dict",
      "u"
    ],
    "u"
  ],
  "dict-has": [
    [
      "dict",
      "u"
    ],
    "bool"
  ],
  "dict-put": [
    [
      "dict",
      "u",
      "u"
    ],
    "dict"
  ],
  "dict-delete": [
    [
      "dict",
      "u"
    ],
    "dict"
  ],
  "dict-size": [
    [
      "dict"
    ],
    "u"
  ],
  "sat-add": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "sat-sub": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "abs-diff": [
    [
      "u",
      "u"
    ],
    "u"
  ],
  "clamp": [
    [
      "u",
      "u",
      "u"
    ],
    "u"
  ],
  "lerp": [
    [
      "u",
      "u",
      "u"
    ],
    "u"
  ],
  "vec-argmin": [
    [
      "vec"
    ],
    "u"
  ],
  "vec-argmax": [
    [
      "vec"
    ],
    "u"
  ],
  "vec-range": [
    [
      "vec"
    ],
    "u"
  ],
  "vec-mean": [
    [
      "vec"
    ],
    "u"
  ],
  "vec-variance": [
    [
      "vec"
    ],
    "u"
  ],
  "vec-scan": [
    [
      "vec"
    ],
    "vec"
  ],
  "mat-mul": [
    [
      "mat",
      "mat"
    ],
    "mat"
  ],
  "minplus-mat-vec": [
    [
      "mat",
      "vec"
    ],
    "vec"
  ],
  "text-find": [
    [
      "text",
      "text"
    ],
    "u"
  ],
  "text-contains": [
    [
      "text",
      "text"
    ],
    "bool"
  ],
  "text-slice": [
    [
      "text",
      "u",
      "u"
    ],
    "text"
  ],
  "graph-reach": [
    [
      "graph",
      "set"
    ],
    "set"
  ],
  "if-seq": [
    [
      "bool",
      "seq",
      "seq"
    ],
    "seq"
  ],
  "if-heap": [
    [
      "bool",
      "heap",
      "heap"
    ],
    "heap"
  ],
  "if-tree": [
    [
      "bool",
      "tree",
      "tree"
    ],
    "tree"
  ],
  "if-dict": [
    [
      "bool",
      "dict",
      "dict"
    ],
    "dict"
  ]
});
function boundedInt(x,min,max,name){if(!Number.isSafeInteger(x)||x<min||x>max)throw RangeError(name);return x;}

function checkType(t){if(!TYPES.includes(t))throw TypeError("unknown type");return t;}

function checkValue(t,v,bits){
  checkType(t);const mask=(1<<bits)-1;
  if(t==="u"||t==="set")boundedInt(v,0,mask,t);
  else if(t==="graph")boundedInt(v,0,15,t);
  else if(t==="bool"){if(typeof v!=="boolean")throw TypeError(t);}
  else if(t==="text"){if(typeof v!=="string"||!/^[01]{0,2}$/.test(v))throw TypeError(t);}
  else if(t==="seq"||t==="heap"){
    if(!Array.isArray(v)||v.length>3)throw TypeError(t);
    for(const n of v)boundedInt(n,0,mask,t);
    if(t==="heap"&&v.slice(1).some(n=>n<v[0]))throw TypeError("heap invariant");
  }else if(t==="tree"||t==="dict"){
    if(!Array.isArray(v)||v.length!==(t==="tree"?3:2))throw TypeError(t);
    for(const n of v)if(n!==null)boundedInt(n,0,mask,t);
    if(t==="tree"&&v[0]===null&&(v[1]!==null||v[2]!==null))throw TypeError("tree invariant");
  }else{if(!Array.isArray(v)||v.length!==(t==="vec"?2:4))throw TypeError(t);for(const n of v)boundedInt(n,0,mask,t);}
  return v;
}

function typeSize(t,bits){
  checkType(t);const n=1<<bits;
  if(t==="seq")return 1+n+n*n+n**3;
  if(t==="heap")return 1+n+n*(n+1)/2+n*(n+1)*(2*n+1)/6;
  if(t==="tree")return 1+n*(n+1)**2;
  if(t==="dict")return (n+1)**2;
  return t==="u"||t==="set"?n:t==="bool"?2:t==="text"?7:t==="graph"?16:t==="vec"?n*n:n**4;
}

function finiteValues(t,bits){
  boundedInt(bits,2,4,"bits");const n=1<<bits,count=typeSize(t,bits);
  if(count>4096)throw RangeError("finite input cap");
  if(t==="bool")return [false,true];
  if(t==="text")return ["","0","1","00","01","10","11"];
  if(t==="u"||t==="set"||t==="graph")return Array.from({length:count},(_,i)=>i);
  if(t==="seq"||t==="heap"){
    const out=[[]];for(let len=1;len<=3;len++)for(let code=0;code<n**len;code++){
      let i=code;const v=Array.from({length:len},()=>{const x=i%n;i=Math.floor(i/n);return x;});
      if(t==="seq"||v.slice(1).every(x=>x>=v[0]))out.push(v);
    }return out;
  }
  if(t==="tree"||t==="dict"){
    const vals=[null,...Array.from({length:n},(_,i)=>i)],out=[];
    if(t==="tree"){out.push([null,null,null]);for(let a=0;a<n;a++)for(const b of vals)for(const c of vals)out.push([a,b,c]);}
    else for(const a of vals)for(const b of vals)out.push([a,b]);
    return out;
  }
  return Array.from({length:count},(_,i)=>Array.from({length:t==="vec"?2:4},()=>{const v=i%n;i=Math.floor(i/n);return v;}));
}

function inputCases(types,bits){
  boundedInt(bits,2,4,"bits");
  if(!Array.isArray(types)||types.length>3)throw TypeError("input types");
  let size=1;for(const t of types){size*=typeSize(t,bits);if(size>4096)throw RangeError("input case cap");}
  let out=[[]];for(const t of types){const vs=finiteValues(t,bits);out=out.flatMap(a=>vs.map(v=>[...a,v]));}return out;
}

function popcount(x){let n=0;while(x){x&=x-1;n++;}return n;}

function primitive(op,a,bits){
  const [x,y,z]=a,m=(1<<bits)-1;
  switch(op){
    case "add":return (x+y)&m;case "sub":return (x-y)&m;case "mul":return (x*y)&m;case "div":return y===0?0:Math.floor(x/y);case "mod":return y===0?x:x%y;
    case "pow":{let r=1;for(let i=0;i<y;i++)r=(r*x)&m;return r;}
    case "sqrt":return Math.floor(Math.sqrt(x));case "min":return Math.min(x,y);case "max":return Math.max(x,y);
    case "not":return (~x)&m;case "and":return x&y;case "or":return x|y;case "xor":return x^y;case "nand":return (~(x&y))&m;case "nor":return (~(x|y))&m;case "xnor":return (~(x^y))&m;
    case "shl1":return (x<<1)&m;case "shr1":return x>>>1;case "shl":return y>=bits?0:(x<<y)&m;case "shr":return y>=bits?0:x>>>y;
    case "rol":{const k=y%bits;return ((x<<k)|(x>>>(bits-k)))&m;}case "ror":{const k=y%bits;return ((x>>>k)|(x<<(bits-k)))&m;}
    case "popcount":return popcount(x);
    case "eq":return x===y;case "lt":return x<y;case "le":return x<=y;case "bool-not":return !x;case "bool-and":return x&&y;case "bool-or":return x||y;case "implies":return !x||y;
    case "pair":return [x,y];case "first":return x[0];case "second":return x[1];case "get":return x[y%2];case "put":return x.map((v,i)=>i===y%2?z:v);case "swap":return [x[1],x[0]];
    case "vec-add":return x.map((v,i)=>(v+y[i])&m);case "vec-sub":return x.map((v,i)=>(v-y[i])&m);case "vec-min":return Math.min(...x);case "vec-max":return Math.max(...x);case "sum":return (x[0]+x[1])&m;case "dot":return (x[0]*y[0]+x[1]*y[1])&m;
    case "mat-vec":return [(x[0]*y[0]+x[1]*y[1])&m,(x[2]*y[0]+x[3]*y[1])&m];case "mat-transpose":return [x[0],x[2],x[1],x[3]];
    case "union":return x|y;case "intersection":return x&y;case "difference":return x&~y;case "set-xor":return x^y;case "set-size":return popcount(x);case "contains":return y<bits&&Boolean(x&(1<<y));case "set-insert":return y<bits?x|(1<<y):x;
    case "text-length":return x.length;case "text-cat":return (x+y).slice(0,2);case "text-reverse":return x.split("").reverse().join("");case "text-prefix":return x.startsWith(y);case "text-eq":return x===y;case "text-at":return y<x.length?Number(x[y]):0;
    case "graph-neighbors":{let r=0;for(let i=0;i<2;i++)if(y&(1<<i))r|=(x>>>(2*i))&3;return r;}
    case "graph-edge":return y<2&&z<2&&Boolean(x&(1<<(2*y+z)));
    case "seq-empty":case "heap-empty":return x.length===0;
    case "seq-size":case "heap-size":return x.length;
    case "seq-push":return x.length===3?x:[...x,y];
    case "seq-pop":return x.slice(0,-1);
    case "seq-dequeue":return x.slice(1);
    case "seq-front":case "heap-min":return x[0]??0;
    case "seq-back":return x.at(-1)??0;
    case "seq-get":return x[y]??0;
    case "seq-put":return x.map((v,i)=>i===y?z:v);
    case "seq-reverse":return x.slice().reverse();
    case "seq-sum":return x.reduce((s,v)=>s+v,0)&m;
    case "seq-min":return x.length?Math.min(...x):0;
    case "seq-max":return x.length?Math.max(...x):0;
    case "seq-mean":return x.length?Math.floor(x.reduce((s,v)=>s+v,0)/x.length):0;
    case "seq-variance":{const n=x.length,s=x.reduce((a,v)=>a+v,0),q=x.reduce((a,v)=>a+v*v,0);return n?Math.floor((n*q-s*s)/(n*n))&m:0;}
    case "seq-count":return x.filter(v=>v===y).length;
    case "seq-scan":{let s=0;return x.map(v=>s=(s+v)&m);}
    case "heap-push":{if(x.length===3)return x;const v=[...x,y],i=v.length-1;if(i&&v[i]<v[0])[v[i],v[0]]=[v[0],v[i]];return v;}
    case "heap-pop":{if(!x.length)return [];const v=x.slice(),last=v.pop();if(!v.length)return v;v[0]=last;const i=v.length===2||v[1]<=v[2]?1:2;if(i<v.length&&v[i]<v[0])[v[i],v[0]]=[v[0],v[i]];return v;}
    case "tree-root":return x[0]??0;case "tree-left":return x[1]??0;case "tree-right":return x[2]??0;
    case "tree-size":return x.filter(v=>v!==null).length;
    case "tree-contains":return x.includes(y);
    case "tree-set-root":return [y,x[1],x[2]];
    case "tree-set-left":return x[0]===null?x:[x[0],y,x[2]];
    case "tree-set-right":return x[0]===null?x:[x[0],x[1],y];
    case "tree-inorder":return [x[1],x[0],x[2]].filter(v=>v!==null);
    case "dict-get":return y<2?x[y]??0:0;
    case "dict-has":return y<2&&x[y]!==null;
    case "dict-put":return x.map((v,i)=>i===y?z:v);
    case "dict-delete":return x.map((v,i)=>i===y?null:v);
    case "dict-size":return x.filter(v=>v!==null).length;
    case "sat-add":return Math.min(m,x+y);case "sat-sub":return Math.max(0,x-y);case "abs-diff":return Math.abs(x-y);
    case "clamp":return Math.max(Math.min(y,z),Math.min(Math.max(y,z),x));
    case "lerp":return Math.floor((x*(m-z)+y*z)/m);
    case "vec-argmin":return x[0]<=x[1]?0:1;case "vec-argmax":return x[0]>=x[1]?0:1;
    case "vec-range":return Math.abs(x[0]-x[1]);case "vec-mean":return Math.floor((x[0]+x[1])/2);
    case "vec-variance":return Math.floor((x[0]-x[1])**2/4)&m;
    case "vec-scan":return [x[0],(x[0]+x[1])&m];
    case "mat-mul":return [0,1,2,3].map(i=>{const row=(i>>1)*2,col=i&1;return (x[row]*y[col]+x[row+1]*y[col+2])&m;});
    case "minplus-mat-vec":return [0,2].map(i=>Math.min(m,x[i]+y[0],x[i+1]+y[1]));
    case "text-find":{const i=x.indexOf(y);return i<0?m:i;}
    case "text-contains":return x.includes(y);
    case "text-slice":return x.slice(y,y+z);
    case "graph-reach":{let s=y&3;for(let i=0;i<2;i++)s|=primitive("graph-neighbors",[x,s],bits);return s;}
    default:if(op.startsWith("if-"))return x?y:z;throw TypeError("primitive");
  }
}

function compileTerm(tree,inputTypes,bits,registry=new Map(),limits={}){
  boundedInt(bits,2,4,"bits");if(!Array.isArray(inputTypes)||inputTypes.length>3)throw TypeError("input types");inputTypes.forEach(checkType);
  const maxNodes=boundedInt(limits.maxNodes??255,1,1024,"node bound"),maxCost=boundedInt(limits.maxCost??256,0,4096,"cost bound");
  let nodes=0;
  function visit(t,env,depth){
    if(depth>32||++nodes>maxNodes)throw RangeError("term bounds");
    if(!Array.isArray(t)||typeof t[0]!=="string")throw TypeError("term");
    const op=t[0],child=i=>visit(t[i],env,depth+1);
    const pack=(type,cost,surface,fn,deps=[])=>{if(cost>maxCost)throw RangeError("expanded cost");return {type,cost,surface,fn,deps:[...new Set(deps)].sort()};};
    const arity=n=>{if(t.length!==n)throw TypeError("arity");};
    if(op==="arg"){arity(2);const i=boundedInt(t[1],0,env.length-1,"lexical index");return pack(env[i],0,0,a=>a[i]);}
    if(op==="const"){arity(3);const type=checkType(t[1]),v=checkValue(type,t[2],bits);const copy=JSON.parse(JSON.stringify(v));return pack(type,0,0,()=>copy);}
    if(op==="let"){
      arity(3);const v=child(1),body=visit(t[2],[...env,v.type],depth+1);
      return pack(body.type,1+v.cost+body.cost,1+v.surface+body.surface,a=>body.fn([...a,v.fn(a)]),[...v.deps,...body.deps]);
    }
    if(op==="repeat"){
      arity(4);const count=boundedInt(t[1],0,Math.min(8,1<<bits),"repeat count"),init=child(2),body=visit(t[3],[...env,init.type,"u"],depth+1);
      if(init.type!==body.type)throw TypeError("repeat state type");
      return pack(init.type,1+init.cost+count*(1+body.cost),1+init.surface+body.surface,a=>{let v=init.fn(a);for(let i=0;i<count;i++)v=body.fn([...a,v,i]);return v;},[...init.deps,...body.deps]);
    }
    if(op==="map"||op==="fold"){
      arity(op==="map"?3:4);const vec=child(1);if(vec.type!=="vec")throw TypeError("vector required");
      const init=op==="fold"?child(2):null,body=visit(t[op==="map"?2:3],[...env,...(init?[init.type,"u"]:["u"])],depth+1);
      if(body.type!==(init?init.type:"u"))throw TypeError("body type");
      const fn=a=>{const v=vec.fn(a);if(!init)return v.map(x=>body.fn([...a,x]));let acc=init.fn(a);for(const x of v)acc=body.fn([...a,acc,x]);return acc;};
      return pack(init?init.type:"vec",1+vec.cost+(init?.cost??0)+2*(1+body.cost),1+vec.surface+(init?.surface??0)+body.surface,fn,[...vec.deps,...(init?.deps??[]),...body.deps]);
    }
    if(op==="call"||op==="map-call"){
      const id=t[1],m=registry.get(id);if(!m)throw TypeError("unknown module");
      if(op==="map-call"){
        arity(3);if(JSON.stringify(m.inputs)!=='["u"]'||m.output!=="u")throw TypeError("map-call signature");
        const x=child(2);if(x.type!=="vec")throw TypeError("vector required");
        return pack("vec",1+x.cost+2*(2+m.cost),1+x.surface,a=>x.fn(a).map(v=>m.fn([v])),[id,...x.deps]);
      }
      arity(2+m.inputs.length);const args=m.inputs.map((type,i)=>{const x=child(i+2);if(x.type!==type)throw TypeError("module argument");return x;});
      return pack(m.output,1+m.cost+args.reduce((s,x)=>s+x.cost,0),1+args.reduce((s,x)=>s+x.surface,0),a=>m.fn(args.map(x=>x.fn(a))),[id,...args.flatMap(x=>x.deps)]);
    }
    if(!Object.hasOwn(SIGNATURES,op))throw TypeError("unknown opcode");
    const [inputs,out]=SIGNATURES[op];arity(inputs.length+1);const args=inputs.map((type,i)=>{const x=child(i+1);if(x.type!==type)throw TypeError("primitive argument");return x;});
    return pack(out,1+args.reduce((s,x)=>s+x.cost,0),1+args.reduce((s,x)=>s+x.surface,0),a=>primitive(op,args.map(x=>x.fn(a)),bits),args.flatMap(x=>x.deps));
  }
  const term=visit(tree,inputTypes,0);
  return {...term,nodes,execute(args){
    if(!Array.isArray(args)||args.length!==inputTypes.length)throw TypeError("arguments");
    for(let i=0;i<args.length;i++)checkValue(inputTypes[i],args[i],bits);
    return JSON.parse(JSON.stringify(checkValue(term.type,term.fn(args),bits)));
  }};
}

function vocabularyInfo(){return {types:TYPES.slice(),primitives:Object.entries(SIGNATURES).map(([name,[inputs,output]])=>({name,inputs:inputs.slice(),output})),control:["let","repeat","map","fold","call","map-call"]};}

export {boundedInt,checkType,checkValue,typeSize,finiteValues,inputCases,compileTerm,vocabularyInfo};

// Fixed interpreter source for standalone, dependency-free exports. No user-supplied JavaScript.
function standaloneRuntimeSource(){return "const TYPES="+JSON.stringify(TYPES)+";\nconst SIGNATURES="+JSON.stringify(SIGNATURES)+";\n"+[boundedInt,checkType,checkValue,popcount,primitive,compileTerm].map(fn=>fn.toString()).join("\n\n")+"\n";}
export {standaloneRuntimeSource};
