import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import * as sdk from "aetherevo";
import {compileVocabulary} from "../src/vocabulary.mjs";
const root=mkdtempSync(join(tmpdir(),"aetherevo-curriculum-"));
const raw={schema:1,name:"test",bits:3,tasks:["gray","gray-next","gray-vector","gray-vector-sum",{name:"custom-double",bits:3,inputs:["u"],output:"u",table:[0,2,4,6,0,2,4,6]}],options:{budget:1000,ops:["add","sub","xor","shr1","shl1","and","or","not","pair","first","second","sum","get"]}};
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};const reject=f=>{assert.throws(f);checks++;};
try{
 const a=join(root,"a"),b=join(root,"b");
 const partial=sdk.runVocabularyCurriculum(raw,a,{maxStages:2});eq(partial.completed,2);
 const saved=readFileSync(join(a,"stage-00.json"));
 eq(sdk.runVocabularyCurriculum(raw,a,{maxStages:0}),partial);
 const resumed=sdk.runVocabularyCurriculum(raw,a),fresh=sdk.runVocabularyCurriculum(raw,b);
 eq(resumed,fresh);eq(resumed.state,"complete");eq(resumed.totals.growing.solved,5);
 eq(readFileSync(join(a,"stage-00.json")),saved);
 for(let i=0;i<5;i++)eq(readFileSync(join(a,"stage-"+String(i).padStart(2,"0")+".json")),readFileSync(join(b,"stage-"+String(i).padStart(2,"0")+".json")));
 reject(()=>sdk.runVocabularyCurriculum({...raw,name:"changed"},a));
 const transferred=sdk.transferVocabulary(resumed.library,4);
 eq(transferred.decisions.at(-1).accepted,false);eq(transferred.decisions.filter(d=>d.accepted).length,4);
 const library=sdk.runVocabularyStudy({bitsList:[2],budget:1000}).libraries[0],limited=structuredClone(library);
 // Synthetic fixture: a width-dependent mask preserves the verified 2-bit Gray table,
 // but must fail destination qualification at 3 bits. Keep only the first module.
 limited.modules=limited.modules.slice(0,1);
 const m=limited.modules[0];m.body=["and",m.body,["const","u",3]];m.cost++;m.surface++;
 compileVocabulary(limited);const counter=sdk.transferVocabulary(limited,3);
 eq(counter.library.modules.length,0);assert.match(counter.decisions[0].reason,/counterexample/);checks++;
 const path=join(a,"stage-00.json"),corrupt=JSON.parse(readFileSync(path,"utf8"));corrupt.payload+=" ";writeFileSync(path,JSON.stringify(corrupt));
 reject(()=>sdk.runVocabularyCurriculum(raw,a));
 console.log(JSON.stringify({checks,completed:resumed.completed,growingSolved:resumed.totals.growing.solved,customTransferRejected:true,widthCounterexampleRejected:true,byteIdentical:true}));
}finally{rmSync(root,{recursive:true,force:true});}
