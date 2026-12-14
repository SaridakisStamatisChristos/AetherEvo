import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {nativeWordSource,nativeFixtures} from "../src/native-word.mjs";
const dir=mkdtempSync(join(tmpdir(),"aetherevo-native-"));
const fixtures=nativeFixtures();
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
  console.log(JSON.stringify({language,fixtures:fixtures.length,cases:checks.length,compiler,passed:true}));
 }
}finally{rmSync(dir,{recursive:true,force:true});}
