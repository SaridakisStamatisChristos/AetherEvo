import {width,inspectWord,wordEval} from "./wide-word.mjs";
function nativeWordSource(tree,w,language="c",arity=2){
 width(w);inspectWord(tree,arity);
 if(!["c","cpp","rust"].includes(language))throw TypeError("language");
 const rust=language==="rust",mask=((1n<<BigInt(w))-1n).toString(),suffix=rust?"u64":"ULL";
 let n=0;const lines=[],memo=new Map();
 function emit(t){
  const [op,a,b]=t;
  if(op==="arg")return "a"+a;
  if(op==="const")return "("+a+suffix+" & MASK)";
  const key=JSON.stringify(t);if(memo.has(key))return memo.get(key);
  const x=emit(a),y=b?emit(b):null,id="v"+n++;
  const binary={and:"&",or:"|",xor:"^"};
  let e;
  if(Object.hasOwn(binary,op))e=x+" "+binary[op]+" "+y;
  else if(op==="not")e=rust?"!"+x:"~"+x;
  else if(["add","sub","mul"].includes(op))e=rust?x+".wrapping_"+op+"("+y+")":x+" "+({add:"+",sub:"-",mul:"*"})[op]+" "+y;
  else if(op==="shl1"||op==="shr1")e=x+(op==="shl1"?" << 1":" >> 1");
  else if(["shl","shr","div","mod"].includes(op)){
   const shift=op==="shl"||op==="shr",test=shift?y+" >= "+w:y+" == 0",fallback=op==="mod"?x:"0",operator={shl:"<<",shr:">>",div:"/",mod:"%"}[op],v=x+" "+operator+" "+y;
   e=rust?"if "+test+" { "+fallback+" } else { "+v+" }":"("+test+" ? "+fallback+" : "+v+")";
  }else throw TypeError("operator");
  lines.push(rust?"    let "+id+": u64 = ("+e+") & MASK;":"    const uint64_t "+id+" = ("+e+") & MASK;");
  memo.set(key,id);return id;
 }
 const result=emit(tree);
 const args=Array.from({length:arity},(_,i)=>(rust?"a"+i+": u64":"uint64_t a"+i)).join(", ");
 const norm=Array.from({length:arity},(_,i)=>rust?"    let a"+i+" = a"+i+" & MASK;":"    a"+i+" &= MASK;");
 return (rust?"// AetherEvo unsigned word model\npub fn execute("+args+") -> u64 {\n    const MASK: u64 = "+mask+"u64;\n":"/* AetherEvo unsigned word model */\n#include <stdint.h>\nuint64_t execute("+args+") {\n    const uint64_t MASK = "+mask+"ULL;\n")+[...norm,...lines,rust?"    "+result:"    return "+result+";"].join("\n")+"\n}\n";
}

function nativeFixtures(){
 const a=["arg",0],b=["arg",1],trees=[["add",a,b],["sub",a,b],["mul",a,b],["div",a,b],["mod",a,b],["shl",a,b],["shr",a,b],["not",a],["xor",a,b],["add",["xor",a,b],["shl1",["and",a,b]]]];
 const fixtures=[];
 for(const w of [8,16,32,64]){
 const m=(1n<<BigInt(w))-1n,inputs=[[0n,0n],[m,m],[m,1n],[1n,m],[m,BigInt(w)],[m,BigInt(w-1)],[3n,2n],[m>>1n,3n]];
 let s=7n;for(let i=0;i<24;i++){s=(s*6364136223846793005n+1n)&m;const x=s;s=(s*6364136223846793005n+1n)&m;inputs.push([x,s]);}
 for(const tree of trees)fixtures.push({width:w,tree,cases:inputs.map(args=>({args:args.map(String),expected:String(wordEval(tree,w,args))}))});
 }
 return fixtures;
}
export {nativeWordSource,nativeFixtures};
