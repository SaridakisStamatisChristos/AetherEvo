import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {nativeWordSource,nativeFixtures} from "../src/native-word.mjs";
import {wordEval} from "../src/wide-word.mjs";
const dir=mkdtempSync(join(tmpdir(),"aetherevo-native-"));
const fixtures=nativeFixtures();
const study=JSON.parse(readFileSync(new URL("../evidence/autonomous-multiseed.json",import.meta.url),"utf8"));
let learnedFixtures=0;
for(const r of study.runs)for(const m of r.library){
 const target=r.rows.find(x=>x.objective.id===m.source).objective.target;
 for(const width of [8,16,32,64]){
  const mask=(1n<<BigInt(width))-1n;
  const inputs=[[0n,0n],[0n,mask],[mask,0n],[mask,mask],[1n,mask],[mask,1n],[3n,5n],[mask>>1n,2n]];
  let s=19n;for(let i=0;i<8;i++){s=(s*6364136223846793005n+1n)&mask;const a=s;s=(s*6364136223846793005n+1n)&mask;inputs.push([a,s]);}
  fixtures.push({width,tree:m.body,cases:inputs.map(args=>({args:args.map(String),expected:String(wordEval(target,width,args))}))});learnedFixtures++;
 }
}
assert.equal(learnedFixtures,52);
try{
 for(const language of ["c","cpp","rust"]){
  const rust=language==="rust",compiler=rust?"rustc":language==="c"?"gcc":"g++";
  // A single translation unit per language, with a unique function for each fixture.
  const source=fixtures.map((f,i)=>nativeWordSource(f.tree,f.width,language).replace(/\bexecute\(/,"execute_"+i+"(")).join("\n");
  const checks=fixtures.flatMap((f,i)=>f.cases.map(c=>rust?
    "assert_eq!(execute_"+i+"("+c.args.map(x=>x+"u64").join(",")+"),"+c.expected+"u64);":
    "if(execute_"+i+"("+c.args.map(x=>x+"ULL").join(",")+")!="+c.expected+"ULL)return 1;"));
  const body=source+"\n"+(rust?"fn main(){\n":"int main(void){\n")+checks.join("\n")+(rust?"\n}\n":"\nreturn 0;\n}\n");
  const path=join(dir,"test."+(rust?"rs":language==="c"?"c":"cpp")),out=join(dir,"test-"+language);
  writeFileSync(path,body);
  const flags=rust?["--edition=2021","-C","opt-level=2","-C","overflow-checks=yes",path,"-o",out]:[language==="c"?"-std=c11":"-std=c++17","-O2","-fsanitize=undefined","-fno-sanitize-recover=all",path,"-o",out];
  const compiled=spawnSync(compiler,flags,{encoding:"utf8",timeout:120000});
  assert.equal(compiled.status,0,compiled.stderr??String(compiled.error));
  const run=spawnSync(out,[],{encoding:"utf8",timeout:30000});assert.equal(run.status,0,run.stderr??String(run.error));
  console.log(JSON.stringify({language,fixtures:fixtures.length,cases:checks.length,compiler,learnedFixtures,passed:true}));
 }
}finally{rmSync(dir,{recursive:true,force:true});}
