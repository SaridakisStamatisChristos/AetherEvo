import {writeFileSync} from "node:fs";
import {synthesizeStencil,verifyPolynomials} from "./stencil.mjs";
const [task="quadrature",path="stencil-experiment.json",...extra]=process.argv.slice(2);
if(task==="--help"){console.log("Usage: node src/stencil-cli.mjs [quadrature|derivative] [output.json]");process.exit(0);}
if(extra.length)throw Error("arguments");
const runs=["cegis","fixed","full"].map(method=>{const run=synthesizeStencil({task,method});return {...run,verification:verifyPolynomials(task,run.best)};});
writeFileSync(path,JSON.stringify({schema:1,runs},null,2)+"\n",{flag:"wx"});
console.log(JSON.stringify(runs.map(r=>({method:r.config.method,best:r.best,stats:r.stats,verification:r.verification})),null,2));
