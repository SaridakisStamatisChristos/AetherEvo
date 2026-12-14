import {writeFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {inventionStudy,discoverEquivalent,inventObjectives} from "./invention.mjs";
import {multiWidthStudy} from "./word-dag.mjs";
import {nativeWordSource} from "./native-word.mjs";
const [dir]=process.argv.slice(2);
if(!dir||process.argv.length!==3){console.log("Usage: node src/invention-cli.mjs NEW_OUTPUT_DIRECTORY");process.exit(dir?1:0);}
mkdirSync(dir);
const summary=inventionStudy();
writeFileSync(join(dir,"multi-width.json"),JSON.stringify(multiWidthStudy(),null,2)+"\n",{flag:"wx"});
writeFileSync(join(dir,"summary.json"),JSON.stringify(summary,null,2)+"\n",{flag:"wx"});
for(const r of summary.rows){
 const run=discoverEquivalent(r.target,8);
 writeFileSync(join(dir,r.id+".json"),JSON.stringify(run,null,2)+"\n",{flag:"wx"});
 if(run.best)for(const [lang,ext] of [["c","c"],["cpp","cpp"],["rust","rs"]])writeFileSync(join(dir,r.id+"."+ext),nativeWordSource(run.best.tree,8,lang),{flag:"wx"});
}
console.log(JSON.stringify({objectives:summary.rows.length,proved:summary.rows.filter(r=>r.best).length}));
