import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileTerm,inputCases,checkValue,vocabularyInfo,typeSize,finiteValues} from "../src/vocabulary-core.mjs";
const info=vocabularyInfo(),TYPES=info.types,SIGNATURES=Object.fromEntries(info.primitives.map(p=>[p.name,[p.inputs,p.output]]));
function coreQualification(){
  let checks=0;const eq=(a,b)=>{checks++;if(JSON.stringify(a)!==JSON.stringify(b))throw Error("core mismatch: "+JSON.stringify([a,b]));};const reject=f=>{let yes=false;try{f();}catch{yes=true;}eq(yes,true);};
  for(let bits=2;bits<=4;bits++){
    const n=1<<bits;
    for(const [op,[types,out]] of Object.entries(SIGNATURES)){
      let cases;try{cases=inputCases(types,bits);}catch(e){if(!(e instanceof RangeError))throw e;continue;}
      const t=compileTerm([op,...types.map((_,i)=>["arg",i])],types,bits);
      eq(t.type,out);eq(t.cost,1);
      for(const a of cases){const v=t.execute(a);eq(checkValue(out,v,bits),v);}
    }
    const add=compileTerm(["add",["arg",0],["arg",1]],["u","u"],bits);
    const mul=compileTerm(["mul",["arg",0],["arg",1]],["u","u"],bits);
    const div=compileTerm(["div",["arg",0],["arg",1]],["u","u"],bits);
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){eq(add.execute([a,b]),(a+b)%n);eq(mul.execute([a,b]),(a*b)%n);eq(div.execute([a,b]),b?Math.floor(a/b):0);}
    const repeat=compileTerm(["repeat",3,["arg",0],["add",["arg",1],["const","u",1]]],["u"],bits);
    const letTerm=compileTerm(["let",["add",["arg",0],["const","u",1]],["mul",["arg",1],["arg",1]]],["u"],bits);
    const map=compileTerm(["map",["arg",0],["add",["arg",1],["const","u",1]]],["vec"],bits);
    const fold=compileTerm(["fold",["arg",0],["const","u",0],["add",["arg",1],["arg",2]]],["vec"],bits);
    eq(repeat.cost,7);eq(letTerm.cost,3);eq(map.cost,5);eq(fold.cost,5);
    for(let a=0;a<n;a++){eq(repeat.execute([a]),(a+3)%n);eq(letTerm.execute([a]),((a+1)**2)%n);for(let b=0;b<n;b++){eq(map.execute([[a,b]]),[(a+1)%n,(b+1)%n]);eq(fold.execute([[a,b]]),(a+b)%n);}}
  }
  reject(()=>compileTerm(["add",["const","bool",true],["const","u",1]],[],3));
  reject(()=>compileTerm(["arg",0],[],3));reject(()=>compileTerm(["repeat",9,["const","u",0],["arg",0]],[],3));
  reject(()=>compileTerm(["repeat",2,["const","u",0],["const","bool",true]],[],3));
  reject(()=>compileTerm(["map",["const","vec",[1,2]],["const","bool",true]],[],3));
  reject(()=>compileTerm(["call","m0"],[],3));reject(()=>inputCases(["mat","mat"],4));
  reject(()=>compileTerm(["repeat",4,["const","u",0],["add",["arg",0],["const","u",1]]],[],3,new Map(),{maxCost:2}));
  reject(()=>compileTerm(["const","vec",Array(2)],[],3));
  return {checks,types:TYPES.length,primitives:Object.keys(SIGNATURES).length};
}
function structureQualification(){
 let checks=0;const eq=(a,b)=>{checks++;if(JSON.stringify(a)!==JSON.stringify(b))throw Error("structure mismatch: "+JSON.stringify([a,b]));};const reject=f=>{let b=false;try{f()}catch{b=true}eq(b,true);};
 for(let bits=2;bits<=4;bits++){
   const n=1<<bits,run=(op,types,args)=>compileTerm([op,...types.map((_,i)=>["arg",i])],types,bits).execute(args);
   for(const t of ["seq","heap","tree","dict"]){if(typeSize(t,bits)>4096)continue;const values=finiteValues(t,bits);eq(values.length,typeSize(t,bits));eq(new Set(values.map(v=>JSON.stringify(v))).size,values.length);for(const v of values)eq(checkValue(t,v,bits),v);}
   for(const h of finiteValues("heap",bits)){
     const sorted=h.slice().sort((a,b)=>a-b),p=run("heap-pop",["heap"],[h]);
     eq(p.slice().sort((a,b)=>a-b),sorted.slice(1));
     for(let v=0;v<n;v++){const next=run("heap-push",["heap","u"],[h,v]);eq(next.slice().sort((a,b)=>a-b),(h.length===3?h:[...h,v]).slice().sort((a,b)=>a-b));}
   }
   for(let a=0;a<n;a++)for(let b=0;b<n;b++){
     eq(run("seq-mean",["seq"],[[a,b]]),Math.floor((a+b)/2));
     eq(run("vec-variance",["vec"],[[a,b]]),Math.floor((a-b)**2/4)%n);
     eq(run("vec-scan",["vec"],[[a,b]]),[a,(a+b)%n]);
     const d=run("dict-put",["dict","u","u"],[[null,a],0,b]);
     eq(d,[b,a]);eq(run("dict-delete",["dict","u"],[d,1]),[b,null]);
     const tree=run("tree-set-right",["tree","u"],[[a,null,null],b]);
     eq(run("tree-inorder",["tree"],[tree]),[a,b]);
   }
   const x=[1,2,3];eq(run("seq-pop",["seq"],[x]),[1,2]);eq(run("seq-dequeue",["seq"],[x]),[2,3]);eq(x,[1,2,3]);
   eq(run("mat-mul",["mat","mat"],[[1,2,3,0],[1,0,0,1]]),[1,2,3,0]);
   for(let g=0;g<16;g++)for(let s=0;s<4;s++){
     const reached=new Set([0,1].filter(i=>s&(1<<i)));
     for(const i of reached)for(let j=0;j<2;j++)if(Math.floor(g/2**(i*2+j))%2)reached.add(j);
     eq(run("graph-reach",["graph","set"],[g,s]),[...reached].reduce((a,i)=>a+2**i,0));
   }
 }
 reject(()=>checkValue("heap",[2,1],3));reject(()=>checkValue("tree",[null,1,null],3));reject(()=>checkValue("dict",[1,2,3],3));reject(()=>checkValue("seq",[1,2,3,4],3));
 return checks;
}
const result={...coreQualification(),structureChecks:structureQualification()};assert.deepEqual(result,JSON.parse(readFileSync(new URL("../evidence/vocabulary-core.json",import.meta.url),"utf8")));console.log(JSON.stringify(result));
