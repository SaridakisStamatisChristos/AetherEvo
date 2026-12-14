import {writeFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {runVocabularyStudy} from "./vocabulary-study.mjs";
import {saveVocabulary} from "./vocabulary-io.mjs";
const args=process.argv.slice(2);
if(!args.length||args.includes("--help")){console.log("Usage: node src/vocabulary-cli.mjs NEW_OUTPUT_DIRECTORY [budget=12000]");process.exit(0);}
if(args.length>2||!/^\d+$/.test(args[1]??"12000"))throw Error("arguments");
const [dir,b="12000"]=args,study=runVocabularyStudy({budget:Number(b),retainHistory:true});
mkdirSync(dir);
const {history,...summary}=study;
writeFileSync(join(dir,"summary.json"),JSON.stringify(summary,null,2)+"\n",{flag:"wx"});
for(const l of summary.libraries)saveVocabulary(join(dir,"vocabulary-"+l.bits+".json"),l);
for(let i=0;i<history.length;i++)writeFileSync(join(dir,"experiment-"+i+".json"),JSON.stringify(history[i])+"\n",{flag:"wx"});
console.log(JSON.stringify({totals:summary.totals,modules:summary.libraries.map(l=>({bits:l.bits,count:l.modules.length})),controls:summary.controls.filter(r=>r.stats.solved).length}));
