import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {symbolicCheck,wordEval} from "../src/wide-word.mjs";
function wordQualification(){
 let checks=0;const eq=(a,b)=>{checks++;if(a!==b)throw Error("word mismatch "+a+" "+b);};
 const a=["arg",0],b=["arg",1],zero=["const","0"];
 const pairs=[["add-xor-carry",["add",a,b],["add",["xor",a,b],["shl1",["and",a,b]]]],["de-morgan",["not",["and",a,b]],["or",["not",a],["not",b]]],["cancel",["sub",["add",a,b],b],a],["xor-self",["xor",a,a],zero],["bad-add",["add",a,b],["xor",a,b]]];
 const proofs=[];let rng=123n;
 for(const w of [8,16,32,64]){
 const m=(1n<<BigInt(w))-1n;
 for(const [name,l,r] of pairs){const p=symbolicCheck(l,r,w);eq(p.status,name==="bad-add"?"refuted":"proved");proofs.push({name,...p});}
 eq(symbolicCheck(["mul",a,b],a,w).status,"unknown");
 for(let i=0;i<256;i++){rng=(rng*6364136223846793005n+1n)&((1n<<64n)-1n);const x=rng&m;rng=(rng*6364136223846793005n+1n)&((1n<<64n)-1n);const y=rng&m;
 eq(wordEval(["add",a,b],w,[x,y]),(x+y)&m);eq(wordEval(["mul",a,b],w,[x,y]),(x*y)&m);eq(wordEval(["div",a,b],w,[x,y]),y?x/y:0n);eq(wordEval(["shl",a,b],w,[x,y]),y>=BigInt(w)?0n:(x<<y)&m);}
 }
 eq(symbolicCheck(pairs[0][1],pairs[0][2],64,2,{nodeLimit:2}).status,"unknown");
 return {checks,proofs};
}
assert.deepEqual(wordQualification(),JSON.parse(readFileSync(new URL("../evidence/wide-word.json",import.meta.url),"utf8")));
console.log("wide-word symbolic qualification passed");
