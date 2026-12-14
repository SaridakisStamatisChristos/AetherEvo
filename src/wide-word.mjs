const WORD_OPS=Object.freeze({"not":1,"and":2,"or":2,"xor":2,"add":2,"sub":2,"mul":2,"shl1":1,"shr1":1,"shl":2,"shr":2,"div":2,"mod":2});
function width(w){if(![8,16,32,64].includes(w))throw RangeError("width");return w;}

function word(x,w){if(typeof x!=="bigint"||x<0n||x>=(1n<<BigInt(w)))throw RangeError("unsigned word");return x;}

function inspectWord(t,arity=2){
 if(!Number.isInteger(arity)||arity<1||arity>3)throw RangeError("arity");
 let nodes=0;
 function go(x,d){if(++nodes>127||d>12||!Array.isArray(x))throw RangeError("word AST");
 const [op,...a]=x;
 if(op==="arg"){if(a.length!==1||!Number.isInteger(a[0])||a[0]<0||a[0]>=arity)throw TypeError("argument");return 0;}
 if(op==="const"){if(a.length!==1||typeof a[0]!=="string"||!/^(0|[1-9]\d{0,19})$/.test(a[0])||BigInt(a[0])>18446744073709551615n)throw TypeError("constant");return 0;}
 const n=Object.hasOwn(WORD_OPS,op)?WORD_OPS[op]:-1;
 if(a.length!==n)throw TypeError("operator");return 1+a.reduce((s,y)=>s+go(y,d+1),0);}
 return {cost:go(t,0),nodes};
}

function wordEval(t,w,args){
 width(w);inspectWord(t,args.length);for(const x of args)word(x,w);
 const bits=BigInt(w),mask=(1n<<bits)-1n;
 function run(t){const [op,a,b]=t;if(op==="arg")return args[a];if(op==="const")return BigInt(a)&mask;
 const x=run(a),y=b?run(b):0n;
 switch(op){case "not":return mask^x;case "and":return x&y;case "or":return x|y;case "xor":return x^y;case "add":return (x+y)&mask;case "sub":return (x-y)&mask;case "mul":return (x*y)&mask;case "shl1":return (x<<1n)&mask;case "shr1":return x>>1n;case "shl":return y>=bits?0n:(x<<y)&mask;case "shr":return y>=bits?0n:x>>y;case "div":return y===0n?0n:x/y;case "mod":return y===0n?x:x%y;default:throw Error("operator");}}
 return run(t);
}

function symbolicCheck(left,right,w,arity=2,{nodeLimit=100000}={}){
 width(w);inspectWord(left,arity);inspectWord(right,arity);
 if(!Number.isInteger(nodeLimit)||nodeLimit<2||nodeLimit>500000)throw RangeError("node limit");
 // ROBDD: terminals 0/1, interleaved bit order; canonical unique table.
 const nodes=[null,null],unique=new Map(),cache=new Map();
 function mk(v,l,h){if(l===h)return l;const k=v+","+l+","+h;if(unique.has(k))return unique.get(k);if(nodes.length>=nodeLimit)throw Error("BDD_LIMIT");const id=nodes.length;nodes.push({v,l,h});unique.set(k,id);return id;}
 function apply(op,a,b){
 if(a>b)[a,b]=[b,a];
 if(op==="and"){if(a===0)return 0;if(a===1)return b;if(a===b)return a;}
 if(op==="or"){if(a===0)return b;if(a===1)return 1;if(a===b)return a;}
 if(op==="xor"){if(a===0)return b;if(a===b)return 0;}
 if(a<2&&b<2)return op==="and"?a&b:op==="or"?a|b:a^b;
 const key=op+","+a+","+b;if(cache.has(key))return cache.get(key);
 const va=a<2?Infinity:nodes[a].v,vb=b<2?Infinity:nodes[b].v,v=Math.min(va,vb);
 const lo=apply(op,va===v?nodes[a].l:a,vb===v?nodes[b].l:b),hi=apply(op,va===v?nodes[a].h:a,vb===v?nodes[b].h:b);
 const r=mk(v,lo,hi);if(cache.size>=nodeLimit*8)throw Error("BDD_LIMIT");cache.set(key,r);return r;}
 const xor=(a,b)=>apply("xor",a,b),and=(a,b)=>apply("and",a,b),or=(a,b)=>apply("or",a,b);
 function add(x,y,carry=0){return x.map((a,i)=>{const b=y[i],p=xor(a,b),r=xor(p,carry);carry=or(and(a,b),and(p,carry));return r;});}
 function compile(t){const [op,a,b]=t;
 if(op==="arg")return Array.from({length:w},(_,i)=>mk(i*arity+a,0,1));
 if(op==="const")return Array.from({length:w},(_,i)=>Number((BigInt(a)>>BigInt(i))&1n));
 if(!["not","and","or","xor","add","sub","shl1","shr1"].includes(op))throw Error("UNSUPPORTED");
 const x=compile(a),y=b?compile(b):null;
 if(op==="not")return x.map(v=>xor(v,1));if(op==="shl1")return [0,...x.slice(0,-1)];if(op==="shr1")return [...x.slice(1),0];
 if(op==="add")return add(x,y);if(op==="sub")return add(x,y.map(v=>xor(v,1)),1);
 return x.map((v,i)=>apply(op,v,y[i]));}
 try{
 const a=compile(left),b=compile(right);let diff=0;for(let i=0;i<w;i++)diff=or(diff,xor(a[i],b[i]));
 if(diff===0)return {status:"proved",width:w,arity,nodes:nodes.length,method:"robdd-bitblast-v1"};
 const input=Array(arity).fill(0n);while(diff>1){const n=nodes[diff];if(n.l!==0)diff=n.l;else{input[n.v%arity]|=1n<<BigInt(Math.floor(n.v/arity));diff=n.h;}}
 const actual=wordEval(left,w,input),expected=wordEval(right,w,input);if(actual===expected)throw Error("counterexample invariant");
 return {status:"refuted",width:w,arity,nodes:nodes.length,input:input.map(String),actual:String(actual),expected:String(expected)};
 }catch(e){if(["BDD_LIMIT","UNSUPPORTED"].includes(e.message))return {status:"unknown",width:w,arity,reason:e.message,nodes:nodes.length};throw e;}
}
export {width,word,inspectWord,wordEval,symbolicCheck,WORD_OPS};
