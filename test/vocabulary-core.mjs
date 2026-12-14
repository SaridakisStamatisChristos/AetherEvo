import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileTerm,inputCases,checkValue,vocabularyInfo} from "../src/vocabulary-core.mjs";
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
const result=coreQualification();assert.deepEqual(result,JSON.parse(readFileSync(new URL("../evidence/vocabulary-core.json",import.meta.url),"utf8")));console.log(JSON.stringify(result));
