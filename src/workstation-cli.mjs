import {writeFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {loadCatalog} from "./catalog-io.mjs";
import {moduleSource,reportMarkdown} from "./catalog.mjs";
import {renderWorkstation} from "./workstation.mjs";
const args=process.argv.slice(2);
if(!args.length||args.includes("--help")){console.log("Usage: node src/workstation-cli.mjs CAMPAIGN_DIRECTORY NEW_OUTPUT_DIRECTORY");process.exit(0);}
if(args.length!==2)throw Error("arguments");
const [input,output]=args,catalog=loadCatalog(input);
mkdirSync(output,{recursive:false});
writeFileSync(join(output,"catalog.json"),JSON.stringify(catalog,null,2)+"\n",{flag:"wx"});
writeFileSync(join(output,"report.md"),reportMarkdown(catalog),{flag:"wx"});
writeFileSync(join(output,"index.html"),renderWorkstation(catalog),{flag:"wx"});
for(const e of catalog.entries)if(e.qualified)writeFileSync(join(output,e.id+".mjs"),moduleSource(e),{flag:"wx"});
console.log(JSON.stringify({output,entries:catalog.entries.length,qualified:catalog.entries.filter(e=>e.qualified).length,open:join(output,"index.html")}));
